export type AssetType = "Action" | "Crypto" | "Crowdfunding" | "Immobilier" | "Autre";

export type AssetStatus = "En cours" | "Remboursé" | "En portefeuille" | "Vendu";

export interface Entry {
  id: string;
  nom: string;
  type: AssetType;
  projet: string;
  date: string | null;
  montant: number;
  gains: number;
  valeur: number;
  statut: AssetStatus;
  quantite: number | null;
  prix_achat: number | null;
  prix_vente: number | null;
  created_at: string;
}

export interface NewEntry {
  nom: string;
  type: AssetType;
  projet?: string;
  date?: string | null;
  montant?: number;
  gains?: number;
  valeur?: number;
  statut?: AssetStatus;
  quantite?: number | null;
  prix_achat?: number | null;
  prix_vente?: number | null;
}

/**
 * Unified ticker data — populated by yahooClient (browser-direct) or the
 * Edge Function (portfolio tickers).  All financial fields nullable.
 */
export interface StockDatum {
  // ── Identity ──────────────────────────────────────────────────────────────
  ticker: string;
  shortName: string | null;
  longName: string | null;
  currency: string | null;
  exchange: string | null;
  quoteType: string | null;
  // ── Price ─────────────────────────────────────────────────────────────────
  price: number | null;
  previousClose: number | null;
  open: number | null;
  dayHigh: number | null;
  dayLow: number | null;
  change: number | null;
  changePct: number | null;
  bid: number | null;
  ask: number | null;
  fiftyTwoWeekHigh: number | null;
  fiftyTwoWeekLow: number | null;
  fiftyDayAvg: number | null;
  twoHundredDayAvg: number | null;
  // ── Volume ────────────────────────────────────────────────────────────────
  volume: number | null;
  avgVolume: number | null;
  avgVolume3Month: number | null;
  // ── Cap / shares ──────────────────────────────────────────────────────────
  marketCap: number | null;
  sharesOutstanding: number | null;
  floatShares: number | null;
  circulatingSupply: number | null;
  // ── Valuation ─────────────────────────────────────────────────────────────
  trailingPE: number | null;
  forwardPE: number | null;
  priceToBook: number | null;
  priceToSales: number | null;
  ev: number | null;
  evToRevenue: number | null;
  evToEbitda: number | null;
  eps: number | null;
  epsForward: number | null;
  bookValue: number | null;
  beta: number | null;
  // ── Profitability ─────────────────────────────────────────────────────────
  grossMargin: number | null;
  operatingMargin: number | null;
  netMargin: number | null;
  roe: number | null;
  roa: number | null;
  // ── Growth ────────────────────────────────────────────────────────────────
  revenueGrowth: number | null;
  earningsGrowth: number | null;
  // ── Income ────────────────────────────────────────────────────────────────
  totalRevenue: number | null;
  grossProfits: number | null;
  ebitda: number | null;
  netIncome: number | null;
  freeCashflow: number | null;
  operatingCashflow: number | null;
  // ── Balance sheet ─────────────────────────────────────────────────────────
  totalDebt: number | null;
  totalCash: number | null;
  debtToEquity: number | null;
  currentRatio: number | null;
  quickRatio: number | null;
  shortRatio: number | null;
  shortPct: number | null;
  insiderPct: number | null;
  institutionPct: number | null;
  // ── Dividend ──────────────────────────────────────────────────────────────
  dividendRate: number | null;
  dividendYield: number | null;
  exDividendDate: string | null;
  // ── Analyst ───────────────────────────────────────────────────────────────
  analystCount: number | null;
  targetPrice: number | null;
  targetHigh: number | null;
  targetLow: number | null;
  recommendation: string | null;
  // ── Profile ───────────────────────────────────────────────────────────────
  sector: string | null;
  industry: string | null;
  description: string | null;
  country: string | null;
  employes: number | null;
  site: string | null;
}

export interface CryptoDatum {
  prix: number | null;
  variation24h: number | null;
  marketCap: number | null;
  volume24h: number | null;
}

export interface Suggestion {
  symbol: string;
  name: string;
}

export interface SearchResult {
  symbol: string;
  shortName: string;
  exchange: string;
  type: string;
}
