// 問題データの型（docs/problem-format.md、problems/schema.json と対応）

export type BlankSize = "word" | "expression" | "line" | "block";

export interface Blank {
  id: string;
  answer: string;
  size: BlankSize;
}

export interface TestCase {
  stdin: string;
  expectedStdout: string;
}

export interface CommonMistake {
  answers?: Record<string, string>;
  code?: string;
  explanation: string;
}

interface ProblemBase {
  id: string;
  order: number;
  format: number;
  title: string;
  statement: string;
  tests: TestCase[];
  hints: string[];
  explanation: string;
  commonMistakes?: CommonMistake[];
  relatedChapters: number[];
  pcRecommended?: boolean;
}

export interface FillProblem extends ProblemBase {
  type: "fill";
  template: string;
  blanks: Blank[];
}

export interface CodeProblem extends ProblemBase {
  type: "code";
  starterCode: string;
  modelAnswer: string;
}

export type Problem = FillProblem | CodeProblem;

export interface ProblemSet {
  chapter: number;
  title: string;
  lesson: string;
  problems: Problem[];
}

export type Rank = "無級" | "C級" | "B級" | "A級";

export interface ChapterInfo {
  number: number;
  title: string;
  /** この章が含まれる級（第0章は null） */
  rank: Exclude<Rank, "無級"> | null;
  lesson?: string;
  problems: Problem[];
}
