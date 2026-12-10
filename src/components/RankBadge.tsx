import type { Rank } from "../data/types";

const COLORS: Record<Rank, string> = {
  無級: "bg-slate-600 text-white",
  C級: "bg-emerald-600 text-white",
  B級: "bg-sky-600 text-white",
  A級: "bg-brand-500 text-white",
};

export function RankBadge({ rank }: { rank: Rank }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-bold ${COLORS[rank]}`}>
      <span className="text-xs font-normal opacity-80">現在</span>
      {rank}
    </span>
  );
}
