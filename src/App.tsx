import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  Coins,
  Download,
  Eye,
  EyeOff,
  Landmark,
  LineChart as LineChartIcon,
  ListChecks,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PieChart as PieChartIcon,
  PiggyBank,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Sun,
  TrendingDown,
  TrendingUp,
  Upload,
  Wallet,
} from "lucide-react";
import type { AssetType, CryptoDatum, Entry, NewEntry, StockDatum } from "@/types";
import { COLORS, CRYPTOS, STOCKS, TYPES } from "@/lib/constants";
import { fmt, fmtPct } from "@/lib/finance";
import { getTheme, type ThemeName } from "@/lib/theme";
import { getPalette, type PaletteName } from "@/lib/palette";
import { fetchCryptoData, fetchRate, fetchSp500, fetchStockData } from "@/lib/marketApi";
import { useEntries } from "@/hooks/useEntries";
import {
  useAllocation,
  useComparatif,
  useCrowdfunding,
  useEntriesEUR,
  useMonthly,
  usePatrimoine,
  usePatrimoineRealtime,
  useRevenuMensuelMoyen,
  useTotalRealtime,
  useTotals,
} from "@/hooks/computations";
import { GlossyStyles } from "@/components/GlossyStyles";
import { FluidBackground } from "@/components/FluidBackground";
import { PaletteSelector } from "@/components/PaletteSelector";
import { TiltCard } from "@/components/TiltCard";
import { DetailModal } from "@/components/DetailModal";
import { OverviewTab } from "@/components/OverviewTab";
import { AssetTable } from "@/components/AssetTable";
import { CrowdfundingTab } from "@/components/CrowdfundingTab";
import { MonthlyTab } from "@/components/MonthlyTab";
import { DetailTab } from "@/components/DetailTab";

// ─── Form shapes ──────────────────────────────────────────────────────────────

interface AssetFormState {
  nom: string;
  quantite: string;
  prixAchat: string;
  date: string;
}

interface CrowdfundingFormState {
  projet: string;
  date: string;
  montant: string;
  gains: string;
  statut: string;
}

interface DetailFormState {
  nom: string;
  type: AssetType;
  projet: string;
  date: string;
  montant: string;
  gains: string;
  valeur: string;
  statut: string;
}

type TabId =
  | "overview"
  | "crowdfunding"
  | "actions"
  | "crypto"
  | "monthly"
  | "detail";

// ─── Constants ────────────────────────────────────────────────────────────────

const EMPTY_ASSET_FORM: AssetFormState = {
  nom: "",
  quantite: "",
  prixAchat: "",
  date: "",
};

const EMPTY_CROWDFORM: CrowdfundingFormState = {
  projet: "La première brique",
  date: "",
  montant: "",
  gains: "",
  statut: "En cours",
};

const EMPTY_DETAIL_FORM: DetailFormState = {
  nom: "",
  type: "Crowdfunding",
  projet: "La première brique",
  date: "",
  montant: "",
  gains: "",
  valeur: "",
  statut: "En cours",
};

const TAB_DEFS: { id: TabId; label: string; icon: typeof PieChartIcon; sublabel?: string }[] = [
  { id: "overview",     label: "Vue d'ensemble", icon: PieChartIcon,   sublabel: "Global"       },
  { id: "actions",      label: "Actions",        icon: LineChartIcon,  sublabel: "Bourse"       },
  { id: "crowdfunding", label: "Crowdfunding",   icon: Landmark,       sublabel: "Immo"         },
  { id: "crypto",       label: "Crypto",         icon: Coins,          sublabel: "& Autres"     },
  { id: "monthly",      label: "Mensuel",        icon: CalendarDays,   sublabel: "Historique"   },
  { id: "detail",       label: "Transactions",   icon: ListChecks,     sublabel: "Toutes lignes"},
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function readPalette(): PaletteName {
  try {
    return (localStorage.getItem("portfolio_palette") as PaletteName) || "ocean";
  } catch {
    return "ocean";
  }
}

function readSidebarOpen(): boolean {
  try {
    return localStorage.getItem("portfolio_sidebar") !== "closed";
  } catch {
    return true;
  }
}

/** Replace every numeric-looking amount string with •••• */
function maskAmount(s: string): string {
  return s.replace(/[\d\s,.]+\s*[€$%]/g, "•••• ");
}

/** Wrap fmt() output for privacy mode */
function fmtPrivate(value: string, privacy: boolean): string {
  if (!privacy) return value;
  return maskAmount(value);
}

// ─── App ──────────────────────────────────────────────────────────────────────

export default function App() {
  // ── Theming ──
  const [theme, setTheme]       = useState<ThemeName>("dark");
  const [paletteName, setPaletteName] = useState<PaletteName>(readPalette);

  const T       = useMemo(() => getTheme(theme),       [theme]);
  const palette = useMemo(() => getPalette(paletteName), [paletteName]);

  useEffect(() => {
    try { localStorage.setItem("portfolio_palette", paletteName); } catch { /* ignore */ }
    document.documentElement.style.setProperty("--glossy-accent", palette.accentRgb);
  }, [paletteName, palette.accentRgb]);

  const toggleTheme = useCallback(
    () => setTheme((t) => (t === "dark" ? "light" : "dark")),
    [],
  );

  // ── Sidebar ──
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(readSidebarOpen);
  const toggleSidebar = useCallback(() => {
    setSidebarOpen((v) => {
      const next = !v;
      try { localStorage.setItem("portfolio_sidebar", next ? "open" : "closed"); } catch { /* ignore */ }
      return next;
    });
  }, []);

  // ── Privacy mode ──
  const [privacy, setPrivacy] = useState(false);
  const togglePrivacy = useCallback(() => setPrivacy((v) => !v), []);

  // ── Search ──
  const [search, setSearch] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  // ── Data ──
  const { entries, loaded, add, update, remove } = useEntries();

  // ── UI state ──
  const [tab, setTab]               = useState<TabId>("overview");
  const [detailAsset, setDetailAsset] = useState<Entry | null>(null);

  const [actionForm, setActionForm] = useState<AssetFormState>(EMPTY_ASSET_FORM);
  const [cryptoForm, setCryptoForm] = useState<AssetFormState>(EMPTY_ASSET_FORM);
  const [crowdForm,  setCrowdForm]  = useState<CrowdfundingFormState>(EMPTY_CROWDFORM);
  const [detailForm, setDetailForm] = useState<DetailFormState>(EMPTY_DETAIL_FORM);

  const [selectedMonth,   setSelectedMonth]   = useState<string | null>(null);
  const [patrimoineTypes, setPatrimoineTypes] = useState<AssetType[]>([...TYPES]);
  const [chartTypes,      setChartTypes]      = useState<AssetType[]>([...TYPES]);

  const toggleType = useCallback(
    (list: AssetType[], setList: (v: AssetType[]) => void, t: AssetType) => {
      setList(list.includes(t) ? list.filter((x) => x !== t) : [...list, t]);
    },
    [],
  );

  // ── Market data ──
  const [usdRate,       setUsdRate]       = useState(0.92);
  const [rateUpdated,   setRateUpdated]   = useState<Date | null>(null);
  const [rateLoading,   setRateLoading]   = useState(false);

  const [stockData,     setStockData]     = useState<Record<string, StockDatum>>({});
  const [stocksUpdated, setStocksUpdated] = useState<Date | null>(null);
  const [stocksLoading, setStocksLoading] = useState(false);

  const [cryptoData,    setCryptoData]    = useState<Record<string, CryptoDatum>>({});
  const [cryptoUpdated, setCryptoUpdated] = useState<Date | null>(null);
  const [cryptoLoading, setCryptoLoading] = useState(false);

  const [sp500,         setSp500]         = useState<{ mois: string; valeur: number }[]>([]);
  const [sp500Loading,  setSp500Loading]  = useState(false);

  const [marketError,   setMarketError]   = useState<string | null>(null);

  const refreshRate = useCallback(async () => {
    setRateLoading(true);
    setMarketError(null);
    try {
      const r = await fetchRate();
      setUsdRate(r);
      setRateUpdated(new Date());
    } catch (e) {
      setMarketError(e instanceof Error ? e.message : "taux indisponible");
    }
    setRateLoading(false);
  }, []);

  const refreshStocks = useCallback(async () => {
    const tickers = [
      ...new Set(
        entries
          .filter((e) => e.type === "Action" && e.statut !== "Vendu")
          .map((e) => e.nom),
      ),
    ];
    if (!tickers.length) return;
    setStocksLoading(true);
    setMarketError(null);
    try {
      const d = await fetchStockData(tickers);
      setStockData(d);
      setStocksUpdated(new Date());
      const found = Object.keys(d).length;
      if (found === 0)
        setMarketError("Aucun cours récupéré — réessaie dans un instant.");
      else if (found < tickers.length)
        setMarketError(`${found}/${tickers.length} cours récupérés.`);
    } catch (e) {
      setMarketError(e instanceof Error ? e.message : "données actions indisponibles");
    }
    setStocksLoading(false);
  }, [entries]);

  const refreshCryptos = useCallback(async () => {
    const tickers = [
      ...new Set(
        entries
          .filter((e) => e.type === "Crypto" && e.statut !== "Vendu")
          .map((e) => e.nom),
      ),
    ];
    if (!tickers.length) return;
    setCryptoLoading(true);
    setMarketError(null);
    try {
      const d = await fetchCryptoData(tickers);
      setCryptoData(d);
      setCryptoUpdated(new Date());
      if (Object.keys(d).length === 0)
        setMarketError("Aucun cours récupéré — réessaie dans un instant.");
    } catch (e) {
      setMarketError(e instanceof Error ? e.message : "données crypto indisponibles");
    }
    setCryptoLoading(false);
  }, [entries]);

  const refreshSp500 = useCallback(async () => {
    setSp500Loading(true);
    setMarketError(null);
    try {
      setSp500(await fetchSp500());
    } catch (e) {
      setMarketError(e instanceof Error ? e.message : "S&P 500 indisponible");
    }
    setSp500Loading(false);
  }, []);

  const refreshAll = useCallback(() => {
    void refreshRate();
    void refreshStocks();
    void refreshCryptos();
  }, [refreshRate, refreshStocks, refreshCryptos]);

  const allRefreshing = rateLoading || stocksLoading || cryptoLoading;

  useEffect(() => {
    void refreshRate();
    void refreshSp500();
  }, [refreshRate, refreshSp500]);

  useEffect(() => {
    if (!loaded) return;
    void refreshStocks();
    void refreshCryptos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, entries.length]);

  const market = useMemo(
    () => ({ stock: stockData, crypto: cryptoData }),
    [stockData, cryptoData],
  );

  // ── Argent liquide = produit des ventes Actions/Crypto converties en EUR ──
  const argentLiquideBrut = useMemo(() => {
    return entries
      .filter((e) => (e.type === "Action" || e.type === "Crypto") && e.statut === "Vendu")
      .reduce((sum, e) => sum + (e.valeur || 0) * usdRate, 0);
  }, [entries, usdRate]);

  // Montant du liquide déjà réinvesti (persisté en localStorage)
  const [liquideUtilise, setLiquideUtilise] = useState<number>(() => {
    return parseFloat(localStorage.getItem("portfolio_liquide_utilise") ?? "0") || 0;
  });

  const argentLiquide = Math.max(0, argentLiquideBrut - liquideUtilise);

  // ── Computed ──
  const entriesEUR         = useEntriesEUR(entries, usdRate);
  const totals             = useTotals(entries, usdRate, market);
  const allocation         = useAllocation(entriesEUR);
  const monthly            = useMonthly(entriesEUR);
  const revenuMensuelMoyen = useRevenuMensuelMoyen(monthly);
  const patrimoine         = usePatrimoine(monthly);
  const comparatif         = useComparatif(patrimoine, sp500);
  const crowdfunding       = useCrowdfunding(entries);
  const realtime           = useTotalRealtime(entries, usdRate, market, patrimoineTypes);
  const patrimoineRealtime = usePatrimoineRealtime(entries, usdRate, market, chartTypes);

  // ── Export / Import ──
  const exportData = useCallback(() => {
    const data = localStorage.getItem("portfolio_entries") ?? "[]";
    const blob = new Blob([data], { type: "application/json" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href     = url;
    a.download = `portfolio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  const importRef = useRef<HTMLInputElement>(null);
  const importData = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const json = e.target?.result as string;
        JSON.parse(json); // validate
        localStorage.setItem("portfolio_entries", json);
        window.location.reload();
      } catch {
        alert("Fichier JSON invalide.");
      }
    };
    reader.readAsText(file);
  }, []);

  // ── Actions ──
  const addCrowdEntry = useCallback(async () => {
    const montant = parseFloat(crowdForm.montant);
    const nom = crowdForm.projet.trim();
    if (!nom || isNaN(montant)) return;
    await add({
      nom,
      type: "Crowdfunding",
      projet: crowdForm.projet.trim(),
      date: crowdForm.date || null,
      montant,
      gains: parseFloat(crowdForm.gains) || 0,
      valeur: 0,
      statut: crowdForm.statut as NewEntry["statut"],
    });
    setCrowdForm((f) => ({ ...EMPTY_CROWDFORM, projet: f.projet }));
  }, [add, crowdForm]);

  const addDetailEntry = useCallback(async () => {
    const montant = parseFloat(detailForm.montant);
    const nom = detailForm.nom.trim();
    if (!nom || isNaN(montant)) return;
    await add({
      nom,
      type: detailForm.type,
      projet: detailForm.projet.trim(),
      date: detailForm.date || null,
      montant,
      gains: parseFloat(detailForm.gains) || 0,
      valeur: parseFloat(detailForm.valeur) || 0,
      statut: detailForm.statut as NewEntry["statut"],
    });
    setDetailForm((f) => ({
      ...EMPTY_DETAIL_FORM,
      type: f.type,
      projet: f.projet,
    }));
  }, [add, detailForm]);

  const buyLot = useCallback(
    async (kind: AssetType, f: AssetFormState, setF: (f: AssetFormState) => void, useLiquide = false) => {
      const isAction = kind === "Action";
      const quantite = isAction ? parseInt(f.quantite, 10) : parseFloat(f.quantite);
      const prixAchat = parseFloat(f.prixAchat);
      const nom = f.nom.trim();
      if (!nom || !quantite || isNaN(prixAchat)) return;
      const existing = entries.find(
        (e) =>
          e.type === kind &&
          e.statut !== "Vendu" &&
          e.nom.toLowerCase() === nom.toLowerCase(),
      );
      if (existing && existing.quantite != null && existing.prix_achat != null) {
        const q = existing.quantite + quantite;
        const m = existing.montant + quantite * prixAchat;
        await update(existing.id, {
          quantite: q,
          montant: m,
          prix_achat: m / q,
          date: f.date || existing.date || null,
        });
      } else {
        await add({
          nom,
          type: kind,
          projet: "",
          date: f.date || null,
          quantite,
          prix_achat: prixAchat,
          montant: quantite * prixAchat,
          gains: 0,
          valeur: 0,
          statut: "En portefeuille",
        });
      }
      // Si achat financé par l'argent liquide, déduire le montant du solde
      if (useLiquide) {
        const montantEur = quantite * prixAchat * usdRate;
        setLiquideUtilise((prev) => {
          const next = prev + montantEur;
          localStorage.setItem("portfolio_liquide_utilise", String(next));
          return next;
        });
      }
      setF(EMPTY_ASSET_FORM);
    },
    [add, entries, update, usdRate],
  );

  const sellLot = useCallback(
    async (id: string, prixVente: number) => {
      const e = entries.find((x) => x.id === id);
      if (!e) return;
      await update(id, {
        statut: "Vendu",
        valeur: (e.quantite ?? 1) * prixVente,
        prix_vente: prixVente,
      });
    },
    [entries, update],
  );

  // ─�� Derived style values ──
  const card = `rounded-[24px] ${T.glass} p-4 w-full overflow-hidden`;

  const heroPctText = useMemo(
    () => (realtime.rendement >= 0 ? T.pos : T.neg),
    [realtime.rendement, T.pos, T.neg],
  );

  const detailData = useMemo(
    () =>
      detailAsset
        ? detailAsset.type === "Action"
          ? stockData[detailAsset.nom]
          : cryptoData[detailAsset.nom]
        : undefined,
    [detailAsset, stockData, cryptoData],
  );

  // ── Search — filter entries by name ──
  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter((e) => e.nom.toLowerCase().includes(q) || e.projet?.toLowerCase().includes(q));
  }, [entries, search]);

  // ── Loading state ──
  if (!loaded) {
    return (
      <>
        <FluidBackground palette={palette} themeName={theme} />
        <main className={`min-h-screen p-6 text-sm ${T.textMuted}`} aria-label="Chargement">
          Chargement…
        </main>
      </>
    );
  }

  // ── Sidebar classes ──
  const sidebarW = sidebarOpen ? "w-56" : "w-[60px]";
  const isDark   = theme === "dark";
  const sidebarBg = isDark
    ? "bg-[rgba(10,13,24,0.82)] border-white/[0.10]"
    : "bg-[rgba(255,255,255,0.82)] border-black/[0.08]";

  return (
    <div className={`flex min-h-screen w-screen font-sans overflow-x-hidden ${T.text}`}>
      <FluidBackground palette={palette} themeName={theme} />
      <GlossyStyles />

      {/* ─── Sidebar — hidden on mobile (overlay), visible on sm+ ─── */}
      <aside
        className={`
          sidebar-collapse fixed left-0 top-0 z-40 flex h-screen flex-col
          border-r backdrop-blur-2xl
          transition-transform duration-300
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full sm:translate-x-0"}
          ${sidebarW} ${sidebarBg}
        `}
        aria-label="Navigation principale"
      >
        {/* Logo + toggle */}
        <div className={`flex items-center h-14 px-3 border-b ${isDark ? "border-white/[0.08]" : "border-black/[0.06]"} shrink-0`}>
          <button
            onClick={toggleSidebar}
            aria-label={sidebarOpen ? "Réduire le menu" : "Ouvrir le menu"}
            className={`glossy-ghost flex items-center justify-center w-8 h-8 rounded-xl shrink-0 ${T.textMuted}`}
          >
            {sidebarOpen
              ? <PanelLeftClose size={16} aria-hidden="true" />
              : <PanelLeftOpen  size={16} aria-hidden="true" />
            }
          </button>
          {sidebarOpen && (
            <span className={`ml-2.5 text-sm font-semibold ${T.text} whitespace-nowrap overflow-hidden`}>
              Portfolio.app
            </span>
          )}
        </div>

        {/* Nav items */}
        <nav className="flex-1 overflow-y-auto overflow-x-hidden py-2 px-2" role="tablist" aria-label="Sections">
          {TAB_DEFS.map(({ id, label, icon: Icon, sublabel }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                role="tab"
                aria-selected={active}
                aria-controls={`tabpanel-${id}`}
                onClick={() => setTab(id)}
                title={sidebarOpen ? undefined : `${label} · ${sublabel}`}
                className={`
                  glossy-tab w-full flex items-center gap-3 rounded-xl px-2.5 py-2.5 mb-0.5 text-left
                  transition-colors focus:outline-none focus:ring-2 focus:ring-white/20
                  ${active
                    ? (isDark
                        ? "bg-white/[0.12] text-white"
                        : "bg-black/[0.07] text-neutral-900")
                    : (isDark
                        ? "text-neutral-400 hover:text-white hover:bg-white/[0.06]"
                        : "text-neutral-500 hover:text-neutral-900 hover:bg-black/[0.04]")
                  }
                `}
              >
                <Icon size={16} aria-hidden="true" className="shrink-0" />
                {sidebarOpen && (
                  <span className="flex-1 min-w-0 overflow-hidden">
                    <span className="block text-sm font-medium leading-tight truncate">{label}</span>
                    <span className={`block text-[10px] leading-tight mt-0.5 ${isDark ? "text-neutral-600" : "text-neutral-400"}`}>{sublabel}</span>
                  </span>
                )}
                {sidebarOpen && active && (
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ background: `rgb(var(--glossy-accent))` }}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom actions */}
        <div className={`border-t px-2 py-3 space-y-1 shrink-0 ${isDark ? "border-white/[0.08]" : "border-black/[0.06]"}`}>
          <button
            onClick={exportData}
            title="Exporter les données (JSON)"
            className={`glossy-ghost w-full flex items-center gap-3 rounded-xl px-2.5 py-2 text-left ${T.textMuted} hover:${T.text} focus:outline-none focus:ring-2 focus:ring-white/20`}
          >
            <Download size={15} aria-hidden="true" className="shrink-0" />
            {sidebarOpen && <span className="text-xs">Exporter JSON</span>}
          </button>

          <button
            onClick={() => importRef.current?.click()}
            title="Importer des données (JSON)"
            className={`glossy-ghost w-full flex items-center gap-3 rounded-xl px-2.5 py-2 text-left ${T.textMuted} hover:${T.text} focus:outline-none focus:ring-2 focus:ring-white/20`}
          >
            <Upload size={15} aria-hidden="true" className="shrink-0" />
            {sidebarOpen && <span className="text-xs">Importer JSON</span>}
          </button>
          <input
            ref={importRef}
            type="file"
            accept=".json"
            className="sr-only"
            aria-label="Importer un fichier JSON"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) importData(f);
              e.target.value = "";
            }}
          />
        </div>
      </aside>

      {/* ─── Sidebar overlay backdrop (mobile only) ──────────── */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 sm:hidden"
          aria-hidden="true"
          onClick={toggleSidebar}
        />
      )}

      {/* ─── Main content ─────────────────────────────────────── */}
      <div
        className={`w-full sm:flex-1 min-h-screen transition-all duration-300 sm:${sidebarOpen ? "pl-56" : "pl-[60px]"} pb-20 sm:pb-0 overflow-x-hidden`}
        style={{ paddingBottom: "calc(4rem + env(safe-area-inset-bottom, 0px))" }}
      >
        <main className="w-full max-w-5xl mx-auto px-3 sm:px-5 py-4 sm:py-5 space-y-3 sm:space-y-4 overflow-x-hidden">

          {/* ── Top bar ── */}
          <header>
            <div className={`${card} glossy-enter flex items-center gap-2 sm:gap-3`} role="banner">

              {/* macOS dots — hidden on mobile */}
              <div className="hidden sm:flex gap-1.5 shrink-0" aria-hidden="true">
                <span className="glossy-dot w-3 h-3 rounded-full bg-red-500"    />
                <span className="glossy-dot w-3 h-3 rounded-full bg-yellow-500" />
                <span className="glossy-dot w-3 h-3 rounded-full bg-green-500"  />
              </div>

              {/* Search bar */}
              <div className={`flex-1 flex items-center gap-2 rounded-xl px-3 py-1.5 ${T.input} max-w-sm`}>
                <Search size={12} aria-hidden="true" className={T.textFaint} />
                <input
                  ref={searchRef}
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Rechercher un actif…"
                  aria-label="Rechercher un actif"
                  className="bg-transparent flex-1 text-xs outline-none placeholder:text-neutral-500 min-w-0"
                />
                {search && (
                  <button
                    onClick={() => setSearch("")}
                    aria-label="Effacer la recherche"
                    className={`text-xs ${T.textFaint} hover:${T.textMuted}`}
                  >
                    ×
                  </button>
                )}
              </div>

              {/* Right controls */}
              <div className="flex items-center gap-2 ml-auto shrink-0">
                {/* Privacy toggle */}
                <button
                  onClick={togglePrivacy}
                  aria-label={privacy ? "Afficher les montants" : "Masquer les montants"}
                  title={privacy ? "Afficher les montants" : "Mode discret"}
                  className={`glossy-ghost w-8 h-8 rounded-full flex items-center justify-center ${
                    privacy
                      ? (isDark ? "text-amber-400" : "text-amber-600")
                      : T.textMuted
                  }`}
                >
                  {privacy
                    ? <EyeOff size={14} aria-hidden="true" />
                    : <Eye    size={14} aria-hidden="true" />
                  }
                </button>

                <PaletteSelector value={paletteName} onChange={setPaletteName} T={T} />

                <button
                  onClick={toggleTheme}
                  className={`glossy-btn w-8 h-8 rounded-full flex items-center justify-center ${
                    theme === "dark"
                      ? "bg-gradient-to-b from-white/20 to-white/5"
                      : "bg-gradient-to-b from-white to-black/5"
                  }`}
                  aria-label={theme === "dark" ? "Passer en mode clair" : "Passer en mode sombre"}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      display: "inline-flex",
                      transition: "transform 0.4s cubic-bezier(0.34,1.56,0.64,1)",
                      transform: theme === "dark" ? "rotate(0deg)" : "rotate(180deg)",
                    }}
                  >
                    {theme === "dark" ? <Moon size={14} /> : <Sun size={14} />}
                  </span>
                </button>
              </div>
            </div>
          </header>

          {/* ── Search results banner ── */}
          {search && (
            <div className={`glossy-enter flex items-center gap-2 text-xs px-4 py-2 rounded-xl ${isDark ? "bg-white/[0.05] text-neutral-400" : "bg-black/[0.04] text-neutral-500"}`}>
              <Search size={12} aria-hidden="true" />
              <span>{filteredEntries.length} actif{filteredEntries.length !== 1 ? "s" : ""} correspondant à&nbsp;<strong className={T.text}>&laquo;{search}&raquo;</strong></span>
            </div>
          )}

          {/* ── Hero — patrimoine temps réel ─��� */}
          <TiltCard
            className={`${T.glassStrong} glossy-enter rounded-[28px] p-4 sm:p-5 overflow-hidden`}
            style={{ animationDelay: "0.05s" }}
            max={5}
          >
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-start sm:justify-between gap-3 sm:gap-4">
              <div>
                <div className={`flex items-center gap-2 text-xs mb-1 ${T.textMuted}`}>
                  <span
                    className="glossy-live-dot inline-block w-2 h-2 rounded-full bg-emerald-400"
                    aria-hidden="true"
                  />
                  <span>Patrimoine en temps réel</span>
                </div>
                <output
                  aria-label="Valeur totale du patrimoine"
                  className="text-2xl sm:text-4xl font-semibold tracking-tight tabular-nums block"
                >
                  {privacy ? <span className={T.textFaint}>•••• €</span> : fmt(realtime.valeur)}
                </output>
                <div className={`text-sm mt-1 flex items-center gap-1 ${heroPctText}`} aria-live="polite">
                  {realtime.rendement >= 0
                    ? <TrendingUp   size={14} aria-hidden="true" />
                    : <TrendingDown size={14} aria-hidden="true" />}
                  {privacy
                    ? "•••• · •••• latent"
                    : `${fmtPct(realtime.rendement)} · ${realtime.gains >= 0 ? "+" : ""}${fmt(realtime.gains)} latent`
                  }
                </div>
              </div>

              {/* Argent liquide */}
              {argentLiquide > 0 && (
                <div className={`rounded-2xl px-4 py-3 flex flex-col gap-0.5 ${isDark ? "bg-white/[0.05] border border-white/[0.08]" : "bg-black/[0.03] border border-black/[0.06]"}`}>
                  <div className={`flex items-center gap-1.5 text-xs ${T.textFaint}`}>
                    <Wallet size={12} aria-hidden="true" />
                    <span>Argent liquide</span>
                  </div>
                  <output
                    aria-label="Argent liquide disponible"
                    className={`text-lg font-semibold tabular-nums ${T.pos}`}
                  >
                    {privacy ? <span className={T.textFaint}>•••• €</span> : fmt(argentLiquide)}
                  </output>
                  <div className={`text-xs ${T.textFaint}`}>produit des ventes</div>
                </div>
              )}

              <div className={`text-right text-xs space-y-1 ${T.textFaint}`}>
                <div className="flex items-center gap-2 justify-end">
                  <span>
                    1&nbsp;$&nbsp;={" "}
                    {usdRate.toLocaleString("fr-FR", {
                      minimumFractionDigits: 4,
                      maximumFractionDigits: 4,
                    })}&nbsp;€
                  </span>
                  <button
                    onClick={refreshAll}
                    disabled={allRefreshing}
                    aria-label="Rafraichir tous les prix"
                    title="Rafraichir prix actions, cryptos et taux"
                    className="glossy-ghost rounded-full p-0.5"
                  >
                    <RefreshCw
                      size={12}
                      className={allRefreshing ? "animate-spin" : ""}
                      aria-hidden="true"
                    />
                  </button>
                </div>
                {rateUpdated && (
                  <div>
                    maj{" "}
                    {rateUpdated.toLocaleTimeString("fr-FR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Type filters — scrollable on mobile, wrap on desktop */}
            <div className="flex sm:flex-wrap items-center gap-1 sm:gap-2 mt-3 sm:mt-4 overflow-x-auto sm:overflow-visible pb-0.5 sm:pb-0 -mx-1 px-1 scrollbar-none" role="group" aria-label="Filtrer les types d'actifs">
              <span className={`text-xs mr-0.5 ${T.textFaint}`}>Inclure :</span>
              {TYPES.map((t) => {
                const active = patrimoineTypes.includes(t);
                return (
                  <button
                    key={t}
                    onClick={() => toggleType(patrimoineTypes, setPatrimoineTypes, t)}
                    className={`glossy-chip flex items-center gap-1 sm:gap-1.5 rounded-full pl-1.5 sm:pl-2 pr-2 sm:pr-3 py-0.5 sm:py-1 text-[11px] sm:text-xs border focus:outline-none focus:ring-2 focus:ring-white/20 ${
                      active ? T.chipOn : T.chipOff
                    }`}
                    aria-pressed={active}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full transition-opacity"
                      style={{ background: COLORS[t], opacity: active ? 1 : 0.3 }}
                      aria-hidden="true"
                    />
                    {t}
                  </button>
                );
              })}
            </div>
          </TiltCard>

          {/* ── KPI metrics ── */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 overflow-hidden">
            {(
              [
                { delay: "0.08s", icon: <Wallet   size={13} aria-hidden="true" />, label: "Total investi",   value: fmt(totals.totalInvesti),  color: "" },
                { delay: "0.14s", icon: <Landmark size={13} aria-hidden="true" />, label: "Cap. bloqué",      value: fmt(totals.capitalBloque), color: "" },
                { delay: "0.20s", icon: <PiggyBank size={13} aria-hidden="true" />, label: "Gains totaux",    value: fmt(totals.totalGains),    color: totals.totalGains >= 0 ? T.pos : T.neg },
                { delay: "0.26s", icon: <Sparkles size={13} aria-hidden="true" />,  label: "Rev. mensuel",    value: fmt(revenuMensuelMoyen),   color: revenuMensuelMoyen >= 0 ? T.pos : T.neg },
              ] as const
            ).map(({ delay, icon, label, value, color }) => (
              <div
                key={label}
                className="min-w-0"
                style={{ animation: `glossyFadeUp 0.55s cubic-bezier(0.34,1.56,0.64,1) ${delay} both` }}
              >
                <TiltCard className={card}>
                  <div className={`flex items-center gap-1.5 text-xs mb-1 truncate ${T.textFaint}`}>
                    {icon} <span className="truncate">{label}</span>
                  </div>
                  <div className={`text-sm sm:text-lg font-semibold truncate ${color}`}>
                    {privacy ? <span className={T.textFaint}>••••</span> : value}
                  </div>
                </TiltCard>
              </div>
            ))}
          </div>

          {/* ── Market error banner ── */}
          {marketError && (
            <div
              role="alert"
              className={`glossy-enter flex items-center justify-between gap-3 rounded-2xl px-4 py-2.5 border ${
                isDark
                  ? "bg-amber-500/10 border-amber-500/25"
                  : "bg-amber-50 border-amber-200"
              }`}
            >
              <span className={`text-xs ${isDark ? "text-amber-300" : "text-amber-700"}`}>
                Données de marché : {marketError}
              </span>
              <button
                onClick={() => setMarketError(null)}
                aria-label="Fermer le message d'erreur"
                className={`glossy-ghost text-xs ${isDark ? "text-amber-400/70 hover:text-amber-300" : "text-amber-600/70 hover:text-amber-700"}`}
              >
                ok
              </button>
            </div>
          )}

          {/* ── Tab panels ── */}
          <div
            key={tab}
            id={`tabpanel-${tab}`}
            role="tabpanel"
            aria-label={TAB_DEFS.find((t) => t.id === tab)?.label}
            className="glossy-enter"
          >
            {tab === "overview" && (
              <OverviewTab
                T={T}
                patrimoine={patrimoineRealtime}
                chartTypes={chartTypes}
                onToggleChartType={(t) => toggleType(chartTypes, setChartTypes, t)}
                allocation={allocation}
                monthly={monthly}
                comparatif={comparatif}
                selectedMonth={selectedMonth}
                setSelectedMonth={setSelectedMonth}
                sp500Loading={sp500Loading}
                onRefreshSp500={() => void refreshSp500()}
              />
            )}

            {tab === "actions" && (
              <AssetTable
                kind="Action"
                T={T}
                themeName={theme}
                entries={search ? filteredEntries : entries}
                form={actionForm}
                setForm={setActionForm}
                data={stockData}
                dataLoading={stocksLoading}
                dataUpdated={stocksUpdated}
                refresh={() => void refreshStocks()}
                suggestions={STOCKS}
                unit="$"
                usdRate={usdRate}
                argentLiquide={argentLiquide}
                onBuy={buyLot}
                onSell={sellLot}
                onShowDetail={setDetailAsset}
              />
            )}

            {tab === "crypto" && (
              <AssetTable
                kind="Crypto"
                T={T}
                themeName={theme}
                entries={search ? filteredEntries : entries}
                form={cryptoForm}
                setForm={setCryptoForm}
                data={cryptoData}
                dataLoading={cryptoLoading}
                dataUpdated={cryptoUpdated}
                refresh={() => void refreshCryptos()}
                suggestions={CRYPTOS}
                unit="$"
                usdRate={usdRate}
                argentLiquide={argentLiquide}
                onBuy={buyLot}
                onSell={sellLot}
                onShowDetail={setDetailAsset}
              />
            )}

            {tab === "monthly" && <MonthlyTab T={T} monthly={monthly} />}

            {tab === "crowdfunding" && (
              <CrowdfundingTab
                T={T}
                form={crowdForm}
                setForm={setCrowdForm}
                crowdfunding={crowdfunding}
                onAdd={() => void addCrowdEntry()}
              />
            )}

            {tab === "detail" && (
              <DetailTab
                T={T}
                themeName={theme}
                form={detailForm}
                setForm={setDetailForm}
                entries={search ? filteredEntries : entries}
                onAdd={() => void addDetailEntry()}
                onRemove={(id) => void remove(id)}
                onUpdate={(id, patch) => void update(id, patch)}
              />
            )}
          </div>
        </main>
      </div>

      <DetailModal
        asset={detailAsset}
        onClose={() => setDetailAsset(null)}
        data={detailData}
        T={T}
      />

      {/* Hidden privacy overlay for unmasked fmtPrivate usage */}
      <span className="sr-only" aria-live="polite">
        {privacy ? "Mode discret activé" : ""}
      </span>
      {/* ─── Mobile bottom nav (sm and below) ─────────────────── */}
      <nav
        className={`
          fixed bottom-0 left-0 right-0 z-40 flex sm:hidden
          border-t backdrop-blur-2xl mobile-safe-bottom
          ${isDark ? "bg-[rgba(10,13,24,0.92)] border-white/[0.10]" : "bg-[rgba(255,255,255,0.92)] border-black/[0.08]"}
        `}
        aria-label="Navigation mobile"
      >
        {TAB_DEFS.map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              onClick={() => setTab(id)}
              aria-pressed={active}
              className={`flex-1 flex flex-col items-center justify-center gap-0.5 pt-2 pb-1.5 text-[10px] font-medium transition-colors active:scale-95 touch-compact ${
                active
                  ? (isDark ? "text-white" : "text-neutral-900")
                  : (isDark ? "text-neutral-500" : "text-neutral-400")
              }`}
            >
              <span className={`flex items-center justify-center w-8 h-6 rounded-xl transition-all ${
                active ? (isDark ? "bg-white/10" : "bg-black/07") : ""
              }`}>
                <Icon size={17} aria-hidden="true" />
              </span>
              <span className="leading-tight truncate max-w-[54px]">{label}</span>
            </button>
          );
        })}
      </nav>

    </div>
  );
}

// ─── Unused export (kept for compat) ──────────────────────────────────────────
export { fmtPrivate };
