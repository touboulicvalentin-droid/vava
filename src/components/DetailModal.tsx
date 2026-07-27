import { X } from "lucide-react";
import type { CryptoDatum, Entry, StockDatum } from "@/types";
import type { Theme } from "@/lib/theme";
import { calculateRating, fmtCompact, fmtPct, fmtUsd } from "@/lib/finance";
import { MetricRow } from "@/components/MetricRow";
import { ScoreBadge, MoatBadge } from "@/components/ScoreBadge";

interface DetailModalProps {
  asset: Entry | null;
  onClose: () => void;
  data: StockDatum | CryptoDatum | undefined;
  T: Theme;
}

export function DetailModal({ asset, onClose, data, T }: DetailModalProps) {
  if (!asset) return null;
  const isAction = asset.type === "Action";
  const stockData = data as StockDatum | undefined;
  const cryptoData = data as CryptoDatum | undefined;
  const rating = isAction ? calculateRating(stockData) : null;

  const PILLAR_LABELS: Record<string, string> = {
    moat: "Moat",
    health: "Santé",
    growth: "Croissance",
    valuation: "Valorisation",
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className={`${T.glass} rounded-[28px] w-full max-w-md p-5 shadow-2xl`}
        style={{ animation: "glossyPop 0.3s cubic-bezier(0.34,1.56,0.64,1) both" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex gap-2">
            <span className="glossy-dot w-3 h-3 rounded-full bg-red-500" />
            <span className="glossy-dot w-3 h-3 rounded-full bg-yellow-500" />
            <span className="glossy-dot w-3 h-3 rounded-full bg-green-500" />
          </div>
          <button onClick={onClose} className={`glossy-ghost ${T.textMuted}`}>
            <X size={16} />
          </button>
        </div>
        <div className={`text-lg font-semibold ${T.text}`}>{asset.nom}</div>
        <div className={`text-xs ${T.textMuted} mb-3`}>{asset.type}</div>

        {!data && <div className={`text-sm ${T.textMuted}`}>Chargement des données...</div>}

        {data && isAction && rating && (
          <div>
            {/* Score + Moat */}
            <div className="flex items-center gap-2 flex-wrap mb-3">
              <ScoreBadge score={rating.global} large />
              <MoatBadge moat={rating.moatLevel} />
              {rating.deltaPercent != null && (
                <span className={`text-xs px-2 py-0.5 rounded-full border ${rating.deltaPercent > 0 ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" : "bg-red-500/15 text-red-400 border-red-500/30"}`}>
                  Fair Value {rating.fairValue ? fmtUsd(rating.fairValue) : "—"} ({rating.deltaPercent > 0 ? "+" : ""}{rating.deltaPercent.toFixed(1)}%)
                </span>
              )}
            </div>

            {/* 4 pillar mini bars */}
            <div className="space-y-2 mb-3">
              {(Object.keys(PILLAR_LABELS) as (keyof typeof rating.details)[]).map((key) => {
                const s = rating.details[key];
                const pct = (s / 20) * 100;
                const color = s >= 14 ? "bg-emerald-500" : s >= 8 ? "bg-amber-500" : "bg-red-500";
                return (
                  <div key={key}>
                    <div className="flex justify-between text-xs mb-0.5">
                      <span className={T.textFaint}>{PILLAR_LABELS[key]}</span>
                      <span className={T.textMuted}>{s.toFixed(1)}/20</span>
                    </div>
                    <div className={`h-1.5 rounded-full bg-white/5 overflow-hidden`}>
                      <div className={`h-full rounded-full ${color} transition-all duration-700`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Raw metrics */}
            <MetricRow T={T} label="PER" value={stockData?.trailingPE?.toFixed(1)} />
            <MetricRow T={T} label="Marge nette" value={stockData?.netMargin != null ? `${(stockData.netMargin * 100).toFixed(1)}%` : null} />
            <MetricRow T={T} label="Dette / capitaux" value={stockData?.debtToEquity?.toFixed(2)} />
            <MetricRow T={T} label="Rendement dividende" value={stockData?.dividendYield != null ? `${(stockData.dividendYield * 100).toFixed(2)}%` : null} />
            <MetricRow T={T} label="Capitalisation" value={stockData?.marketCap ? fmtCompact(stockData.marketCap) + " $" : null} />
          </div>
        )}

        {data && !isAction && cryptoData && (
          <div>
            <MetricRow T={T} label="Prix" value={fmtUsd(cryptoData.prix ?? 0)} />
            <MetricRow T={T} label="Variation 24h" value={cryptoData.variation24h != null ? fmtPct(cryptoData.variation24h) : null} />
            <MetricRow T={T} label="Capitalisation" value={cryptoData.marketCap ? fmtCompact(cryptoData.marketCap) + " $" : null} />
            <MetricRow T={T} label="Volume 24h" value={cryptoData.volume24h ? fmtCompact(cryptoData.volume24h) + " $" : null} />
          </div>
        )}

        <p className={`text-xs ${T.textFaint} mt-4`}>
          Données estimées via recherche web — à vérifier avant toute décision.
        </p>
      </div>
    </div>
  );
}
