import type { StockDatum } from "@/types";
import { clamp } from "@/lib/finance";

export type MoatLevel = "Aucun" | "Étroit" | "Large";

export interface PillarDetail {
  /** Note du pilier sur 20. */
  note: number;
  /** Poids du pilier dans le score global (fraction). */
  poids: number;
  /** true si le pilier repose sur des données réelles, false s'il est neutralisé. */
  disponible: boolean;
  label: string;
  /** Explication du calcul, affichée en tooltip. */
  explication: string;
}

export interface RatingResult {
  /** Score qualité global /20 (null si aucune donnée exploitable). */
  global: number | null;
  moat: MoatLevel;
  /** Estimation de la juste valeur (Fair Value) en devise de cotation (USD). */
  fairValue: number | null;
  /** Écart Fair Value vs prix : positif = sous-évalué, négatif = surévalué. */
  deltaPercent: number | null;
  /** Rentabilité des capitaux propres estimée (%). */
  roe: number | null;
  details: {
    moat: PillarDetail;
    health: PillarDetail;
    growth: PillarDetail;
    valuation: PillarDetail;
  };
}

/** Pondération inspirée de Morningstar : le moat pèse le plus lourd. */
const WEIGHTS = { moat: 0.3, health: 0.25, growth: 0.2, valuation: 0.25 };

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function avg(nums: number[]): number {
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

/**
 * Calcule une évaluation qualité + fair value sur le modèle Morningstar.
 * Fonction pure et testable : mêmes entrées → mêmes sorties.
 */
export function calculateRating(d: StockDatum | undefined | null): RatingResult {
  const prix = d?.prix ?? null;
  const per = d?.per ?? null;
  const pfcf = d?.pfcf ?? null;
  const margeNette = d?.margeNette ?? null;
  const detteEquity = d?.detteEquity ?? null;
  const epsTtm = d?.epsTtm ?? null;
  const epsForward = d?.epsForward ?? null;
  const priceToBook = d?.priceToBook ?? null;

  // ROE ≈ BPA / (valeur comptable par action) = BPA × (P/B) / prix.
  let roe: number | null = null;
  if (epsTtm != null && priceToBook != null && priceToBook > 0 && prix != null && prix > 0) {
    roe = (epsTtm * priceToBook) / prix * 100;
  }

  /* ---------------------------- Moat (avantage concurrentiel) --------------------------- */
  const moatSignals: number[] = [];
  if (roe != null) moatSignals.push(clamp((roe / 22) * 20, 0, 20)); // 22% ROE → excellent
  if (margeNette != null) moatSignals.push(clamp((margeNette / 25) * 20, 0, 20)); // 25% marge → excellent
  const moatDispo = moatSignals.length > 0;
  const moatNote = moatDispo ? avg(moatSignals) : 10;

  /* ------------------------------- Santé financière ------------------------------ */
  let healthNote = 10;
  let healthDispo = false;
  if (detteEquity != null) {
    healthNote = clamp(20 - detteEquity * 8, 0, 20); // D/E 0 → 20, D/E 2.5 → 0
    healthDispo = true;
    if (epsTtm != null && epsTtm < 0) healthNote = Math.min(healthNote, 6); // pertes = fragilité
  } else if (epsTtm != null) {
    healthNote = epsTtm > 0 ? 13 : 5; // proxy : rentable ou en perte
    healthDispo = true;
  }

  /* ---------------------------------- Croissance --------------------------------- */
  let growthNote = 10;
  let growthDispo = false;
  if (epsTtm != null && epsForward != null && epsTtm > 0) {
    const g = ((epsForward - epsTtm) / Math.abs(epsTtm)) * 100; // croissance BPA prévue (%)
    growthNote = clamp(10 + g * 0.6, 0, 20); // 0% → 10, +16% → ~20
    growthDispo = true;
  }

  /* ------------------------------ Valorisation relative -------------------------- */
  const valoSignals: number[] = [];
  if (per != null && per > 0) valoSignals.push(clamp(20 - (per - 16) * 0.7, 0, 20));
  if (pfcf != null && pfcf > 0) valoSignals.push(clamp(20 - (pfcf - 16) * 0.7, 0, 20));
  if (priceToBook != null && priceToBook > 0) valoSignals.push(clamp(20 - (priceToBook - 3) * 2.5, 0, 20));
  const valoDispo = valoSignals.length > 0;
  const valoNote = valoDispo ? avg(valoSignals) : 10;

  /* --------------------------------- Score global -------------------------------- */
  const pillars = [
    { note: moatNote, poids: WEIGHTS.moat, dispo: moatDispo },
    { note: healthNote, poids: WEIGHTS.health, dispo: healthDispo },
    { note: growthNote, poids: WEIGHTS.growth, dispo: growthDispo },
    { note: valoNote, poids: WEIGHTS.valuation, dispo: valoDispo },
  ];
  let acc = 0;
  let wsum = 0;
  for (const p of pillars) {
    if (p.dispo) {
      acc += p.note * p.poids;
      wsum += p.poids;
    }
  }
  const global = wsum > 0 ? round1(acc / wsum) : null;

  /* ---------------------------------- Fair Value --------------------------------- */
  // PER "juste" ajusté par la qualité du moat et la croissance, appliqué au BPA TTM.
  let fairValue: number | null = null;
  let deltaPercent: number | null = null;
  if (epsTtm != null && epsTtm > 0) {
    const fairPer = clamp(13 + (moatNote - 10) * 0.7 + (growthNote - 10) * 0.6, 8, 40);
    fairValue = round1(epsTtm * fairPer);
    if (prix != null && prix > 0) {
      deltaPercent = round1(((fairValue - prix) / prix) * 100);
    }
  }

  const moat: MoatLevel = !moatDispo
    ? "Aucun"
    : moatNote >= 14
      ? "Large"
      : moatNote >= 7
        ? "Étroit"
        : "Aucun";

  return {
    global,
    moat,
    fairValue,
    deltaPercent,
    roe: roe != null ? round1(roe) : null,
    details: {
      moat: {
        note: round1(moatNote),
        poids: WEIGHTS.moat,
        disponible: moatDispo,
        label: "Moat",
        explication: moatDispo
          ? `Avantage concurrentiel évalué via le ROE (${roe != null ? roe.toFixed(1) + "%" : "n/d"}) et la marge nette (${margeNette != null ? margeNette.toFixed(1) + "%" : "n/d"}).`
          : "Aucune donnée de rentabilité disponible — pilier neutralisé.",
      },
      health: {
        note: round1(healthNote),
        poids: WEIGHTS.health,
        disponible: healthDispo,
        label: "Santé financière",
        explication: healthDispo
          ? `Solidité du bilan : dette/capitaux ${detteEquity != null ? detteEquity.toFixed(2) : "n/d"}, bénéfices ${epsTtm != null ? (epsTtm > 0 ? "positifs" : "négatifs") : "n/d"}.`
          : "Aucune donnée de bilan disponible — pilier neutralisé.",
      },
      growth: {
        note: round1(growthNote),
        poids: WEIGHTS.growth,
        disponible: growthDispo,
        label: "Croissance",
        explication: growthDispo
          ? `Croissance du BPA anticipée (BPA prévu ${epsForward?.toFixed(2)} vs actuel ${epsTtm?.toFixed(2)}).`
          : "Prévisions de bénéfices indisponibles — pilier neutralisé.",
      },
      valuation: {
        note: round1(valoNote),
        poids: WEIGHTS.valuation,
        disponible: valoDispo,
        label: "Valorisation",
        explication: valoDispo
          ? `Multiples vs référence : PER ${per != null ? per.toFixed(1) : "n/d"}, P/FCF ${pfcf != null ? pfcf.toFixed(1) : "n/d"}, P/B ${priceToBook != null ? priceToBook.toFixed(1) : "n/d"}.`
          : "Aucun multiple de valorisation disponible — pilier neutralisé.",
      },
    },
  };
}

/** Couleur sémantique d'un score /20 (rouge / orange / vert). */
export function scoreColor(score: number): "red" | "amber" | "emerald" {
  if (score >= 14) return "emerald";
  if (score >= 8) return "amber";
  return "red";
}
