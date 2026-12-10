import { useState, type ReactNode } from "react";
import { href } from "../router";
import { useProgress } from "../progress";
import { RankBadge } from "./RankBadge";

const isSmartphone = () =>
  /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || window.matchMedia("(max-width: 767px)").matches;

/** スマートフォンでは非推奨であることを知らせる（閉じられる） */
function MobileNotice() {
  const [hidden, setHidden] = useState(() => sessionStorage.getItem("jav-a:mobile-notice") === "hidden");
  if (hidden || !isSmartphone()) return null;
  return (
    <div role="note" className="bg-amber-100 border-b border-amber-300 text-amber-900 text-sm">
      <div className="max-w-5xl mx-auto px-4 py-2 flex items-start gap-3">
        <p className="flex-1">
          <strong>スマートフォンでの利用は推奨していません。</strong>
          ブラウザ内でのJavaのコンパイルにとても時間がかかる（初回は1分以上かかることがあります）ため、PCでご利用ください。解説はスマートフォンでも読めます。
        </p>
        <button
          className="shrink-0 underline"
          onClick={() => {
            sessionStorage.setItem("jav-a:mobile-notice", "hidden");
            setHidden(true);
          }}
        >
          閉じる
        </button>
      </div>
    </div>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const progress = useProgress();
  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-slate-900 text-white">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
          <a href={href.home()} className="flex items-baseline gap-2">
            <span className="text-2xl font-extrabold tracking-tight">
              Jav<span className="text-brand-500">-A</span>
            </span>
            <span className="hidden sm:inline text-xs text-slate-400">ジャブを重ねてA級のJavaへ</span>
          </a>
          <RankBadge rank={progress.rank} />
        </div>
      </header>
      <MobileNotice />
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-6">{children}</main>
      <footer className="border-t border-slate-200 text-xs text-slate-500">
        <div className="max-w-5xl mx-auto px-4 py-4 flex flex-wrap gap-x-4 gap-y-1 justify-between">
          <span>Jav-A：Javaを基礎から学ぶ問題演習アプリ（Java 21）</span>
          <span>
            Built with{" "}
            <a className="underline" href="https://cheerpj.com/" target="_blank" rel="noreferrer">
              CheerpJ
            </a>
          </span>
        </div>
      </footer>
    </div>
  );
}
