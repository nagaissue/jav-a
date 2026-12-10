import { useEffect, useRef } from "react";
import { EditorView, basicSetup } from "codemirror";
import { java } from "@codemirror/lang-java";
import { indentUnit } from "@codemirror/language";
import { EditorState } from "@codemirror/state";

interface Props {
  value: string;
  onChange: (value: string) => void;
  ariaLabel?: string;
}

/** Javaのコードを書くエディタ（CodeMirror 6） */
export function CodeEditor({ value, onChange, ariaLabel = "Javaのコード" }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: value,
        extensions: [
          basicSetup,
          java(),
          indentUnit.of("    "),
          EditorView.contentAttributes.of({ "aria-label": ariaLabel }),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) onChangeRef.current(u.state.doc.toString());
          }),
        ],
      }),
    });
    view.current = v;
    return () => v.destroy();
    // エディタは最初に1回だけ作る
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 外から値が変わったとき（「最初に戻す」など）だけ反映する
  useEffect(() => {
    const v = view.current;
    if (v && v.state.doc.toString() !== value) {
      v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } });
    }
  }, [value]);

  return <div ref={host} />;
}
