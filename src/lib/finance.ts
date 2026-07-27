import type { Entry, StockDatum } from "@/types";

export function fmt(n: number): string {
  return (n || 0).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

export function fmtUsd(n: number): string {
  return (n || 0).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " $";
}

export function fmtCompact(n: number): string {
  if (!n) return "-";
  if (Math.abs(n) >= 1e9) return (n / 1e9).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " Md";
  if (Math.abs(n) >= 1e6) return (n / 1e6).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " M";
  return n.toLocaleString("fr-FR", { maximumFractionDigits: 0 });
}

export function fmtEurCompact(n: number): string {
  return (n || 0).toLocaleString("fr-FR", { maximumFractionDigits: 0 }) + " €";
}

export function fmtPct(n: number): string {
  if (!isFinite(n)) return "0.0 %";
  return (n >= 0 ? "+" : "") + n.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " %";
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function capitalGain(e: Entry): number {
  return e.valeur > 0 ? e.valeur - e.montant : 0;
}

export function gainTotal(e: Entry): number {
  return (e.gains || 0) + capitalGain(e);
}

export function rendement(e: Entry): number {
  if (!e.montant) return 0;
  return (gainTotal(e) / e.montant) * 100;
}

export function monthKey(dateStr: string | null): string {
  return dateStr ? dateStr.slice(0, 7) : "Sans date";
}

// ─── Legacy simple score (kept for backward compat) ──────────────────────────
export function computeScore(f: StockDatum | undefined | null): number | null {
  if (!f) return null;
  const r = calculateRating(f);
  return r.global;
}

// ─── Morningstar-style rating ─────────────────────────────────────────────────

export type MoatLevel = "Aucun" | "Etroit" | "Large";

export interface RatingDetails {
  moat: number;       // /20
  health: number;     // /20
  growth: number;     // /20
  valuation: number;  // /20
}

export interface StockRating {
  global: number;           // weighted /20, 1 decimal
  moatLevel: MoatLevel;
  fairValue: number | null; // estimated price ($)
  currentPrice: number | null;
  deltaPercent: number | null; // >0 = under-valued
  details: RatingDetails;
}

/**
 * Pure rating function — takes StockDatum and returns a full Morningstar-style
 * analysis. All inputs optional (gracefully falls back to neutral scores).
 *
 * Piliers & pondérations :
 *  - Moat (avantage concurrentiel) : 30%  — marge nette + ROIC proxy
 *  - Santé financière               : 25%  — dette/equity + dividende proxy
 *  - Croissance                     : 20%  — PEG + P/FCF growth proxy
 *  - Valorisation                   : 25%  — PER, P/FCF vs secteur
 */
export function calculateRating(f: StockDatum | undefined | null): StockRating {
  if (!f || f.price == null) {
    return {
      global: 0,
      moatLevel: "Aucun",
      fairValue: null,
      currentPrice: null,
      deltaPercent: null,
      details: { moat: 0, health: 0, growth: 0, valuation: 0 },
    };
  }

  // Remap new field names to local vars used in scoring
  const price = f.price;
  // netMargin is 0-1 in new API (e.g. 0.25 = 25%), scale to %
  const marge = f.netMargin != null ? f.netMargin * 100 : 0;
  const detteEq = f.debtToEquity ?? 1.5;

  // ── 1. Moat ──
  const margeScore = marge > 25 ? 20 : marge > 15 ? 16 : marge > 8 ? 11 : marge > 3 ? 7 : 3;
  const detteScore = detteEq < 0.3 ? 20 : detteEq < 0.7 ? 16 : detteEq < 1.2 ? 12 : detteEq < 2 ? 8 : 4;
  const moat = Math.round((margeScore * 0.6 + detteScore * 0.4) * 10) / 10;

  // ── 2. Santé financière ──
  const divYield = f.dividendYield != null ? f.dividendYield * 100 : 0;
  const divScore = divYield > 4 ? 18 : divYield > 2.5 ? 15 : divYield > 1 ? 12 : divYield > 0 ? 9 : 7;
  // P/FCF proxy: price / (freeCashflow / sharesOutstanding)
  const fcfPerShare = f.freeCashflow != null && f.sharesOutstanding != null && f.sharesOutstanding > 0
    ? f.freeCashflow / f.sharesOutstanding : null;
  const pfcf = fcfPerShare != null && fcfPerShare > 0 ? price / fcfPerShare : 25;
  const pfcfHealthScore = pfcf > 0 && pfcf < 15 ? 18 : pfcf < 25 ? 14 : pfcf < 40 ? 9 : 5;
  const health = Math.round((detteScore * 0.4 + divScore * 0.3 + pfcfHealthScore * 0.3) * 10) / 10;

  // ── 3. Croissance ──
  const per = f.trailingPE ?? 25;
  const pegScore = per > 0 && per < 10 ? 19 : per < 15 ? 16 : per < 20 ? 13 : per < 28 ? 10 : per < 40 ? 7 : 4;
  const pfcfGrowthScore = pfcf > 0 && pfcf < 12 ? 18 : pfcf < 20 ? 14 : pfcf < 30 ? 10 : 5;
  const growth = Math.round((pegScore * 0.55 + pfcfGrowthScore * 0.45) * 10) / 10;

  // ── 4. Valorisation ──
  const perValScore = per > 0 && per < 12 ? 19 : per < 18 ? 16 : per < 25 ? 12 : per < 35 ? 8 : 4;
  const pfcfValScore = pfcf > 0 && pfcf < 12 ? 19 : pfcf < 20 ? 15 : pfcf < 30 ? 11 : 5;
  const valuation = Math.round((perValScore * 0.55 + pfcfValScore * 0.45) * 10) / 10;

  // ── Global ──
  const raw = moat * 0.30 + health * 0.25 + growth * 0.20 + valuation * 0.25;
  const global = Math.round(raw * 10) / 10;
  const moatLevel: MoatLevel = moat >= 15 ? "Large" : moat >= 10 ? "Etroit" : "Aucun";

  // ── Fair Value (DCF simplifié P/FCF 18x) ──
  let fairValue: number | null = null;
  if (pfcf > 0 && price > 0 && pfcf !== 25) {
    const fcfPa = price / pfcf;
    fairValue = Math.round(fcfPa * 18 * 100) / 100;
  }

  const deltaPercent =
    fairValue && price > 0
      ? Math.round(((fairValue - price) / price) * 1000) / 10
      : null;

  return {
    global,
    moatLevel,
    fairValue,
    currentPrice: price,
    deltaPercent,
    details: { moat, health, growth, valuation },
  };
}
