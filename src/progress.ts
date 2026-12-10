import { useSyncExternalStore } from "react";
import type { Rank } from "./data/types";

// 進捗はブラウザ（localStorage）に保存する
const KEY = "jav-a:progress:v1";

export interface ProblemRecord {
  /** 一度でも正解したか */
  solved: boolean;
  /** 判定した回数 */
  attempts: number;
  /** 正解した回数 */
  correct: number;
}

export interface Progress {
  rank: Rank;
  problems: Record<string, ProblemRecord>;
  /** 解説を読んだ章 */
  lessonsRead: number[];
}

const empty = (): Progress => ({ rank: "無級", problems: {}, lessonsRead: [] });

function load(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...empty(), ...JSON.parse(raw) } : empty();
  } catch {
    return empty();
  }
}

let current = load();
const listeners = new Set<() => void>();

function save(next: Progress) {
  current = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* 保存できなくても動作は続ける */
  }
  listeners.forEach((l) => l());
}

export function recordAttempt(problemId: string, isCorrect: boolean) {
  const prev = current.problems[problemId] ?? { solved: false, attempts: 0, correct: 0 };
  save({
    ...current,
    problems: {
      ...current.problems,
      [problemId]: {
        solved: prev.solved || isCorrect,
        attempts: prev.attempts + 1,
        correct: prev.correct + (isCorrect ? 1 : 0),
      },
    },
  });
}

export function markLessonRead(chapter: number) {
  if (current.lessonsRead.includes(chapter)) return;
  save({ ...current, lessonsRead: [...current.lessonsRead, chapter] });
}

export function resetProgress() {
  save(empty());
}

export function useProgress(): Progress {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => current,
  );
}

/** 章の集計：解いた問題数と正答率（判定した回数に対する正解の割合） */
export function chapterStats(progress: Progress, problemIds: string[]) {
  let solved = 0, attempts = 0, correct = 0;
  for (const id of problemIds) {
    const r = progress.problems[id];
    if (!r) continue;
    if (r.solved) solved++;
    attempts += r.attempts;
    correct += r.correct;
  }
  return { solved, total: problemIds.length, attempts, accuracy: attempts ? correct / attempts : null };
}
