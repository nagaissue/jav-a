import type { Problem } from "../data/types";
import { javaRunner } from "./javaRunner";

const BLANK = /\{\{blank:([a-z0-9]+)\}\}/g;

/** 実行の制限時間（ミリ秒） */
export const RUN_LIMIT_MS = 5000;

export type Verdict =
  | { kind: "correct"; stdout: string }
  | { kind: "wrong-output"; expected: string; actual: string; stdin: string }
  | { kind: "compile-error"; output: string; advice: string[] }
  | { kind: "runtime-error"; stdout: string; stderr: string; advice: string[] }
  | { kind: "timeout"; limitMs: number }
  | { kind: "system-error"; message: string };

export interface JudgeResult {
  verdict: Verdict;
  /** よくある間違いに当てはまったときの説明 */
  mistakeExplanation?: string;
}

/** 判定と同じ正規化：改行コード、行末の空白、最後の空行を無視する */
export const normalize = (s: string) =>
  s.replace(/\r\n?/g, "\n").split("\n").map((l) => l.replace(/[ \t]+$/, "")).join("\n").replace(/\n+$/, "");

/** 穴埋めの解答をテンプレートに入れる */
export const fillTemplate = (template: string, answers: Record<string, string>) =>
  template.replace(BLANK, (_, id: string) => answers[id] ?? "");

/** 穴埋めの解答から、判定に使うソースを作る */
export function buildSource(problem: Problem, input: Record<string, string> | string): string {
  if (problem.type === "fill") return fillTemplate(problem.template, input as Record<string, string>);
  return input as string;
}

/** よくある間違いに当てはまるか（空白の違いは無視して比べる） */
function findMistake(problem: Problem, input: Record<string, string> | string): string | undefined {
  const squash = (s: string) => s.replace(/\s+/g, " ").trim();
  for (const m of problem.commonMistakes ?? []) {
    if (problem.type === "fill" && m.answers && typeof input !== "string") {
      if (Object.entries(m.answers).every(([id, a]) => squash(input[id] ?? "") === squash(a))) return m.explanation;
    }
    if (problem.type === "code" && m.code && typeof input === "string") {
      if (squash(input) === squash(m.code)) return m.explanation;
    }
  }
  return undefined;
}

// コンパイルエラーのメッセージに応じた、日本語のアドバイス
const COMPILE_ADVICE: [RegExp, string][] = [
  [/';' expected/, "文の終わりにセミコロン「;」がない可能性があります。"],
  [/unclosed character literal/, "文字列をシングルクォーテーション「'」で囲んでいませんか？ Javaの文字列はダブルクォーテーション「\"」で囲みます。"],
  [/unclosed string literal/, "文字列の最後のダブルクォーテーション「\"」が抜けています。"],
  [/illegal character: '#'/, "「#」はJavaでは使えません。コメントは「//」で書きます。"],
  [/illegal character: '\\u(ff08|ff09|ff1b|3000)'/, "全角の記号（（ ）や ；）や全角スペースが混ざっています。記号とスペースは半角で書きます。"],
  [/reached end of file while parsing/, "「}」が足りません。「{」と「}」の数がそろっているか確かめましょう。"],
  [/package system does not exist/, "「system」は大文字で始めて「System」と書きます。Javaは大文字と小文字を区別します。"],
  [/cannot find symbol/, "名前の書き間違いがないか確かめましょう（大文字と小文字の違いも含みます）。文字列なら「\"」で囲む必要があります。"],
  [/class, interface, enum, or record expected|class .* is public, should be declared in a file named/, "プログラムは「public class Main { ... }」の中に書きます。"],
  [/not a statement/, "命令として成り立っていない部分があります。書き方を見直しましょう。"],
  [/possible lossy conversion/, "小数を整数に入れるなど、情報が失われる型変換は自動では行われません。「(int)」のようにキャストしましょう。"],
  [/cannot be converted to boolean/, "if や while の条件は boolean（true / false）にします。等しいかどうかは「=」ではなく「==」で調べます。"],
  [/bad operand types for binary operator/, "演算子の両側の型が合っていません。「1 <= n <= 100」のようには書けないので、「n >= 1 && n <= 100」と分けて書きます。"],
  [/array required, but String found/, "文字列に [ ] は使えません。1文字を取り出すには charAt を使います。"],
  [/might not have been initialized/, "値を入れていない変数を使っています。"],
  [/cannot assign a value to final variable/, "final を付けた変数は、あとから変更できません。"],
  [/the switch expression does not cover all possible input values/, "switch式には default が必要です。"],
  [/missing return statement/, "値を返すメソッドで、return を通らない道があります。どの場合も return で値を返しましょう。"],
  [/unexpected return value/, "void のメソッドでは値を return できません。値を返すなら、戻り値の型を書きます。"],
  [/non-static method .* cannot be referenced from a static context/, "main から直接呼ぶメソッドには static を付けます。"],
  [/cannot be applied to given types/, "メソッドに渡す引数の数や型が、メソッドの定義と合っていません。"],
  [/incompatible types/, "型が合っていません。"],
];

// 実行時の例外に応じた、日本語のアドバイス
const RUNTIME_ADVICE: [RegExp, string][] = [
  [/MAIN_NOT_FOUND/, "Main クラスに「public static void main(String[] args)」が見つかりませんでした。main メソッドの形を確かめましょう。"],
  [/ArrayIndexOutOfBoundsException/, "配列の範囲の外を使おうとしました（ArrayIndexOutOfBoundsException）。添字が 0 〜 長さ-1 に収まっているか確かめましょう。"],
  [/StringIndexOutOfBoundsException/, "文字列の範囲の外を使おうとしました（StringIndexOutOfBoundsException）。"],
  [/NullPointerException/, "null のものを使おうとしました（NullPointerException）。"],
  [/ArithmeticException: \/ by zero/, "0 で割り算をしました（ArithmeticException）。割る数が 0 にならないか確かめましょう。"],
  // ブラウザ内（CheerpJ）では、終わらない再帰が StackOverflowError ではなく、メッセージのない ArithmeticException になる
  [/ArithmeticException(?!:)/, "メソッドの呼び出しが深くなりすぎた可能性があります。再帰に終わりの条件があるか、その条件に届くかを確かめましょう。"],
  [/NumberFormatException/, "数値に変換できない文字列を変換しようとしました（NumberFormatException）。"],
  [/InputMismatchException|NoSuchElementException/, "入力の読み取りに失敗しました。読み取る型や回数が入力と合っているか確かめましょう。"],
  [/IllegalFormatConversionException/, "printf の書式と値の型が合っていません（%d は整数、%f は小数、%s は文字列）。"],
  [/StackOverflowError/, "メソッドの呼び出しが深くなりすぎました（StackOverflowError）。再帰に終わりの条件があるか、その条件に届くかを確かめましょう。"],
];

const adviceFor = (text: string, table: [RegExp, string][]) =>
  table.filter(([re]) => re.test(text)).map(([, a]) => a);

/** ユーザの解答を判定する */
export async function judge(
  problem: Problem,
  input: Record<string, string> | string,
  onPhase?: (p: "compile" | "run") => void,
): Promise<JudgeResult> {
  try {
    return await judgeAllTests(problem, input, onPhase);
  } finally {
    // 実行回数が多くなっていたら、次の判定に備えて実行環境を作り直す
    javaRunner.recycleIfWorn();
  }
}

async function judgeAllTests(
  problem: Problem,
  input: Record<string, string> | string,
  onPhase?: (p: "compile" | "run") => void,
): Promise<JudgeResult> {
  const source = buildSource(problem, input);
  const mistakeExplanation = findMistake(problem, input);

  for (const test of problem.tests) {
    const outcome = await javaRunner.run(source, test.stdin, RUN_LIMIT_MS, onPhase);
    if (outcome.kind === "timeout") return { verdict: { kind: "timeout", limitMs: outcome.limitMs }, mistakeExplanation };
    if (outcome.kind === "error") return { verdict: { kind: "system-error", message: outcome.message } };

    const r = outcome.result;
    if (r.compileExitCode !== 0) {
      return { verdict: { kind: "compile-error", output: r.compileOutput, advice: adviceFor(r.compileOutput, COMPILE_ADVICE) }, mistakeExplanation };
    }
    const stdout = r.stdout ?? "";
    if (r.runExitCode !== 0) {
      const stderr = r.stderr ?? "";
      return { verdict: { kind: "runtime-error", stdout, stderr, advice: adviceFor(stderr, RUNTIME_ADVICE) }, mistakeExplanation };
    }
    if (normalize(stdout) !== normalize(test.expectedStdout)) {
      return { verdict: { kind: "wrong-output", expected: test.expectedStdout, actual: stdout, stdin: test.stdin }, mistakeExplanation };
    }
  }
  return { verdict: { kind: "correct", stdout: "" } };
}
