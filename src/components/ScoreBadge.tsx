import type { MoatLevel } from "@/lib/rating";
import { scoreColor } from "@/lib/rating";

const COLOR_CLASS: Record<"red" | "amber" | "emerald", string> = {
  emerald: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  amber: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  red: "bg-red-500/15 text-red-400 border-red-500/30",
};

interface ScoreBadgeProps {
  score: number | null;
  large?: boolean;
}

export function ScoreBadge({ score, large }: ScoreBadgeProps) {
  if (score == null) return <span className="text-xs text-neutral-400">-</span>;
  const color = COLOR_CLASS[scoreColor(score)];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border font-semibold shadow-[0_1px_0_rgba(255,255,255,0.35)_inset] ${color} ${large ? "text-sm px-3 py-1" : "text-xs px-2 py-0.5"}`}
      style={{ animation: "glossyPop 0.4s cubic-bezier(0.34,1.56,0.64,1) both" }}
    >
      {score.toFixed(1)}/20
    </span>
  );
}

const MOAT_CLASS: Record<MoatLevel, string> = {
  Large: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  Étroit: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  Aucun: "bg-neutral-500/15 text-neutral-400 border-neutral-500/30",
};

interface MoatBadgeProps {
  moat: MoatLevel;
  available?: boolean;
}

export function MoatBadge({ moat, available = true }: MoatBadgeProps) {
  const label = available ? moat : "N/A";
  const cls = available ? MOAT_CLASS[moat] : MOAT_CLASS.Aucun;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border text-xs font-medium px-2 py-0.5 ${cls}`}
      title="Avantage concurrentiel durable (moat) : Aucun / Étroit / Large"
    >
      Moat&nbsp;·&nbsp;{label}
    </span>
  );
}
