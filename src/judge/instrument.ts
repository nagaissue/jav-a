// 無限ループ対策：ユーザのJavaコードのループに、制限時間の見張り（__JavA.tick()）を差し込む
//
// CheerpJ では、温まった（高速化された）Javaのコードがループし続けると、ブラウザに処理を返さず
// 画面全体が固まる。そのため、ループのたびに時間を確かめ、制限時間を過ぎたら例外で抜ける。
//
// 差し込み方（行は増やさないので、行番号はずれない）
// - while (条件)        → while (__JavA.tick() && (条件))
// - for (初期化; 条件; 更新) → for (初期化; __JavA.tick() && (条件); 更新)
// - 条件が true や空（for(;;)）のときは、条件を変えると javac の到達可能性の判定が変わるので、
//   ループの本体の先頭に __JavA.tick(); を入れる
// - do { ... } while (...) は本体の先頭に入れる
// - 拡張for（for (T x : list)）は回数が決まっているので差し込まない

export const GUARD_CLASS = "__JavA";

export const GUARD_SOURCE = `public final class ${GUARD_CLASS} {
    private static volatile long deadline = Long.MAX_VALUE;
    private static int count = 0;

    public static void start(long timeoutMs) {
        deadline = System.currentTimeMillis() + timeoutMs;
    }

    public static boolean tick() {
        // 時刻の取得は重いので、1024回に1回だけ確かめる
        if ((++count & 1023) == 0 && System.currentTimeMillis() > deadline) {
            throw new Timeout();
        }
        return true;
    }

    public static final class Timeout extends Error {
        Timeout() {
            super("TIMEOUT", null, false, false);
        }
    }
}
`;

const TICK_EXPR = `${GUARD_CLASS}.tick()`;
const TICK_STMT = ` ${GUARD_CLASS}.tick();`;

interface Edit {
  start: number;
  end: number;
  text: string;
}

const isIdentChar = (c: string | undefined) => !!c && /[A-Za-z0-9_$]/.test(c);

/** 文字列・文字・コメントを読み飛ばした位置を返す（該当しなければ i をそのまま返す） */
function skipLiteralOrComment(src: string, i: number): number {
  const c = src[i];
  const n = src[i + 1];
  if (c === "/" && n === "/") {
    const e = src.indexOf("\n", i);
    return e === -1 ? src.length : e;
  }
  if (c === "/" && n === "*") {
    const e = src.indexOf("*/", i + 2);
    return e === -1 ? src.length : e + 2;
  }
  if (c === '"' && src.startsWith('"""', i)) {
    let j = i + 3;
    while (j < src.length) {
      if (src[j] === "\\") j += 2;
      else if (src.startsWith('"""', j)) return j + 3;
      else j++;
    }
    return src.length;
  }
  if (c === '"' || c === "'") {
    let j = i + 1;
    while (j < src.length && src[j] !== c && src[j] !== "\n") j += src[j] === "\\" ? 2 : 1;
    return Math.min(j + 1, src.length);
  }
  return i;
}

/** 空白とコメントを読み飛ばす */
function skipSpace(src: string, i: number): number {
  for (;;) {
    while (i < src.length && /\s/.test(src[i])) i++;
    if (src[i] === "/" && (src[i + 1] === "/" || src[i + 1] === "*")) i = skipLiteralOrComment(src, i);
    else return i;
  }
}

/** open の位置の「(」に対応する「)」の位置。見つからなければ -1 */
function matchParen(src: string, open: number): number {
  let depth = 0;
  for (let i = open; i < src.length; ) {
    const j = skipLiteralOrComment(src, i);
    if (j !== i) {
      i = j;
      continue;
    }
    if (src[i] === "(") depth++;
    else if (src[i] === ")" && --depth === 0) return i;
    i++;
  }
  return -1;
}

/** 括弧の中を、一番外側の「;」で区切った位置の一覧 */
function topLevelSemicolons(src: string, from: number, to: number): number[] {
  const result: number[] = [];
  let depth = 0;
  for (let i = from; i < to; ) {
    const j = skipLiteralOrComment(src, i);
    if (j !== i) {
      i = j;
      continue;
    }
    const c = src[i];
    if (c === "(" || c === "[" || c === "{") depth++;
    else if (c === ")" || c === "]" || c === "}") depth--;
    else if (c === ";" && depth === 0) result.push(i);
    i++;
  }
  return result;
}

const isConstantTrue = (cond: string) => {
  const t = cond.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "").trim();
  return t === "" || t === "true" || t === "(true)";
};

/** ループ本体の先頭に見張りを入れる編集（本体が { か ; のときだけ） */
function bodyEdit(src: string, afterHeader: number): Edit | null {
  const b = skipSpace(src, afterHeader);
  if (src[b] === "{") return { start: b + 1, end: b + 1, text: TICK_STMT };
  if (src[b] === ";") return { start: b, end: b + 1, text: `{${TICK_STMT} }` };
  return null;
}

/** ユーザのコードに見張りを差し込む */
export function instrumentLoops(src: string): string {
  const edits: Edit[] = [];

  for (let i = 0; i < src.length; ) {
    const j = skipLiteralOrComment(src, i);
    if (j !== i) {
      i = j;
      continue;
    }
    if (!isIdentChar(src[i]) || isIdentChar(src[i - 1]) || src[i - 1] === ".") {
      i++;
      continue;
    }
    let k = i;
    while (isIdentChar(src[k])) k++;
    const word = src.slice(i, k);

    if (word === "while" || word === "for") {
      const open = skipSpace(src, k);
      const close = src[open] === "(" ? matchParen(src, open) : -1;
      if (close !== -1) {
        if (word === "while") {
          const cond = src.slice(open + 1, close);
          const afterClose = skipSpace(src, close + 1);
          // do { } while (条件); の while は、本体側で見張るので何もしない（; が続くのが目印）
          const isDoWhileTail = src[afterClose] === ";" && previousIsDoBody(src, i);
          if (!isDoWhileTail) {
            if (isConstantTrue(cond)) {
              const e = bodyEdit(src, close + 1);
              if (e) edits.push(e);
            } else {
              edits.push({ start: open + 1, end: close, text: `${TICK_EXPR} && (${cond})` });
            }
          }
        } else {
          const semis = topLevelSemicolons(src, open + 1, close);
          if (semis.length === 2) {
            const cond = src.slice(semis[0] + 1, semis[1]);
            if (isConstantTrue(cond)) {
              const e = bodyEdit(src, close + 1);
              if (e) edits.push(e);
            } else {
              edits.push({ start: semis[0] + 1, end: semis[1], text: ` ${TICK_EXPR} && (${cond.trim()})` });
            }
          }
          // semis.length が 2 でなければ拡張for（for (T x : list)）なので何もしない
        }
      }
    } else if (word === "do") {
      const b = skipSpace(src, k);
      if (src[b] === "{") edits.push({ start: b + 1, end: b + 1, text: TICK_STMT });
    }
    i = k;
  }

  // 後ろから適用する（重なる編集は外側を優先して飛ばす）
  edits.sort((a, b) => b.start - a.start);
  let out = src;
  let limit = Infinity;
  for (const e of edits) {
    if (e.end > limit) continue;
    out = out.slice(0, e.start) + e.text + out.slice(e.end);
    limit = e.start;
  }
  return out;
}

/** i の位置の while の直前が、do の本体の閉じ括弧 } かどうか */
function previousIsDoBody(src: string, whilePos: number): boolean {
  let p = whilePos - 1;
  while (p >= 0 && /\s/.test(src[p])) p--;
  if (src[p] !== "}") return false;
  // 対応する { を探す（文字列やコメントの中の括弧は考えない簡易版）
  let depth = 0;
  for (let q = p; q >= 0; q--) {
    if (src[q] === "}") depth++;
    else if (src[q] === "{" && --depth === 0) {
      let r = q - 1;
      while (r >= 0 && /\s/.test(src[r])) r--;
      return src.slice(Math.max(0, r - 1), r + 1) === "do" && !isIdentChar(src[r - 2]);
    }
  }
  return false;
}
