import { useEffect, useSyncExternalStore } from "react";
import { javaRunner } from "../judge/javaRunner";

export function useRunnerState() {
  return useSyncExternalStore(
    (l) => {
      const off = javaRunner.subscribe(l);
      return () => {
        off();
      };
    },
    () => javaRunner.getState(),
  );
}

/** 問題の画面を開いたら、裏でJavaの実行環境の準備を始める */
export function useStartRunner() {
  useEffect(() => {
    javaRunner.start();
  }, []);
}

const LABEL = {
  loading: { text: "Javaの実行環境を読み込み中…", dot: "bg-slate-400 animate-pulse" },
  warming: { text: "Javaのコンパイラを準備中…（初回は時間がかかります）", dot: "bg-amber-400 animate-pulse" },
  ready: { text: "Java 21 準備完了", dot: "bg-emerald-500" },
};

export function RunnerStatus() {
  const state = useRunnerState();
  const { text, dot } = LABEL[state];
  return (
    <span className="inline-flex items-center gap-2 text-xs text-slate-500" aria-live="polite">
      <span className={`inline-block w-2 h-2 rounded-full ${dot}`} />
      {text}
    </span>
  );
}
