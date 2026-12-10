import { useState } from "react";
import { getChapter } from "../data/chapters";
import type { Problem } from "../data/types";
import { href } from "../router";
import { recordAttempt, useProgress } from "../progress";
import { Markdown } from "../components/Markdown";
import { CodeEditor } from "../components/CodeEditor";
import { FillEditor } from "../components/FillEditor";
import { RunnerStatus, useStartRunner } from "../components/RunnerStatus";
import { fillTemplate, judge, type JudgeResult, type Verdict } from "../judge/judge";

const FORMAT_LABEL: Record<number, string> = {
  1: "1語の穴埋め",
  2: "式の穴埋め",
  3: "1行の穴埋め",
  4: "複数行の穴埋め",
  5: "メソッドの中身を書く",
  6: "メソッドを書く",
  7: "クラスを書く",
  8: "プログラム全体を書く",
};

type Input = Record<string, string> | string;
const initialInput = (p: Problem): Input =>
  p.type === "fill" ? Object.fromEntries(p.blanks.map((b) => [b.id, ""])) : p.starterCode;

const modelAnswerOf = (p: Problem) =>
  p.type === "fill" ? fillTemplate(p.template, Object.fromEntries(p.blanks.map((b) => [b.id, b.answer]))) : p.modelAnswer;

export function ProblemPage({ chapterNo, order }: { chapterNo: number; order: number }) {
  const chapter = getChapter(chapterNo);
  const problem = chapter?.problems.find((p) => p.order === order);
  useStartRunner();
  if (!chapter || !problem) {
    return <p>問題が見つかりません。<a className="underline" href={href.home()}>トップへ戻る</a></p>;
  }
  // 問題が変わったら入力などを作り直す
  return <ProblemView key={problem.id} chapterNo={chapterNo} problem={problem} total={chapter.problems.length} />;
}

function ProblemView({ chapterNo, problem, total }: { chapterNo: number; problem: Problem; total: number }) {
  const progress = useProgress();
  const [input, setInput] = useState<Input>(() => initialInput(problem));
  const [phase, setPhase] = useState<"idle" | "compile" | "run" | "waiting">("idle");
  const [result, setResult] = useState<JudgeResult | null>(null);
  const [hintsShown, setHintsShown] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);

  const solvedBefore = progress.problems[problem.id]?.solved ?? false;
  const isCorrect = result?.verdict.kind === "correct";
  const running = phase !== "idle";
  const hasNext = problem.order < total;

  const onRun = async () => {
    setPhase("waiting");
    setResult(null);
    try {
      const r = await judge(problem, input, (p) => setPhase(p));
      setResult(r);
      if (r.verdict.kind !== "system-error") recordAttempt(problem.id, r.verdict.kind === "correct");
    } finally {
      setPhase("idle");
    }
  };

  // 空欄が残っているときは判定しない
  const isEmpty =
    typeof input === "string" ? input.trim() === "" : Object.values(input).some((v) => v.trim() === "");

  return (
    <div className="space-y-5">
      <nav className="text-sm text-slate-500">
        <a className="underline" href={href.home()}>トップ</a> ／{" "}
        <a className="underline" href={href.chapter(chapterNo)}>第{chapterNo}章</a> ／ 問題 {problem.order}
      </nav>

      <section className="rounded-xl bg-white border border-slate-200 p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-slate-500">
            問題 {problem.order} / {total}
          </span>
          <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-600">形式{problem.format}：{FORMAT_LABEL[problem.format]}</span>
          {problem.pcRecommended && <span className="rounded bg-amber-100 px-2 py-0.5 text-amber-800">PC推奨</span>}
          {solvedBefore && <span className="rounded bg-emerald-100 px-2 py-0.5 text-emerald-700">✔ 正解済み</span>}
        </div>
        <h1 className="mt-2 text-xl font-bold">{problem.title}</h1>
        <Markdown className="mt-3">{problem.statement}</Markdown>
      </section>

      <section className="space-y-3">
        {problem.type === "fill" ? (
          <FillEditor
            template={problem.template}
            blanks={problem.blanks}
            values={input as Record<string, string>}
            onChange={(id, v) => setInput((prev) => ({ ...(prev as Record<string, string>), [id]: v }))}
          />
        ) : (
          <CodeEditor value={input as string} onChange={(v) => setInput(v)} />
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onRun}
            disabled={running || isEmpty}
            className="rounded-lg bg-brand-500 hover:bg-brand-600 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold px-5 py-2.5"
          >
            {phase === "idle" ? "実行して判定" : phase === "compile" ? "コンパイル中…" : phase === "run" ? "実行中…" : "準備中…"}
          </button>
          <button
            onClick={() => setHintsShown((n) => Math.min(n + 1, problem.hints.length))}
            disabled={hintsShown >= problem.hints.length}
            className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 px-4 py-2.5"
          >
            ヒント（{hintsShown} / {problem.hints.length}）
          </button>
          <button
            onClick={() => setShowAnswer(true)}
            className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2.5"
          >
            答えを見る
          </button>
          <button
            onClick={() => {
              setInput(initialInput(problem));
              setResult(null);
            }}
            className="rounded-lg px-3 py-2.5 text-sm text-slate-500 underline"
          >
            最初に戻す
          </button>
          <span className="ml-auto">
            <RunnerStatus />
          </span>
        </div>
      </section>

      {hintsShown > 0 && (
        <section className="rounded-xl bg-sky-50 border border-sky-200 p-4 space-y-2">
          {problem.hints.slice(0, hintsShown).map((h, i) => (
            <div key={i} className="flex gap-2">
              <span className="shrink-0 font-bold text-sky-700">ヒント{i + 1}</span>
              <Markdown>{h}</Markdown>
            </div>
          ))}
        </section>
      )}

      {result && <ResultPanel result={result} />}

      {(isCorrect || showAnswer) && (
        <section className="rounded-xl bg-white border border-slate-200 p-5 sm:p-6">
          <h2 className="text-lg font-bold">解説</h2>
          <Markdown className="mt-2">{problem.explanation}</Markdown>
          <h3 className="mt-5 font-bold">模範解答</h3>
          <p className="text-sm text-slate-500">判定は実行結果で行うので、別の書き方でも正解になります。これは解答例の1つです。</p>
          <Markdown className="mt-2">{"```java\n" + modelAnswerOf(problem).replace(/\n+$/, "") + "\n```"}</Markdown>
        </section>
      )}

      <nav className="flex justify-between gap-2 pt-2">
        {problem.order > 1 ? (
          <a className="rounded-lg border border-slate-300 bg-white px-4 py-2" href={href.problem(chapterNo, problem.order - 1)}>
            ← 前の問題
          </a>
        ) : (
          <a className="rounded-lg border border-slate-300 bg-white px-4 py-2" href={href.chapter(chapterNo)}>
            ← 解説に戻る
          </a>
        )}
        {hasNext ? (
          <a
            className={`rounded-lg px-4 py-2 ${isCorrect ? "bg-brand-500 text-white font-bold" : "border border-slate-300 bg-white"}`}
            href={href.problem(chapterNo, problem.order + 1)}
          >
            次の問題 →
          </a>
        ) : (
          <a
            className={`rounded-lg px-4 py-2 ${isCorrect ? "bg-brand-500 text-white font-bold" : "border border-slate-300 bg-white"}`}
            href={href.chapter(chapterNo)}
          >
            章のページへ
          </a>
        )}
      </nav>
    </div>
  );
}

function ResultPanel({ result }: { result: JudgeResult }) {
  const v = result.verdict;
  const ok = v.kind === "correct";
  return (
    <section
      aria-live="polite"
      className={`rounded-xl border p-5 ${ok ? "bg-emerald-50 border-emerald-300" : "bg-rose-50 border-rose-300"}`}
    >
      <h2 className={`text-xl font-extrabold ${ok ? "text-emerald-700" : "text-rose-700"}`}>{verdictTitle(v)}</h2>
      {result.mistakeExplanation && !ok && (
        <div className="mt-3 rounded-lg bg-white border border-rose-200 p-3">
          <p className="text-sm font-bold text-rose-700">よくある間違いです</p>
          <Markdown>{result.mistakeExplanation}</Markdown>
        </div>
      )}
      <VerdictDetail v={v} />
    </section>
  );
}

function verdictTitle(v: Verdict) {
  switch (v.kind) {
    case "correct": return "正解！ ナイスジャブ！";
    case "wrong-output": return "不正解：出力が違います";
    case "compile-error": return "不正解：コンパイルエラー";
    case "runtime-error": return "不正解：実行中にエラーが起きました";
    case "timeout": return "不正解：時間切れ";
    case "system-error": return "判定できませんでした";
  }
}

const Pre = ({ children }: { children: string }) => (
  <pre className="mt-1 font-mono text-sm bg-slate-900 text-slate-100 rounded-lg p-3 overflow-x-auto whitespace-pre-wrap break-all">
    {children || "（なし）"}
  </pre>
);

function VerdictDetail({ v }: { v: Verdict }) {
  switch (v.kind) {
    case "correct":
      return <p className="mt-2 text-emerald-800">すべてのテストケースで、期待どおりの出力になりました。</p>;
    case "wrong-output":
      return (
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <div>
            <p className="text-sm font-bold text-slate-600">期待する出力</p>
            <Pre>{v.expected}</Pre>
          </div>
          <div>
            <p className="text-sm font-bold text-slate-600">あなたのプログラムの出力</p>
            <Pre>{v.actual}</Pre>
          </div>
          {v.stdin && (
            <div className="md:col-span-2">
              <p className="text-sm font-bold text-slate-600">このときの入力</p>
              <Pre>{v.stdin}</Pre>
            </div>
          )}
        </div>
      );
    case "compile-error":
      return (
        <div className="mt-3 space-y-2">
          {v.advice.map((a, i) => <p key={i} className="text-rose-900">💡 {a}</p>)}
          <p className="text-sm font-bold text-slate-600">コンパイラのメッセージ</p>
          <Pre>{v.output.replaceAll("/str/", "")}</Pre>
        </div>
      );
    case "runtime-error":
      return (
        <div className="mt-3 space-y-2">
          {v.advice.map((a, i) => <p key={i} className="text-rose-900">💡 {a}</p>)}
          <p className="text-sm font-bold text-slate-600">エラーの内容</p>
          <Pre>{v.stderr}</Pre>
          {v.stdout && (
            <>
              <p className="text-sm font-bold text-slate-600">エラーまでに出力された内容</p>
              <Pre>{v.stdout}</Pre>
            </>
          )}
        </div>
      );
    case "timeout":
      return (
        <p className="mt-2 text-rose-900">
          {v.limitMs / 1000}秒以内に終わりませんでした。無限ループになっていないか確かめましょう（ループを終わらせる条件や、変数を増やす処理を忘れていませんか？）。
        </p>
      );
    case "system-error":
      return <p className="mt-2 text-rose-900">Javaの実行環境で問題が起きました（{v.message}）。もう一度「実行して判定」を押してください。</p>;
  }
}
