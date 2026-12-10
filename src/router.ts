import { useSyncExternalStore } from "react";

// GitHub Pages ではサーバー側でURLを振り分けられないため、URLの「#」以降で画面を切り替える
// 例：#/  #/chapter/1  #/chapter/1/problem/3

export type Route =
  | { page: "home" }
  | { page: "chapter"; chapter: number }
  | { page: "problem"; chapter: number; order: number };

export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  if (parts[0] === "chapter" && /^\d+$/.test(parts[1] ?? "")) {
    const chapter = Number(parts[1]);
    if (parts[2] === "problem" && /^\d+$/.test(parts[3] ?? "")) {
      return { page: "problem", chapter, order: Number(parts[3]) };
    }
    return { page: "chapter", chapter };
  }
  return { page: "home" };
}

export const href = {
  home: () => "#/",
  chapter: (n: number) => `#/chapter/${n}`,
  problem: (n: number, order: number) => `#/chapter/${n}/problem/${order}`,
};

export function useRoute(): Route {
  const hash = useSyncExternalStore(
    (l) => {
      window.addEventListener("hashchange", l);
      return () => window.removeEventListener("hashchange", l);
    },
    () => window.location.hash,
  );
  return parseRoute(hash);
}
