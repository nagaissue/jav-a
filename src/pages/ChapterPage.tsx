import { useEffect } from "react";
import { getChapter } from "../data/chapters";
import { href } from "../router";
import { chapterStats, markLessonRead, useProgress } from "../progress";
import { Markdown } from "../components/Markdown";
import { javaRunner } from "../judge/javaRunner";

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

export function ChapterPage({ chapterNo }: { chapterNo: number }) {
  const chapter = getChapter(chapterNo);
  const progress = useProgress();
  const hasProblems = (chapter?.problems.length ?? 0) > 0;

  // 問題がある章では、解説を読んでいる間にJavaの実行環境の準備を始めておく
  useStartRunnerIf(hasProblems);
  useEffect(() => {
    if (chapter?.lesson) markLessonRead(chapter.number);
  }, [chapter]);

  if (!chapter) return <p>章が見つかりません。<a className="underline" href={href.home()}>トップへ戻る</a></p>;
  const stats = chapterStats(progress, chapter.problems.map((p) => p.id));

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
      <article className="min-w-0 rounded-xl bg-white border border-slate-200 p-5 sm:p-8">
        <nav className="text-sm text-slate-500 mb-4">
          <a className="underline" href={href.home()}>トップ</a> ／ 第{chapter.number}章
        </nav>
        {chapter.lesson ? <Markdown>{chapter.lesson}</Markdown> : <p>この章の解説は準備中です。</p>}
        {hasProblems && (
          <div className="mt-8 text-center">
            <a
              href={href.problem(chapter.number, 1)}
              className="inline-block rounded-lg bg-brand-500 hover:bg-brand-600 text-white font-bold px-6 py-3"
            >
              問題に挑戦する
            </a>
          </div>
        )}
      </article>

      {hasProblems && (
        <aside className="lg:sticky lg:top-4 self-start rounded-xl bg-white border border-slate-200 p-4">
          <h2 className="font-bold">問題（{stats.solved} / {stats.total} 問 正解）</h2>
          <ol className="mt-3 space-y-1">
            {chapter.problems.map((p) => {
              const solved = progress.problems[p.id]?.solved;
              return (
                <li key={p.id}>
                  <a
                    href={href.problem(chapter.number, p.order)}
                    className="flex items-start gap-2 rounded px-2 py-1.5 hover:bg-slate-100"
                  >
                    <span className={`mt-0.5 w-5 shrink-0 text-center text-sm ${solved ? "text-emerald-600" : "text-slate-400"}`}>
                      {solved ? "✔" : p.order}
                    </span>
                    <span className="text-sm">
                      {p.title}
                      <span className="block text-xs text-slate-500">{FORMAT_LABEL[p.format]}</span>
                    </span>
                  </a>
                </li>
              );
            })}
          </ol>
        </aside>
      )}
    </div>
  );
}

function useStartRunnerIf(enabled: boolean) {
  useEffect(() => {
    if (enabled) javaRunner.start();
  }, [enabled]);
}
