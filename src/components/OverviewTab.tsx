import { useEffect, useMemo, useState, type ReactNode } from "react";
import { GripVertical, RefreshCw } from "lucide-react";
import { Reorder, useDragControls } from "framer-motion";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Theme } from "@/lib/theme";
import { COLORS, TYPES } from "@/lib/constants";
import { fmt, fmtEurCompact } from "@/lib/finance";
import type { MonthlyDatum, AllocationDatum } from "@/hooks/computations";
import type { AssetType } from "@/types";

interface OverviewTabProps {
  T: Theme;
  patrimoine: { mois: string; valeur: number }[];
  chartTypes: AssetType[];
  onToggleChartType: (t: AssetType) => void;
  allocation: AllocationDatum[];
  monthly: MonthlyDatum[];
  comparatif: { mois: string; Portefeuille: number; "S&P 500": number | null }[];
  selectedMonth: string | null;
  setSelectedMonth: (m: string | null) => void;
  sp500Loading: boolean;
  onRefreshSp500: () => void;
}

const tooltipStyle = (T: Theme) => ({
  background: T.tooltipBg,
  border: `1px solid ${T.tooltipBorder}`,
  borderRadius: 8,
  fontSize: 12,
  boxShadow: "none",
  outline: "none",
});

// Temporality options for patrimoine chart
const PERIODS = [
  { label: "3M",  months: 3  },
  { label: "6M",  months: 6  },
  { label: "1A",  months: 12 },
  { label: "2A",  months: 24 },
  { label: "Tout", months: 0 },
] as const;
type PeriodLabel = (typeof PERIODS)[number]["label"];

type CardId = "patrimoine" | "allocation" | "monthly" | "comparatif";
const DEFAULT_ORDER: CardId[] = ["patrimoine", "allocation", "monthly", "comparatif"];
const ORDER_KEY = "overview_card_order_v1";

function loadOrder(): CardId[] {
  try {
    const raw = localStorage.getItem(ORDER_KEY);
    if (!raw) return DEFAULT_ORDER;
    const parsed = JSON.parse(raw) as CardId[];
    const valid =
      Array.isArray(parsed) &&
      parsed.length === DEFAULT_ORDER.length &&
      DEFAULT_ORDER.every((id) => parsed.includes(id));
    return valid ? parsed : DEFAULT_ORDER;
  } catch {
    return DEFAULT_ORDER;
  }
}

function OverviewCard({
  id,
  cardClass,
  children,
  T,
}: {
  id: CardId;
  cardClass: string;
  children: (handle: ReactNode) => ReactNode;
  T: Theme;
}) {
  const controls = useDragControls();
  const handle = (
    <button
      onPointerDown={(e) => controls.start(e)}
      className={`glossy-ghost -ml-1 flex items-center rounded-lg p-1 ${T.textFaint} hover:${T.textMuted} focus:outline-none focus:ring-2 focus:ring-white/20`}
      style={{ cursor: "grab", touchAction: "none" }}
      aria-label="Glisser pour réorganiser cette carte"
      title="Glisser pour réorganiser"
    >
      <GripVertical size={16} aria-hidden="true" />
    </button>
  );
  return (
    <Reorder.Item
      value={id}
      dragListener={false}
      dragControls={controls}
      whileDrag={{
        scale: 1.02,
        zIndex: 40,
        boxShadow: "0 34px 64px -18px rgba(0,0,0,0.65)",
        cursor: "grabbing",
      }}
      transition={{ type: "spring", stiffness: 500, damping: 40 }}
      style={{ listStyle: "none", position: "relative" }}
    >
      <div className={cardClass}>{children(handle)}</div>
    </Reorder.Item>
  );
}

export function OverviewTab({
  T,
  patrimoine,
  chartTypes,
  onToggleChartType,
  allocation,
  monthly,
  comparatif,
  selectedMonth,
  setSelectedMonth,
  sp500Loading,
  onRefreshSp500,
}: OverviewTabProps) {
  const [order, setOrder] = useState<CardId[]>(DEFAULT_ORDER);
  const [period, setPeriod] = useState<PeriodLabel>("Tout");

  useEffect(() => {
    setOrder(loadOrder());
  }, []);

  function handleReorder(next: CardId[]) {
    setOrder(next);
    try { localStorage.setItem(ORDER_KEY, JSON.stringify(next)); } catch { /* */ }
  }

  // Filter patrimoine data by selected period
  const filteredPatrimoine = useMemo(() => {
    const months = PERIODS.find((p) => p.label === period)?.months ?? 0;
    if (!months || patrimoine.length <= months) return patrimoine;
    return patrimoine.slice(-months);
  }, [patrimoine, period]);

  const selectedMonthData = selectedMonth ? monthly.find((m) => m.mois === selectedMonth) : null;
  const cardClass = `rounded-[24px] ${T.glass} p-4`;

  const content: Record<CardId, (handle: ReactNode) => ReactNode> = {
    patrimoine: (handle) => (
      <>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            {handle}
            <div className={`text-sm font-medium ${T.textMuted}`}>Évolution du patrimoine</div>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            {/* Period selector */}
            <div className="flex items-center gap-1 rounded-full border border-white/10 px-1 py-0.5">
              {PERIODS.map((p) => (
                <button
                  key={p.label}
                  onClick={() => setPeriod(p.label)}
                  className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors focus:outline-none ${
                    period === p.label
                      ? "bg-white/15 text-neutral-100"
                      : `${T.textFaint} hover:${T.textMuted}`
                  }`}
                  aria-pressed={period === p.label}
                >
                  {p.label}
                </button>
              ))}
            </div>
            {/* Type filters */}
            <div className="flex items-center gap-1.5" role="group" aria-label="Filtrer les types d'actifs">
              {TYPES.map((t) => {
                const active = chartTypes.includes(t);
                return (
                  <button
                    key={t}
                    onClick={() => onToggleChartType(t)}
                    className={`glossy-chip flex items-center gap-1.5 rounded-full pl-2 pr-3 py-1 text-xs border focus:outline-none focus:ring-2 focus:ring-white/20 ${
                      active ? T.chipOn : T.chipOff
                    }`}
                    aria-pressed={active}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full transition-opacity"
                      style={{ background: COLORS[t], opacity: active ? 1 : 0.3 }}
                    />
                    {t}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={filteredPatrimoine}>
            <defs>
              <linearGradient id="patrimoineGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10B981" stopOpacity={0.35} />
                <stop offset="100%" stopColor="#10B981" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={T.chartGrid} vertical={false} />
            <XAxis
              dataKey="mois"
              tick={{ fontSize: 11, fill: T.chartText }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: T.chartText }}
              axisLine={false}
              tickLine={false}
              tickFormatter={fmtEurCompact}
              width={70}
            />
            <Tooltip
              formatter={(v) => fmt(Number(v))}
              contentStyle={tooltipStyle(T)}
              cursor={{ stroke: T.chartGrid, strokeWidth: 1 }}
            />
            <Area
              type="monotone"
              dataKey="valeur"
              name="Patrimoine"
              stroke="#10B981"
              strokeWidth={2}
              fill="url(#patrimoineGrad)"
              dot={false}
              activeDot={{ r: 4, stroke: "#10B981", strokeWidth: 2, fill: T.tooltipBg }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </>
    ),

    allocation: (handle) => (
      <>
        <div className="flex items-center gap-2 mb-3">
          {handle}
          <div className={`text-sm font-medium ${T.textMuted}`}>Répartition par type</div>
        </div>
        <div className="flex items-center gap-4">
          <ResponsiveContainer width="55%" height={180}>
            <PieChart>
              <Pie
                data={allocation}
                dataKey="value"
                nameKey="name"
                innerRadius={45}
                outerRadius={75}
                paddingAngle={2}
                strokeWidth={0}
              >
                {allocation.map((d) => (
                  <Cell key={d.name} fill={COLORS[d.name]} />
                ))}
              </Pie>
              <Tooltip
                formatter={(v) => fmt(Number(v))}
                contentStyle={tooltipStyle(T)}
                cursor={false}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="flex-1 space-y-2">
            {allocation.map((d) => (
              <div key={d.name} className="flex items-center justify-between text-xs">
                <span className={`flex items-center gap-1.5 ${T.textMuted}`}>
                  <span className="w-2 h-2 rounded-full" style={{ background: COLORS[d.name] }} /> {d.name}
                </span>
                <span className={T.textFaint}>{d.pct.toFixed(0)}%</span>
              </div>
            ))}
            {allocation.length === 0 && <div className={`text-xs ${T.textFaint}`}>Aucune donnée.</div>}
          </div>
        </div>
      </>
    ),

    monthly: (handle) => (
      <>
        <div className="flex items-center gap-2 mb-1">
          {handle}
          <div className={`text-sm font-medium ${T.textMuted}`}>Investi vs gains par mois</div>
        </div>
        <p className={`text-xs mb-1 ${T.textFaint}`}>Clique une barre pour le détail par type.</p>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart
            data={monthly}
            onClick={(s) => {
              if (s?.activeLabel) setSelectedMonth(s.activeLabel as string);
            }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke={T.chartGrid} vertical={false} />
            <XAxis
              dataKey="mois"
              tick={{ fontSize: 11, fill: T.chartText }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: T.chartText }}
              axisLine={false}
              tickLine={false}
              width={50}
              tickFormatter={fmtEurCompact}
            />
            <Tooltip
              formatter={(v) => fmt(Number(v))}
              contentStyle={tooltipStyle(T)}
              cursor={{ fill: "transparent" }}
            />
            <Bar dataKey="investi" fill="#3B82F6" name="Investi" cursor="pointer" radius={[3, 3, 0, 0]} />
            <Bar dataKey="gains"   fill="#10B981" name="Gains"   cursor="pointer" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
        {selectedMonthData && (
          <div className={`mt-2 border-t pt-2 space-y-1 ${T.rowBorder}`}>
            <div className={`text-xs font-medium mb-1 ${T.textMuted}`}>
              Détail {selectedMonthData.mois}
            </div>
            {Object.entries(selectedMonthData.byType).map(([type, v]) => (
              <div key={type} className="flex items-center justify-between text-xs">
                <span className={`flex items-center gap-1.5 ${T.textFaint}`}>
                  <span className="w-2 h-2 rounded-full" style={{ background: COLORS[type as keyof typeof COLORS] }} /> {type}
                </span>
                <span className={T.textFaint}>
                  Investi {fmt(v.investi)} · Gains {fmt(v.gains)}
                </span>
              </div>
            ))}
          </div>
        )}
      </>
    ),

    comparatif: (handle) => (
      <>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            {handle}
            <div className={`text-sm font-medium ${T.textMuted}`}>
              Portefeuille vs S&P 500 (base 100)
            </div>
          </div>
          <button
            onClick={onRefreshSp500}
            disabled={sp500Loading}
            className={`flex items-center gap-1 text-xs ${T.textFaint}`}
          >
            <RefreshCw size={12} className={sp500Loading ? "animate-spin" : ""} /> actualiser
          </button>
        </div>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={comparatif}>
            <CartesianGrid strokeDasharray="3 3" stroke={T.chartGrid} vertical={false} />
            <XAxis
              dataKey="mois"
              tick={{ fontSize: 11, fill: T.chartText }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: T.chartText }}
              axisLine={false}
              tickLine={false}
              domain={["auto", "auto"]}
            />
            <Tooltip
              contentStyle={tooltipStyle(T)}
              cursor={{ stroke: T.chartGrid, strokeWidth: 1 }}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Line type="monotone" dataKey="Portefeuille" stroke={T.posLine} strokeWidth={2.5} dot={false} activeDot={{ r: 4, fill: T.posLine }} />
            <Line type="monotone" dataKey="S&P 500"      stroke={T.spLine}  strokeWidth={2.5} dot={false} activeDot={{ r: 4, fill: T.spLine  }} />
          </LineChart>
        </ResponsiveContainer>
        <p className={`text-xs mt-2 ${T.textFaint}`}>
          Indice S&P 500 estimé via recherche web, à titre indicatif.
        </p>
      </>
    ),
  };

  return (
    <Reorder.Group
      axis="y"
      values={order}
      onReorder={handleReorder}
      className="space-y-4"
      style={{ listStyle: "none", padding: 0, margin: 0 }}
    >
      {order.map((id) => (
        <OverviewCard key={id} id={id} cardClass={cardClass} T={T}>
          {content[id]}
        </OverviewCard>
      ))}
    </Reorder.Group>
  );
}
