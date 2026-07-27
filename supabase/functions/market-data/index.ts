import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

/* ─────────────────────── Types ─────────────────────── */

interface StockDatum {
  ticker: string;
  shortName: string | null;
  longName: string | null;
  currency: string | null;
  exchange: string | null;
  quoteType: string | null;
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
  volume: number | null;
  avgVolume: number | null;
  avgVolume3Month: number | null;
  marketCap: number | null;
  sharesOutstanding: number | null;
  floatShares: number | null;
  circulatingSupply: number | null;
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
  grossMargin: number | null;
  operatingMargin: number | null;
  netMargin: number | null;
  roe: number | null;
  roa: number | null;
  revenueGrowth: number | null;
  earningsGrowth: number | null;
  totalRevenue: number | null;
  grossProfits: number | null;
  ebitda: number | null;
  netIncome: number | null;
  freeCashflow: number | null;
  operatingCashflow: number | null;
  totalDebt: number | null;
  totalCash: number | null;
  debtToEquity: number | null;
  currentRatio: number | null;
  quickRatio: number | null;
  shortRatio: number | null;
  shortPct: number | null;
  insiderPct: number | null;
  institutionPct: number | null;
  dividendRate: number | null;
  dividendYield: number | null;
  exDividendDate: string | null;
  analystCount: number | null;
  targetPrice: number | null;
  targetHigh: number | null;
  targetLow: number | null;
  recommendation: string | null;
  sector: string | null;
  industry: string | null;
  description: string | null;
  country: string | null;
  employes: number | null;
  site: string | null;
}

interface CryptoDatum {
  prix: number | null;
  variation24h: number | null;
  marketCap: number | null;
  volume24h: number | null;
}

interface SearchResult {
  symbol: string;
  shortName: string;
  exchange: string;
  type: string;
}

/* ─────────────────────── Helpers ─────────────────────── */

const n = (v: unknown): number | null => {
  if (typeof v === "number" && isFinite(v)) return v;
  if (v && typeof v === "object" && "raw" in v) return n((v as Record<string, unknown>).raw);
  return null;
};
const s = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

/* ─────────────────── Yahoo crumb/cookie ─────────────────── */

interface YahooCred { crumb: string; cookie: string }

async function getYahooCred(): Promise<YahooCred | null> {
  try {
    // Step 1: get cookies from fc.yahoo.com
    const cookieResp = await fetch("https://fc.yahoo.com", {
      headers: { "User-Agent": UA, "Accept": "text/html" },
      redirect: "follow",
    });
    const setCookie = cookieResp.headers.get("set-cookie") ?? "";
    // Extract the A3 / B / GUC cookies
    const cookieStr = setCookie.split(",")
      .map((c) => c.trim().split(";")[0])
      .filter(Boolean)
      .join("; ");

    // Step 2: get crumb
    const crumbResp = await fetch("https://query1.finance.yahoo.com/v1/test/getcrumb", {
      headers: {
        "User-Agent": UA,
        "Cookie": cookieStr,
        "Accept": "text/plain",
      },
    });
    if (!crumbResp.ok) return null;
    const crumb = (await crumbResp.text()).trim();
    if (!crumb || crumb.includes("<")) return null;
    return { crumb, cookie: cookieStr };
  } catch {
    return null;
  }
}

/* ─────────────────── Stooq fallback (price only) ─────────────────── */

function toStooqSymbol(ticker: string): string {
  const t = ticker.toUpperCase();
  if (t.includes(".")) return t.replace(/\./g, ".");
  const cryptoSet = new Set(["BTC", "ETH", "SOL", "BNB", "XRP", "ADA", "DOGE", "AVAX", "LINK", "DOT", "LTC", "ATOM", "NEAR", "ICP", "FIL", "APT", "ARB", "OP", "INJ", "RNDR", "PEPE", "WIF", "BONK", "TON", "TRX", "HBAR", "VET", "SAND", "MANA"]);
  if (cryptoSet.has(t)) return `${t}-USD.CC`;
  return `${t}.US`;
}

async function fetchStooqPrice(ticker: string): Promise<number | null> {
  const sym = toStooqSymbol(ticker);
  try {
    const r = await fetch(`https://stooq.com/q/l/?s=${encodeURIComponent(sym)}&f=sd2t2ohlcv&h&e=csv`, {
      headers: { "User-Agent": UA },
    });
    if (!r.ok) return null;
    const text = await r.text();
    const lines = text.trim().split("\n");
    if (lines.length < 2) return null;
    const parts = lines[1].split(",");
    const close = parseFloat(parts[6]);
    return isNaN(close) || close <= 0 ? null : close;
  } catch {
    return null;
  }
}

/* ─────────────────── Stock history (monthly, 1y) ─────────────────── */

async function fetchStockHistory(ticker: string, cred: YahooCred | null): Promise<{ mois: string; valeur: number }[]> {
  const baseHeaders: Record<string, string> = { "User-Agent": UA, "Accept": "application/json" };
  if (cred) baseHeaders["Cookie"] = cred.cookie;
  try {
    const r = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?interval=1mo&range=1y`,
      { headers: baseHeaders },
    );
    if (r.ok) {
      const d = await r.json() as { chart?: { result?: Array<{ timestamp?: number[]; indicators?: { quote?: Array<{ close?: (number | null)[] }> } }> } };
      const res = d?.chart?.result?.[0];
      const ts = res?.timestamp ?? [];
      const closes = res?.indicators?.quote?.[0]?.close ?? [];
      const out: { mois: string; valeur: number }[] = [];
      for (let i = 0; i < ts.length; i++) {
        const c = closes[i];
        if (c == null) continue;
        const dt = new Date(ts[i] * 1000);
        out.push({ mois: `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`, valeur: Math.round(c * 100) / 100 });
      }
      if (out.length) return out.slice(-12);
    }
  } catch { /* ignore */ }
  return [];
}

/* ─────────────────── Yahoo Search ─────────────────── */

async function searchTickers(query: string, cred: YahooCred | null): Promise<SearchResult[]> {
  const headers: Record<string, string> = { "User-Agent": UA, "Accept": "application/json" };
  if (cred) headers["Cookie"] = cred.cookie;
  const crumbParam = cred ? `&crumb=${encodeURIComponent(cred.crumb)}` : "";
  try {
    const r = await fetch(
      `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(query)}&quotesCount=20&newsCount=0&enableFuzzyQuery=true&enableCb=false${crumbParam}`,
      { headers },
    );
    if (!r.ok) return [];
    const d = await r.json() as { quotes?: Array<Record<string, unknown>> };
    const quotes = d?.quotes ?? [];
    return quotes
      .filter((q) => q.symbol && q.quoteType !== "OPTION" && q.quoteType !== "FUTURE")
      .slice(0, 15)
      .map((q) => ({
        symbol: String(q.symbol),
        shortName: String(q.shortname ?? q.longname ?? q.symbol),
        exchange: String(q.exchange ?? q.fullExchangeName ?? ""),
        type: String(q.typeDisp ?? q.quoteType ?? "Equity"),
      }));
  } catch {
    return [];
  }
}

/* ─────────────────── Main stock fetch (v10 quoteSummary + v8 chart) ─────────────────── */

async function fetchStocks(tickers: string[], cred: YahooCred | null): Promise<Record<string, StockDatum>> {
  const results: Record<string, StockDatum> = {};
  const headers: Record<string, string> = { "User-Agent": UA, "Accept": "application/json" };
  if (cred) headers["Cookie"] = cred.cookie;

  await Promise.all(tickers.map(async (sym) => {
    // Step A: price + basic from v8/chart (always works)
    let price: number | null = null;
    let chartMeta: Record<string, unknown> = {};
    try {
      const r = await fetch(
        `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=1d&range=1d`,
        { headers },
      );
      if (r.ok) {
        const d = await r.json() as { chart?: { result?: Array<{ meta?: Record<string, unknown> }> } };
        chartMeta = d?.chart?.result?.[0]?.meta ?? {};
        price = n(chartMeta.regularMarketPrice);
      }
    } catch { /* ignore */ }

    // Step B: fundamentals from v10/quoteSummary with crumb
    let fd: Record<string, unknown> = {};
    let ks: Record<string, unknown> = {};
    let sd: Record<string, unknown> = {};
    let ap: Record<string, unknown> = {};
    let pr: Record<string, unknown> = {};

    if (cred) {
      const crumbParam = `&crumb=${encodeURIComponent(cred.crumb)}`;
      const modules = "financialData,defaultKeyStatistics,summaryDetail,assetProfile,price";
      try {
        const r = await fetch(
          `https://query1.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(sym)}?modules=${modules}${crumbParam}`,
          { headers },
        );
        if (r.ok) {
          const d = await r.json() as { quoteSummary?: { result?: Array<Record<string, Record<string, unknown>>> } };
          const result = d?.quoteSummary?.result?.[0];
          if (result) {
            fd = (result.financialData as Record<string, unknown>) ?? {};
            ks = (result.defaultKeyStatistics as Record<string, unknown>) ?? {};
            sd = (result.summaryDetail as Record<string, unknown>) ?? {};
            ap = (result.assetProfile as Record<string, unknown>) ?? {};
            pr = (result.price as Record<string, unknown>) ?? {};
            // Use quoteSummary price if more complete
            if (!price) price = n(pr.regularMarketPrice) ?? n(fd.currentPrice);
          }
        }
      } catch { /* ignore */ }
    }

    // Stooq fallback if still no price
    if (!price) price = await fetchStooqPrice(sym);
    if (!price) return;

    const exDiv = n(sd.exDividendDate);

    results[sym] = {
      ticker: sym,
      price,
      shortName: s(pr.shortName) ?? s(chartMeta.shortName) ?? null,
      longName: s(pr.longName) ?? null,
      currency: s(pr.currency) ?? s(chartMeta.currency) ?? null,
      exchange: s(pr.exchangeName) ?? s(pr.exchange) ?? s(chartMeta.exchangeName) ?? null,
      quoteType: s(pr.quoteType) ?? null,
      previousClose: n(pr.regularMarketPreviousClose) ?? n(chartMeta.chartPreviousClose) ?? n(chartMeta.previousClose),
      open: n(pr.regularMarketOpen) ?? n(chartMeta.regularMarketOpen),
      dayHigh: n(pr.regularMarketDayHigh) ?? n(chartMeta.regularMarketDayHigh),
      dayLow: n(pr.regularMarketDayLow) ?? n(chartMeta.regularMarketDayLow),
      change: n(pr.regularMarketChange),
      changePct: n(pr.regularMarketChangePercent),
      bid: null,
      ask: null,
      fiftyTwoWeekHigh: n(sd.fiftyTwoWeekHigh) ?? n(chartMeta.fiftyTwoWeekHigh),
      fiftyTwoWeekLow: n(sd.fiftyTwoWeekLow) ?? n(chartMeta.fiftyTwoWeekLow),
      fiftyDayAvg: n(sd.fiftyDayAverage),
      twoHundredDayAvg: n(sd.twoHundredDayAverage),
      volume: n(pr.regularMarketVolume) ?? n(chartMeta.regularMarketVolume),
      avgVolume: n(sd.averageVolume) ?? n(sd.averageVolume10days),
      avgVolume3Month: n(sd.averageVolume3Month),
      marketCap: n(pr.marketCap) ?? n(sd.marketCap),
      sharesOutstanding: n(ks.sharesOutstanding),
      floatShares: n(ks.floatShares),
      circulatingSupply: n(sd.circulatingSupply),
      trailingPE: n(sd.trailingPE),
      forwardPE: n(sd.forwardPE),
      priceToBook: n(ks.priceToBook),
      priceToSales: n(ks.priceToSalesTrailing12Months),
      ev: n(ks.enterpriseValue),
      evToRevenue: n(ks.enterpriseToRevenue),
      evToEbitda: n(ks.enterpriseToEbitda),
      eps: n(ks.trailingEps),
      epsForward: n(ks.forwardEps),
      bookValue: n(ks.bookValue),
      beta: n(ks.beta) ?? n(sd.beta3Year),
      grossMargin: n(fd.grossMargins),
      operatingMargin: n(fd.operatingMargins),
      netMargin: n(fd.profitMargins),
      roe: n(fd.returnOnEquity),
      roa: n(fd.returnOnAssets),
      revenueGrowth: n(fd.revenueGrowth),
      earningsGrowth: n(fd.earningsGrowth),
      totalRevenue: n(fd.totalRevenue),
      grossProfits: n(fd.grossProfits),
      ebitda: n(fd.ebitda),
      netIncome: n(fd.netIncomeToCommon),
      freeCashflow: n(fd.freeCashflow),
      operatingCashflow: n(fd.operatingCashflow),
      totalDebt: n(fd.totalDebt),
      totalCash: n(fd.totalCash),
      debtToEquity: n(fd.debtToEquity),
      currentRatio: n(fd.currentRatio),
      quickRatio: n(fd.quickRatio),
      shortRatio: n(ks.shortRatio),
      shortPct: n(ks.shortPercentOfFloat),
      insiderPct: n(ks.heldPercentInsiders),
      institutionPct: n(ks.heldPercentInstitutions),
      dividendRate: n(sd.dividendRate),
      dividendYield: n(sd.dividendYield) ?? n(sd.trailingAnnualDividendYield),
      exDividendDate: exDiv ? new Date(exDiv * 1000).toLocaleDateString("fr-FR") : null,
      analystCount: n(fd.numberOfAnalystOpinions),
      targetPrice: n(fd.targetMeanPrice),
      targetHigh: n(fd.targetHighPrice),
      targetLow: n(fd.targetLowPrice),
      recommendation: s(fd.recommendationKey),
      sector: s(ap.sector),
      industry: s(ap.industry),
      description: typeof ap.longBusinessSummary === "string" ? (ap.longBusinessSummary as string).slice(0, 1000) : null,
      country: s(ap.country),
      employes: n(ap.fullTimeEmployees),
      site: s(ap.website),
    };
  }));

  return results;
}

/* ─────────────────── Crypto ─────────────────── */

const COIN_IDS: Record<string, string> = {
  // ── Top market cap ──────────────────────────────────────────────────────────
  BTC: "bitcoin", ETH: "ethereum", SOL: "solana", BNB: "binancecoin",
  XRP: "ripple", ADA: "cardano", DOGE: "dogecoin", AVAX: "avalanche-2",
  LINK: "chainlink", DOT: "polkadot", MATIC: "matic-network", LTC: "litecoin",
  ATOM: "cosmos", NEAR: "near", ICP: "internet-computer", FIL: "filecoin",
  APT: "aptos", ARB: "arbitrum", OP: "optimism", INJ: "injective-protocol",
  RNDR: "render-token", PEPE: "pepe", TON: "the-open-network", TRX: "tron",
  HBAR: "hedera-hashgraph", VET: "vechain", SAND: "the-sandbox", MANA: "decentraland",
  CRO: "crypto-com-chain", ALGO: "algorand", FLOW: "flow", ZIL: "zilliqa",
  CHZ: "chiliz", ENJ: "enjincoin", BAT: "basic-attention-token", ZRX: "0x",
  UNI: "uniswap", AAVE: "aave", CRV: "curve-dao-token", SNX: "havven",
  COMP: "compound-governance-token", MKR: "maker", YFI: "yearn-finance",
  SUSHI: "sushi", GRT: "the-graph", BCH: "bitcoin-cash", ETC: "ethereum-classic",
  XLM: "stellar", XTZ: "tezos", EOS: "eos", DASH: "dash", ZEC: "zcash",
  XMR: "monero",
  // ── Hyperliquid ecosystem ────────────────────────────────────────────────────
  HYPE: "hyperliquid",
  // ── Solana meme / ecosystem ──────────────────────────────────────────────────
  WIF: "dogwifcoin", BONK: "bonk", POPCAT: "popcat", JUP: "jupiter-exchange-solana",
  FLOKI: "floki", FARTCOIN: "fartcoin", BRETT: "brett",
  // ── Ethereum L2 / ZK ────────────────────────────────────────────────────────
  POL: "matic-network", ZK: "zksync", STRK: "starknet", MANTA: "manta-network",
  ALT: "altlayer", EIGEN: "eigenlayer",
  // ── DeFi ────────────────────────────────────────────────────────────────────
  GMX: "gmx", DYDX: "dydx-chain", PENDLE: "pendle", ENA: "ethena",
  ONDO: "ondo-finance", MORPHO: "morpho", GNS: "gains-network",
  PERP: "perpetual-protocol", FXS: "frax-share", CVX: "convex-finance",
  BAL: "balancer", "1INCH": "1inch",
  // ── AI / Data ────────────────────────────────────────────────────────────────
  VIRTUAL: "virtual-protocol", AGIX: "singularitynet", OCEAN: "ocean-protocol",
  PYTH: "pyth-network", W: "wormhole", TIA: "celestia", SEI: "sei-network",
  ROSE: "oasis-network", KAVA: "kava",
  // ── Meme / Politique ────────────────────────────────────────────────────────
  TRUMP: "official-trump", PNUT: "peanut-the-squirrel",
  WLD: "worldcoin-wld", APE: "apecoin", BLUR: "blur", IMX: "immutable-x",
  // ── Autres ──────────────────────────────────────────────────────────────────
  KAS: "kaspa", FTM: "fantom", S: "sonic-3", NOT: "notcoin",
  DOGS: "dogs-1", HMSTR: "hamster-kombat", CATI: "catizen",
  RPL: "rocket-pool", LDO: "lido-dao", RETH: "rocket-pool-eth",
  STETH: "staked-ether", CBETH: "coinbase-wrapped-staked-eth",
  DCR: "decred", FLUX: "zelcash", RVN: "ravencoin", CKB: "nervos-network",
  BAND: "band-protocol", API3: "api3", NMR: "numeraire", MINA: "mina-protocol",
  CTSI: "cartesi", SCRT: "secret", KEEP: "keep-network", T: "threshold-network-token",
  DEGEN: "degen-base", NEIRO: "first-neiro-on-ethereum", MOG: "mog-coin",
  AI16Z: "ai16z", TURBO: "turbo",
};

async function fetchCryptos(syms: string[]): Promise<Record<string, CryptoDatum>> {
  const ids = syms.map((s) => COIN_IDS[s.toUpperCase()] ?? s.toLowerCase()).join(",");
  try {
    const r = await fetch(
      `https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd&include_market_cap=true&include_24hr_vol=true&include_24hr_change=true`,
      { headers: { "User-Agent": UA } },
    );
    if (!r.ok) return {};
    const d = await r.json() as Record<string, { usd?: number; usd_market_cap?: number; usd_24h_vol?: number; usd_24h_change?: number }>;
    const out: Record<string, CryptoDatum> = {};
    for (const sym of syms) {
      const id = COIN_IDS[sym.toUpperCase()] ?? sym.toLowerCase();
      const c = d[id];
      if (c) {
        out[sym] = {
          prix: c.usd ?? null,
          variation24h: c.usd_24h_change ?? null,
          marketCap: c.usd_market_cap ?? null,
          volume24h: c.usd_24h_vol ?? null,
        };
      }
    }
    return out;
  } catch {
    return {};
  }
}

/* ─────────────────── SP500 history ─────────────────── */

async function fetchSp500(cred: YahooCred | null): Promise<{ mois: string; valeur: number }[]> {
  return fetchStockHistory("^GSPC", cred);
}

/* ─────────────────────────── Serve ─────────────────────────── */

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { /* empty body */ }

  const action = typeof body?.action === "string" ? body.action : "";

  // Acquire Yahoo crumb once per request (fast, ~150ms)
  const cred = await getYahooCred();

  if (action === "stocks") {
    const tickers = Array.isArray(body?.tickers) ? (body.tickers as string[]) : [];
    if (!tickers.length) return json({ error: "tickers required" }, 400);
    return json(await fetchStocks(tickers, cred));
  }

  if (action === "crypto" || action === "cryptos") {
    // accept both "crypto" (marketApi.ts) and "cryptos" (legacy)
    const syms = Array.isArray(body?.tickers)
      ? (body.tickers as string[])
      : Array.isArray(body?.symbols)
        ? (body.symbols as string[])
        : [];
    if (!syms.length) return json({ error: "tickers required" }, 400);
    return json(await fetchCryptos(syms));
  }

  if (action === "search") {
    const query = typeof body?.query === "string" ? body.query.trim() : "";
    if (!query) return json({ error: "query required" }, 400);
    return json(await searchTickers(query, cred));
  }

  if (action === "sp500") {
    return json(await fetchSp500(cred));
  }

  if (action === "history") {
    const ticker = typeof body?.ticker === "string" ? body.ticker.trim() : "";
    if (!ticker) return json({ error: "ticker required" }, 400);
    return json(await fetchStockHistory(ticker, cred));
  }

  return json({ error: "unknown action" }, 400);
});
