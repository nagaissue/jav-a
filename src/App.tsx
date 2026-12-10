import { useEffect } from "react";
import { Layout } from "./components/Layout";
import { useRoute } from "./router";
import { HomePage } from "./pages/HomePage";
import { ChapterPage } from "./pages/ChapterPage";
import { ProblemPage } from "./pages/ProblemPage";

export function App() {
  const route = useRoute();

  // 画面が切り替わったら先頭までスクロールする
  const key = window.location.hash;
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [key]);

  return (
    <Layout>
      {route.page === "home" && <HomePage />}
      {route.page === "chapter" && <ChapterPage chapterNo={route.chapter} />}
      {route.page === "problem" && <ProblemPage chapterNo={route.chapter} order={route.order} />}
    </Layout>
  );
}
