import { RefreshCw, TrendingDown, TrendingUp } from "lucide-react";
import type { Entry, StockDatum } from "@/types";
import type { Theme } from "@/lib/theme";
import { fmtUsd } from "@/lib/finance";
import { calculateRating, scoreColor, type PillarDetail } from "@/lib/rating";
import { MoatBadge, ScoreBadge } from "@/components/ScoreBadge";

interface StockAnalysisTabProps {
  T: Theme;
  entries: Entry[];
  data: Record<string, StockDatum>;
  dataLoading: boolean;
  dataUpdated: Date | null;
  refresh: () => void;
  onShowDetail: (e: Entry) => void;
}

const BAR_COLOR: Record<"red" | "amber" | "emerald", string> = {
  emerald: "#10B981",
  amber: "#F59E0B",
  red: "#EF4444",
};

/** Recalcule le score en appliquant un prix historique (multiples ajustés au prorata). */
function scoreAtPrice(d: StockDatum, prix: number): number | null {
  if (!d.prix || d.prix <= 0) return null;
  const ratio = prix / d.prix;
  return calculateRating({
    ...d,
    prix,
    per: d.per != null ? d.per * ratio : d.per,
    pfcf: d.pfcf != null ? d.pfcf * ratio : d.pfcf,
    priceToBook: d.priceToBook != null ? d.priceToBook * ratio : d.priceToBook,
  }).global;
}

function Sparkline({ points, stroke }: { points: number[]; stroke: string }) {
  if (points.length < 2) return null;
  const w = 120;
  const h = 32;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const step = w / (points.length - 1);
  const d = points
    .map((v, i) => `${i === 0 ? "M" : "L"} ${(i * step).toFixed(1)} ${(h - ((v - min) / span) * h).toFixed(1)}`)
    .join(" ");
  return (
    <svg width={w} height={h} className="overflow-visible">
      <path d={d} fill="none" stroke={stroke} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" />
      <circle
        cx={w}
        cy={h - ((points[points.length - 1] - min) / span) * h}
        r={2.5}
        fill={stroke}
      />
    </svg>
  );
}

function PillarBar({ T, pillar }: { T: Theme; pillar: PillarDetail }) {
  const color = BAR_COLOR[scoreColor(pillar.note)];
  const pct = (pillar.note / 20) * 100;
  return (
    <div className="space-y-1" title={pillar.explication}>
      <div className="flex items-center justify-between text-xs">
        <span className={`flex items-center gap-1 ${pillar.disponible ? T.textMuted : T.textFaint}`}>
          {pillar.label}
          <span className={T.textFaint}>· {Math.round(pillar.poids * 100)}%</span>
        </span>
        <span className={`font-medium tabular-nums ${pillar.disponible ? T.text : T.textFaint}`}>
          {pillar.disponible ? `${pillar.note.toFixed(1)}/20` : "n/d"}
        </span>
      </div>
      <div className={`h-1.5 rounded-full overflow-hidden ${T.trackBg}`}>
        <div
          className="h-full rounded-full transition-[width] duration-700"
          style={{
            width: `${pillar.disponible ? pct : 0}%`,
            background: color,
            opacity: pillar.disponible ? 1 : 0.3,
          }}
        />
      </div>
    </div>
  );
}

export function StockAnalysisTab({
  T,
  entries,
  data,
  dataLoading,
  dataUpdated,
  refresh,
  onShowDetail,
}: StockAnalysisTabProps) {
  const open = entries.filter((e) => e.type === "Action" && e.statut !== "Vendu");
  const card = `glossy-hover rounded-[24px] ${T.glass} p-4`;

  return (
    <div className="space-y-4">
      <div className={`${card} flex items-center justify-between`}>
        <div>
          <div className={`text-sm font-medium ${T.text}`}>Analyse fondamentale</div>
          <div className={`text-xs ${T.textFaint}`}>
            Notation qualité /20 sur 4 piliers pondérés + estimation de juste valeur (modèle type Morningstar).
          </div>
        </div>
        <button
          onClick={refresh}
          disabled={dataLoading}
          className={`flex items-center gap-1 text-xs ${T.textFaint}`}
        >
          <RefreshCw size={12} className={dataLoading ? "animate-spin" : ""} />
          {dataUpdated
            ? `maj ${dataUpdated.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`
            : "actualiser"}
        </button>
      </div>

      {open.length === 0 && (
        <div className={`${card} text-center ${T.textFaint} py-8`}>
          Aucune action en portefeuille à analyser.
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {open.map((e, i) => {
          const d = data[e.nom];
          const rating = calculateRating(d);
          const history = d?.history ?? [];
          const scoreSeries =
            d && history.length >= 2
              ? history.map((h) => scoreAtPrice(d, h.prix)).filter((v): v is number => v != null)
              : [];
          const deltaPositive = (rating.deltaPercent ?? 0) >= 0;
          return (
            <div
              key={e.id}
              className={card}
              style={{ animation: `glossyFadeUp 0.5s cubic-bezier(0.34,1.56,0.64,1) ${0.05 * i}s both` }}
            >
              <div className="flex items-start justify-between gap-3 mb-3">
                <div>
                  <button
                    onClick={() => onShowDetail(e)}
                    className={`text-base font-semibold ${T.text} hover:underline`}
                  >
                    {e.nom}
                  </button>
                  <div className="mt-1.5 flex items-center gap-2">
                    <ScoreBadge score={rating.global} large />
                    <MoatBadge moat={rating.moat} available={rating.details.moat.disponible} />
                  </div>
                </div>
                {scoreSeries.length >= 2 && (
                  <div className="text-right">
                    <Sparkline
                      points={scoreSeries}
                      stroke={BAR_COLOR[scoreColor(rating.global ?? 0)]}
                    />
                    <div className={`text-[10px] mt-0.5 ${T.textFaint}`}>score · 12 mois</div>
                  </div>
                )}
              </div>

              {/* Fair value */}
              <div className={`rounded-2xl px-3 py-2.5 mb-3 border ${T.rowBorder}`}>
                {rating.fairValue != null ? (
                  <div className="flex items-center justify-between">
                    <div>
                      <div className={`text-xs ${T.textFaint}`}>Juste valeur estimée</div>
                      <div className={`text-lg font-semibold ${T.text}`}>{fmtUsd(rating.fairValue)}</div>
                    </div>
                    {rating.deltaPercent != null && (
                      <div className={`text-right ${deltaPositive ? T.pos : T.neg}`}>
                        <div className="flex items-center gap-1 justify-end text-sm font-medium">
                          {deltaPositive ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                          {deltaPositive ? "+" : ""}
                          {rating.deltaPercent.toFixed(0)}%
                        </div>
                        <div className="text-[11px]">
                          {deltaPositive ? "sous-évalué" : "surévalué"}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className={`text-xs ${T.textFaint}`}>
                    Juste valeur indisponible (bénéfices non fournis par l&apos;API).
                  </div>
                )}
              </div>

              {/* Piliers */}
              <div className="space-y-2.5">
                <PillarBar T={T} pillar={rating.details.moat} />
                <PillarBar T={T} pillar={rating.details.health} />
                <PillarBar T={T} pillar={rating.details.growth} />
                <PillarBar T={T} pillar={rating.details.valuation} />
              </div>
            </div>
          );
        })}
      </div>

      <p className={`text-xs ${T.textFaint}`}>
        Scores estimés à partir de données de marché publiques — indicatifs, à vérifier avant toute décision.
      </p>
    </div>
  );
}
