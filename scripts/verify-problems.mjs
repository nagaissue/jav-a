// 問題データの自動チェック
// 使い方: node scripts/verify-problems.mjs
// JDK 21 が必要（JAVA_HOME か PATH の javac / java を使う）
//
// 確かめること
// - 必須の項目、穴の ID の対応
// - 模範解答を本物の JDK でコンパイル・実行して、すべてのテストケースで正解になるか
// - commonMistakes の解答が実際に不正解になるか

import { readFileSync, readdirSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const problemsDir = join(root, "problems");
const bin = process.env.JAVA_HOME ? join(process.env.JAVA_HOME, "bin") : "";
const javac = bin ? join(bin, "javac") : "javac";
const java = bin ? join(bin, "java") : "java";

const BLANK = /\{\{blank:([a-z0-9]+)\}\}/g;
const REQUIRED = ["id", "order", "format", "type", "title", "statement", "tests", "hints", "explanation", "relatedChapters"];

// 判定と同じ正規化：改行コード、行末の空白、最後の空行を無視する
const normalize = (s) => s.replace(/\r\n?/g, "\n").split("\n").map((l) => l.replace(/[ \t]+$/, "")).join("\n").replace(/\n+$/, "");

const fillTemplate = (template, answers) =>
  template.replace(BLANK, (_, id) => {
    if (!(id in answers)) throw new Error(`穴 ${id} の解答がない`);
    return answers[id];
  });

// ソースをコンパイル・実行し、全テストに通れば { ok: true }
function judge(source, tests) {
  const dir = mkdtempSync(join(tmpdir(), "jav-a-"));
  try {
    writeFileSync(join(dir, "Main.java"), source, "utf8");
    const c = spawnSync(javac, ["-encoding", "UTF-8", "-d", dir, join(dir, "Main.java")], { encoding: "utf8" });
    if (c.error) throw c.error;
    if (c.status !== 0) return { ok: false, reason: "コンパイルエラー", detail: c.stderr };
    for (const t of tests) {
      const r = spawnSync(java, ["-Dstdout.encoding=UTF-8", "-Dstderr.encoding=UTF-8", "-cp", dir, "Main"], {
        input: t.stdin, encoding: "utf8", timeout: 10000,
      });
      if (r.error) return { ok: false, reason: "実行できない／時間切れ", detail: String(r.error) };
      if (r.status !== 0) return { ok: false, reason: `終了コード ${r.status}`, detail: r.stderr };
      if (normalize(r.stdout) !== normalize(t.expectedStdout)) {
        return { ok: false, reason: "出力が違う", detail: `期待:\n${t.expectedStdout}\n実際:\n${r.stdout}` };
      }
    }
    return { ok: true };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

let failures = 0, checked = 0;
const fail = (where, msg) => { failures++; console.log(`NG ${where}: ${msg}`); };

const files = readdirSync(problemsDir).filter((f) => /^ch\d{2}\.json$/.test(f)).sort();
for (const file of files) {
  const data = JSON.parse(readFileSync(join(problemsDir, file), "utf8"));
  const prefix = `ch${String(data.chapter).padStart(2, "0")}-`;
  const ids = new Set();
  data.problems.forEach((p, i) => {
    const where = `${file} ${p.id ?? `#${i + 1}`}`;
    checked++;
    for (const k of REQUIRED) if (p[k] === undefined) fail(where, `${k} がない`);
    if (!p.id?.startsWith(prefix)) fail(where, `id は ${prefix} で始める`);
    if (ids.has(p.id)) fail(where, "id が重複している");
    ids.add(p.id);
    if (p.order !== i + 1) fail(where, `order が ${i + 1} ではない`);

    let modelSource;
    let modelAnswers = {};
    if (p.type === "fill") {
      const inTemplate = [...p.template.matchAll(BLANK)].map((m) => m[1]);
      const inBlanks = p.blanks.map((b) => b.id);
      if (inTemplate.join() !== inBlanks.join()) fail(where, `template の穴 [${inTemplate}] と blanks [${inBlanks}] が一致しない`);
      modelAnswers = Object.fromEntries(p.blanks.map((b) => [b.id, b.answer]));
      modelSource = fillTemplate(p.template, modelAnswers);
    } else if (p.type === "code") {
      modelSource = p.modelAnswer;
    } else {
      fail(where, `type が不明: ${p.type}`);
      return;
    }

    const model = judge(modelSource, p.tests);
    if (!model.ok) fail(where, `模範解答が不正解（${model.reason}）\n${model.detail}`);

    for (const [j, m] of (p.commonMistakes ?? []).entries()) {
      const src = m.code ?? fillTemplate(p.template, { ...modelAnswers, ...m.answers });
      const r = judge(src, p.tests);
      if (r.ok) fail(`${where} commonMistakes[${j}]`, "間違いのはずの解答が正解になった");
    }
    if (model.ok) console.log(`OK ${where}`);
  });
}

console.log(`\n${checked} 問をチェック、問題 ${failures} 件`);
process.exit(failures ? 1 : 0);
