import type { Blank } from "../data/types";

const BLANK_SPLIT = /(\{\{blank:[a-z0-9]+\}\})/;
const BLANK_ID = /^\{\{blank:([a-z0-9]+)\}\}$/;

interface Props {
  template: string;
  blanks: Blank[];
  values: Record<string, string>;
  onChange: (id: string, value: string) => void;
}

const inputBase =
  "font-mono bg-amber-50 border-2 border-amber-400 rounded px-1.5 py-0.5 text-slate-900 focus:outline-none focus:border-brand-500 focus:bg-white";

/** 穴埋め問題：テンプレートのコードの中に入力欄を置いて表示する */
export function FillEditor({ template, blanks, values, onChange }: Props) {
  const byId = new Map(blanks.map((b) => [b.id, b]));
  let blankNo = 0;

  return (
    <pre className="font-mono text-[15px] leading-8 bg-white border border-slate-300 rounded-lg p-4 overflow-x-auto whitespace-pre">
      {template.split(BLANK_SPLIT).map((part, i) => {
        const m = part.match(BLANK_ID);
        if (!m) return <span key={i}>{part}</span>;
        const blank = byId.get(m[1]);
        if (!blank) return <span key={i}>{part}</span>;
        blankNo++;
        const label = `空欄${blankNo}`;
        const common = {
          "aria-label": label,
          placeholder: label,
          value: values[blank.id] ?? "",
          spellCheck: false,
          autoCapitalize: "off",
          autoCorrect: "off",
          autoComplete: "off",
        } as const;

        if (blank.size === "block") {
          return (
            <textarea
              key={i}
              {...common}
              rows={6}
              onChange={(e) => onChange(blank.id, e.target.value)}
              onKeyDown={(e) => {
                // Tab キーで字下げできるようにする
                if (e.key === "Tab" && !e.shiftKey) {
                  e.preventDefault();
                  const t = e.currentTarget;
                  const { selectionStart: s, selectionEnd: en, value } = t;
                  const next = value.slice(0, s) + "    " + value.slice(en);
                  onChange(blank.id, next);
                  requestAnimationFrame(() => t.setSelectionRange(s + 4, s + 4));
                }
              }}
              className={`${inputBase} block w-full min-w-[32ch] my-1 leading-6`}
            />
          );
        }
        // 幅は答えの長さではなく欄の種類で決める（答えの文字数がわからないように）
        const width = blank.size === "word" ? 10 : blank.size === "expression" ? 18 : 44;
        return (
          <input
            key={i}
            {...common}
            onChange={(e) => onChange(blank.id, e.target.value)}
            style={{ width: `${width}ch` }}
            className={`${inputBase} max-w-full`}
          />
        );
      })}
    </pre>
  );
}
