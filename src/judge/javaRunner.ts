// Javaの実行環境（public/runner/index.html）を iframe で動かし、メッセージでやり取りする
//
// 無限ループ対策
// 1. コンパイル前に、ユーザのコードのループへ見張り（__JavA.tick()）を差し込む（instrument.ts）。
//    制限時間を過ぎるとJava側で例外が投げられ、Runner.java は終了コード 124 で終わる
// 2. 時間切れのあとは、念のため iframe を作り直す
// 3. それでも返事がないとき（見張りを差し込めない書き方など）のために、こちらでも時間を測る。
//    ただし CheerpJ がブラウザに処理を返さない状態になると、この見張りも動けない
import { GUARD_SOURCE, instrumentLoops } from "./instrument";

export type RunnerState = "loading" | "warming" | "ready";

export interface RawRunResult {
  compileExitCode: number;
  compileOutput: string;
  runExitCode?: number;
  stdout?: string;
  stderr?: string;
}

export type RunOutcome =
  | { kind: "done"; result: RawRunResult }
  | { kind: "timeout"; limitMs: number }
  | { kind: "error"; message: string };

type Listener = (state: RunnerState) => void;

/** コンパイルの制限時間（初回は javac の準備でとても遅いことがあるので長め） */
const COMPILE_LIMIT_MS = 180_000;
/** Runner.java の終了コード：見張りでループを止めた（時間切れ） */
const TIMEOUT_EXIT_CODE = 124;
/** Runner.java の終了コード：時間切れで、ユーザのスレッドがまだ動いている */
const STILL_RUNNING_EXIT_CODE = 125;
/** 親の画面の予備の見張りを、Java側の制限時間よりどれだけ遅らせるか */
const JAVA_TIMEOUT_MARGIN_MS = 3000;
/**
 * 同じ実行環境でこの回数だけ実行したら、作り直す。
 * 同じ iframe で45回ほど実行を続けると CheerpJ が応答しなくなり、画面全体が固まった
 * （Playwright で2回とも45〜46回目に再現。問題の中身にはよらない）
 */
const RECYCLE_AFTER_RUNS = 20;

class JavaRunner {
  private iframe: HTMLIFrameElement | null = null;
  private state: RunnerState = "loading";
  private listeners = new Set<Listener>();
  private pending = new Map<string, (msg: any) => void>();
  private seq = 0;
  /** 今の実行環境で実行した回数 */
  private runsSinceStart = 0;

  constructor() {
    window.addEventListener("message", (e) => {
      const msg = e.data;
      if (!msg || msg.source !== "jav-a-runner" || e.source !== this.iframe?.contentWindow) return;
      if (msg.type === "ready") this.setState("warming");
      else if (msg.type === "warm") this.setState("ready");
      else if (msg.id && this.pending.has(msg.id)) this.pending.get(msg.id)!(msg);
    });
  }

  /** 実行環境を用意する（何度呼んでもよい） */
  start() {
    if (this.iframe) return;
    const iframe = document.createElement("iframe");
    iframe.src = `${import.meta.env.BASE_URL}runner/index.html`;
    iframe.title = "Java実行環境";
    iframe.setAttribute("aria-hidden", "true");
    // 画面の中に、見えない大きさで置く。
    // 画面の外や display:none にすると、ブラウザが iframe の処理を後回しにし、
    // 無限ループのときに CheerpJ が画面側へ処理を返せなくなる（時間切れを検知できない）
    Object.assign(iframe.style, {
      position: "fixed", left: "0", bottom: "0", width: "1px", height: "1px",
      border: "0", opacity: "0", pointerEvents: "none",
    });
    document.body.appendChild(iframe);
    this.iframe = iframe;
  }

  private restart() {
    for (const resolve of this.pending.values()) resolve({ type: "error", message: "実行環境を作り直しました" });
    this.pending.clear();
    this.iframe?.remove();
    this.iframe = null;
    this.runsSinceStart = 0;
    this.setState("loading");
    this.start();
  }

  /**
   * 実行回数が多くなっていたら、実行環境を作り直す。
   * 判定の途中で作り直すと待ち時間が延びるので、1問の判定が終わったときに呼ぶ
   */
  recycleIfWorn() {
    if (this.runsSinceStart >= RECYCLE_AFTER_RUNS && this.pending.size === 0) this.restart();
  }

  private setState(s: RunnerState) {
    this.state = s;
    this.listeners.forEach((l) => l(s));
  }

  getState() {
    return this.state;
  }

  subscribe(l: Listener): () => void {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  }

  private waitUntilLoaded(): Promise<void> {
    if (this.state !== "loading") return Promise.resolve();
    return new Promise((resolve) => {
      const off = this.subscribe((s) => {
        if (s !== "loading") { off(); resolve(); }
      });
    });
  }

  /**
   * ソースをコンパイルして実行する。
   * runLimitMs：実行（コンパイル後）の制限時間
   * onPhase：「コンパイル中」「実行中」の表示に使う
   */
  async run(source: string, stdin: string, runLimitMs: number, onPhase?: (p: "compile" | "run") => void): Promise<RunOutcome> {
    this.start();
    await this.waitUntilLoaded();
    const id = `r${++this.seq}`;
    this.runsSinceStart++;

    return new Promise<RunOutcome>((resolve) => {
      let timer = 0;
      const arm = (ms: number, onTimeout: () => void) => {
        clearTimeout(timer);
        timer = window.setTimeout(onTimeout, ms);
      };
      const finish = (o: RunOutcome) => {
        clearTimeout(timer);
        this.pending.delete(id);
        resolve(o);
      };

      this.pending.set(id, (msg) => {
        if (msg.type === "phase") {
          onPhase?.(msg.phase);
          if (msg.phase === "run") {
            // Java側（Runner）でも制限時間を測るので、こちらは少し余裕を持たせた予備の見張り
            arm(runLimitMs + JAVA_TIMEOUT_MARGIN_MS, () => {
              finish({ kind: "timeout", limitMs: runLimitMs });
              this.restart();
            });
          }
        } else if (msg.type === "result") {
          const { compileExitCode, compileOutput, runExitCode, stdout, stderr } = msg;
          if (runExitCode === TIMEOUT_EXIT_CODE) {
            finish({ kind: "timeout", limitMs: runLimitMs });
            return;
          }
          if (runExitCode === STILL_RUNNING_EXIT_CODE) {
            // 裏でユーザのスレッドが回り続けているので、実行環境ごと作り直す
            finish({ kind: "timeout", limitMs: runLimitMs });
            this.restart();
            return;
          }
          finish({ kind: "done", result: { compileExitCode, compileOutput, runExitCode, stdout, stderr } });
        } else if (msg.type === "error") {
          finish({ kind: "error", message: msg.message });
        }
      });

      arm(COMPILE_LIMIT_MS, () => {
        finish({ kind: "error", message: "コンパイルが終わりませんでした" });
        this.restart();
      });
      this.iframe!.contentWindow!.postMessage(
        {
          type: "run", id, source, stdin, javaTimeoutMs: runLimitMs,
          instrumented: instrumentLoops(source), guardSource: GUARD_SOURCE,
        },
        "*",
      );
    });
  }
}

export const javaRunner = new JavaRunner();
