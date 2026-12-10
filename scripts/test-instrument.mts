// 無限ループ対策（src/judge/instrument.ts）の確認
// 使い方: npm run test:instrument（JDK 21 が必要。JAVA_HOME か PATH の JDK を使う）
// ループに見張りを差し込んだコードを本物の JDK でコンパイル・実行し、
// 無限ループは時間切れになり、普通のループは結果が変わらず、行番号もずれないことを確かめる
import { instrumentLoops, GUARD_SOURCE } from "../src/judge/instrument.ts";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";

const JDK = process.env.JAVA_HOME ? join(process.env.JAVA_HOME, "bin") + "/" : "";
const harness = `public class Harness {
  public static void main(String[] a) throws Exception {
    __JavA.start(1500);
    try { Main.main(new String[0]); System.out.println("END"); }
    catch (__JavA.Timeout t) { System.out.println("TIMEOUT"); }
  }
}`;
const main = (body: string, extra = "") => `public class Main {
${extra}
    public static void main(String[] args) {
${body}
    }
}`;

const cases: [string, string, string][] = [
  ["while(true) 空", main("while (true) { }"), "TIMEOUT"],
  ["for(;;)", main("for (;;) { }"), "TIMEOUT"],
  ["while 本体に括弧なし", main("int i = 0;\nwhile (i < 3) System.out.println(i);"), "TIMEOUT"],
  ["for 本体に括弧なし", main("for (int i = 0; i < 3; ) System.out.println(i);"), "TIMEOUT"],
  ["while(true) 空文", main("while (true);"), "TIMEOUT"],
  ["do-while(true)", main("int x = 0;\ndo { x++; } while (true);"), "TIMEOUT"],
  ["do-while 条件あり", main("int x = 0;\ndo { x = 1; } while (x > 0);"), "TIMEOUT"],
  ["入れ子", main("for (int i = 0; i < 3; i++) {\n  for (int j = 0; j < 3; j--) { }\n}"), "TIMEOUT"],
  ["複数行の条件", main("int i = 0;\nwhile (i < 10\n   && i >= 0) {\n}"), "TIMEOUT"],
  ["ラベル付き", main("outer:\nfor (int i = 0; ; i++) {\n  for (int j = 0; j < 2; j++) { if (j == 5) break outer; }\n}"), "TIMEOUT"],
  ["正常終了するループ", main('int s = 0;\nfor (int i = 1; i <= 10; i++) s += i;\nint k = 0;\nwhile (k < 3) { k++; }\ndo { k--; } while (k > 0);\nfor (int v : new int[]{1,2,3}) s += v;\nSystem.out.println(s + " " + k);'), "61 0\nEND"],
  ["文字列とコメントの中の while", main('System.out.println("while (true) { for(;;) }"); // while (true)\n/* for (;;) {} */\nString t = """\n    do { } while (true);\n    """;\nSystem.out.print(t);'), "while (true) { for(;;) }\ndo { } while (true);\nEND"],
  ["while(true) と return（到達可能性）", main("System.out.println(f());", "    static int f() {\n        int i = 0;\n        while (true) {\n            if (++i == 5) return i;\n        }\n    }"), "5\nEND"],
  ["for(;;) と return", main("System.out.println(g());", "    static int g() {\n        for (int i = 0; ; i++) {\n            if (i == 7) return i;\n        }\n    }"), "7\nEND"],
  ["char の中の括弧", main("char c = ')';\nint i = 0;\nwhile (c == ')' && i < 2) { i++; }\nSystem.out.println(i);"), "2\nEND"],
];

let ng = 0;
for (const [name, src, expected] of cases) {
  const dir = mkdtempSync(join(tmpdir(), "instr-"));
  const inst = instrumentLoops(src);
  // 行数が変わっていないこと
  const sameLines = inst.split("\n").length === src.split("\n").length;
  writeFileSync(join(dir, "Main.java"), inst);
  writeFileSync(join(dir, "__JavA.java"), GUARD_SOURCE);
  writeFileSync(join(dir, "Harness.java"), harness);
  const c = spawnSync(JDK + "javac", ["-d", dir, join(dir, "Main.java"), join(dir, "__JavA.java"), join(dir, "Harness.java")], { encoding: "utf8" });
  let out = "";
  if (c.status !== 0) out = "COMPILE ERROR: " + c.stderr.split("\n")[0];
  else {
    const r = spawnSync(JDK + "java", ["-cp", dir, "Harness"], { encoding: "utf8", timeout: 20000, maxBuffer: 1024 * 1024 * 1024 });
    const lines = (r.stdout ?? "").replace(/\r/g, "").trim().split("\n"); out = (expected === "TIMEOUT" ? lines.at(-1) : lines.join("\n")) || `（出力なし: ${r.error ?? r.stderr}）`;
  }
  const ok = out === expected && sameLines;
  if (!ok) ng++;
  console.log(`${ok ? "OK" : "NG"} ${name}${sameLines ? "" : "（行数が変わった）"}${ok ? "" : `\n   期待: ${JSON.stringify(expected)}\n   実際: ${JSON.stringify(out)}\n   変換後:\n${inst}`}`);
  rmSync(dir, { recursive: true, force: true });
}
console.log(`NG ${ng} 件`);
process.exit(ng ? 1 : 0);



