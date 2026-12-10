import type { ChapterInfo, ProblemSet, Rank } from "./types";

// 解説（lessons/*.md）と問題（problems/chXX.json）をビルド時に読み込む
const lessonFiles = import.meta.glob<string>("../../lessons/ch*.md", {
  query: "?raw",
  import: "default",
  eager: true,
});
const problemFiles = import.meta.glob<ProblemSet>("../../problems/ch*.json", {
  import: "default",
  eager: true,
});

const pad = (n: number) => String(n).padStart(2, "0");
const lessonOf = (n: number) => lessonFiles[`../../lessons/ch${pad(n)}.md`];
const problemsOf = (n: number) => problemFiles[`../../problems/ch${pad(n)}.json`]?.problems ?? [];

// 章の一覧（README.md の章構成と同じ）
const CHAPTER_TITLES: [number, string, ChapterInfo["rank"]][] = [
  [0, "Javaとはなんぞや", null],
  [1, "はじめてのJavaプログラム", "C級"],
  [2, "変数と型", "C級"],
  [3, "演算子と文字列", "C級"],
  [4, "条件分岐", "C級"],
  [5, "繰り返し", "C級"],
  [6, "配列", "C級"],
  [7, "メソッド", "C級"],
  [8, "参照とメモリの基礎", "B級"],
  [9, "クラスとオブジェクト", "B級"],
  [10, "カプセル化とパッケージ", "B級"],
  [11, "継承とポリモーフィズム", "B級"],
  [12, "インタフェースと抽象クラス", "B級"],
  [13, "例外処理", "B級"],
  [14, "コレクション①：Listとジェネリクス", "B級"],
  [15, "コレクション②：Set・Map・Queueと使い分け", "B級"],
  [16, "ラムダ式と関数型インタフェース", "A級"],
  [17, "Stream API", "A級"],
  [18, "マルチスレッドと並列処理", "A級"],
  [19, "メモリ管理とGC", "A級"],
];

export const chapters: ChapterInfo[] = CHAPTER_TITLES.map(([number, title, rank]) => ({
  number,
  title,
  rank,
  lesson: lessonOf(number),
  problems: problemsOf(number),
}));

export const getChapter = (n: number) => chapters.find((c) => c.number === n);

export const RANK_SECTIONS: { rank: Exclude<Rank, "無級">; subtitle: string }[] = [
  { rank: "C級", subtitle: "文法の基礎" },
  { rank: "B級", subtitle: "オブジェクト指向と実務の基本" },
  { rank: "A級", subtitle: "モダンJavaと応用" },
];

/** 章に解説か問題があれば「公開中」 */
export const isAvailable = (c: ChapterInfo) => Boolean(c.lesson) || c.problems.length > 0;
