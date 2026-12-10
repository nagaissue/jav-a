import { chapters, isAvailable, RANK_SECTIONS } from "../data/chapters";
import type { ChapterInfo } from "../data/types";
import { href } from "../router";
import { chapterStats, useProgress, type Progress } from "../progress";

function ChapterCard({ chapter, progress }: { chapter: ChapterInfo; progress: Progress }) {
  const available = isAvailable(chapter);
  const stats = chapterStats(progress, chapter.problems.map((p) => p.id));
  const done = stats.total > 0 && stats.solved === stats.total;
  const read = progress.lessonsRead.includes(chapter.number);

  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-bold text-slate-500">第{chapter.number}章</span>
        {done && <span className="text-xs font-bold text-emerald-600">✔ クリア</span>}
        {!available && <span className="text-xs text-slate-400">準備中</span>}
      </div>
      <h3 className="mt-1 font-bold leading-snug">{chapter.title}</h3>
      {available && (
        <div className="mt-3 text-xs text-slate-500">
          {stats.total > 0 ? (
            <>
              <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500" style={{ width: `${(stats.solved / stats.total) * 100}%` }} />
              </div>
              <p className="mt-1">
                {stats.solved} / {stats.total} 問
                {stats.accuracy !== null && `　正答率 ${Math.round(stats.accuracy * 100)}%`}
              </p>
            </>
          ) : (
            <p>{read ? "読了" : "読み物"}</p>
          )}
        </div>
      )}
    </>
  );

  const base = "block rounded-lg border p-4 transition";
  return available ? (
    <a href={href.chapter(chapter.number)} className={`${base} bg-white border-slate-200 hover:border-brand-500 hover:shadow`}>
      {body}
    </a>
  ) : (
    <div className={`${base} bg-slate-100 border-slate-200 text-slate-400`} aria-disabled="true">
      {body}
    </div>
  );
}

/** 正答率が低い章（苦手な章）。3回以上判定した章のうち、正答率60%未満のもの */
function weakChapters(progress: Progress) {
  return chapters
    .map((c) => ({ c, s: chapterStats(progress, c.problems.map((p) => p.id)) }))
    .filter(({ s }) => s.attempts >= 3 && s.accuracy !== null && s.accuracy < 0.6);
}

export function HomePage() {
  const progress = useProgress();
  const intro = chapters[0];
  const weak = weakChapters(progress);

  return (
    <div className="space-y-8">
      <section className="rounded-xl bg-white border border-slate-200 p-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold">ジャブを重ねて、A級のJavaへ。</h1>
        <p className="mt-3 text-slate-600 leading-relaxed">
          Jav-Aは、問題を解きながらJavaを基礎から学ぶアプリです。1語の穴埋めから始めて、最後はプログラム全体を自分で書けるところまで、少しずつ段階を上げていきます。
          解答はブラウザの中で本物のJava 21でコンパイル・実行して判定します。
        </p>
        <p className="mt-3 text-sm text-slate-500">
          無級からスタートし、各級の範囲を学び終えたら昇級問題（正答率80%以上で合格）に挑戦します。※昇級問題は準備中です。
        </p>
      </section>

      {weak.length > 0 && (
        <section className="rounded-xl bg-rose-50 border border-rose-200 p-4">
          <h2 className="font-bold text-rose-800">苦手な章</h2>
          <ul className="mt-2 text-sm text-rose-900 space-y-1">
            {weak.map(({ c, s }) => (
              <li key={c.number}>
                <a className="underline" href={href.chapter(c.number)}>
                  第{c.number}章 {c.title}
                </a>
                （正答率 {Math.round((s.accuracy ?? 0) * 100)}%）
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="text-lg font-bold mb-3">入門</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <ChapterCard chapter={intro} progress={progress} />
        </div>
      </section>

      {RANK_SECTIONS.map(({ rank, subtitle }) => (
        <section key={rank}>
          <h2 className="text-lg font-bold mb-3">
            {rank}
            <span className="ml-2 text-sm font-normal text-slate-500">{subtitle}</span>
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {chapters
              .filter((c) => c.rank === rank)
              .map((c) => (
                <ChapterCard key={c.number} chapter={c} progress={progress} />
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}
