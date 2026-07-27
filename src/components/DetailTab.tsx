import { useState } from "react";
import { createPortal } from "react-dom";
import {
  ChevronDown, ChevronUp, Edit2, Plus,
  Save, Search, Trash2, X,
} from "lucide-react";
import type { AssetType, Entry, NewEntry } from "@/types";
import { TYPES } from "@/lib/constants";
import type { Theme } from "@/lib/theme";
import { fmt, fmtPct, rendement } from "@/lib/finance";

// Color accent per asset type
const TYPE_COLOR: Record<string, string> = {
  Action:       "text-sky-400    bg-sky-400/10    border-sky-400/20",
  Crypto:       "text-amber-400  bg-amber-400/10  border-amber-400/20",
  Crowdfunding: "text-violet-400 bg-violet-400/10 border-violet-400/20",
  Immobilier:   "text-emerald-400 bg-emerald-400/10 border-emerald-400/20",
  Autre:        "text-neutral-400 bg-neutral-400/10 border-neutral-400/20",
};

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

interface DetailTabProps {
  T: Theme;
  themeName: "dark" | "light";
  form: DetailFormState;
  setForm: (f: DetailFormState) => void;
  entries: Entry[];
  onAdd: () => void;
  onRemove: (id: string) => void;
  onUpdate: (id: string, patch: Partial<NewEntry>) => void;
}

type SortKey = "date" | "nom" | "type" | "montant" | "rendement";

// Inline edit state mirrors the editable fields of an Entry
interface EditState {
  nom: string;
  type: AssetType;
  projet: string;
  date: string;
  montant: string;
  gains: string;
  valeur: string;
  statut: string;
}

const STATUTS = ["En cours", "Remboursé", "En portefeuille", "Vendu"];

export function DetailTab({
  T,
  themeName,
  form,
  setForm,
  entries,
  onAdd,
  onRemove,
  onUpdate,
}: DetailTabProps) {
  const isDark = themeName === "dark";
  const inputClass = `w-full h-8 px-2 text-xs rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${T.input}`;
  const card = `glossy-hover rounded-[24px] ${T.glass} p-4`;
  const primaryBtn =
    "glossy-btn flex items-center justify-center gap-1.5 h-9 px-3 text-sm rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-500 text-black font-medium shrink-0";

  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [sortAsc, setSortAsc] = useState(false);
  const [showForm, setShowForm] = useState(false);
  // id of the row currently being edited, or null
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editState, setEditState] = useState<EditState | null>(null);
  // id of the row awaiting delete confirmation
  const [confirmId, setConfirmId] = useState<string | null>(null);

  // ── Sort helpers ──
  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((v) => !v);
    else { setSortKey(key); setSortAsc(key === "nom" || key === "type"); }
  };

  // ── Filter + sort ──
  const filtered = entries.filter((e) => {
    const q = search.toLowerCase();
    return (
      !q ||
      e.nom.toLowerCase().includes(q) ||
      e.type.toLowerCase().includes(q) ||
      e.projet.toLowerCase().includes(q) ||
      (e.date ?? "").includes(q) ||
      e.statut.toLowerCase().includes(q)
    );
  });

  const sorted = filtered.slice().sort((a, b) => {
    let cmp = 0;
    if (sortKey === "date")           cmp = (a.date ?? "").localeCompare(b.date ?? "");
    else if (sortKey === "nom")        cmp = a.nom.localeCompare(b.nom);
    else if (sortKey === "type")       cmp = a.type.localeCompare(b.type);
    else if (sortKey === "montant")    cmp = a.montant - b.montant;
    else if (sortKey === "rendement")  cmp = rendement(a) - rendement(b);
    return sortAsc ? cmp : -cmp;
  });

  // ── Edit helpers ──
  const startEdit = (e: Entry) => {
    setEditingId(e.id);
    setEditState({
      nom:     e.nom,
      type:    e.type,
      projet:  e.projet ?? "",
      date:    e.date ?? "",
      montant: String(e.montant),
      gains:   String(e.gains ?? 0),
      valeur:  String(e.valeur ?? 0),
      statut:  e.statut,
    });
  };

  const cancelEdit = () => { setEditingId(null); setEditState(null); };

  const saveEdit = () => {
    if (!editingId || !editState) return;
    onUpdate(editingId, {
      nom:     editState.nom.trim(),
      type:    editState.type,
      projet:  editState.projet.trim(),
      date:    editState.date || null,
      montant: parseFloat(editState.montant) || 0,
      gains:   parseFloat(editState.gains) || 0,
      valeur:  parseFloat(editState.valeur) || 0,
      statut:  editState.statut as NewEntry["statut"],
    });
    cancelEdit();
  };

  const setE = (patch: Partial<EditState>) =>
    setEditState((prev) => prev ? { ...prev, ...patch } : prev);

  // ── Sub-components ──
  const SortIcon = ({ k }: { k: SortKey }) =>
    sortKey === k
      ? sortAsc
        ? <ChevronUp size={11} className="inline ml-0.5 opacity-80" />
        : <ChevronDown size={11} className="inline ml-0.5 opacity-80" />
      : <ChevronDown size={11} className="inline ml-0.5 opacity-30" />;

  const thClass = "px-3 py-2 cursor-pointer select-none hover:opacity-80 whitespace-nowrap";

  return (
    <div className="space-y-3">

      {/* ── Toolbar ── */}
      <div className="flex items-center gap-2">
        <div className={`flex-1 flex items-center gap-2 h-9 px-3 rounded-xl ${T.input} border ${T.rowBorder}`}>
          <Search size={14} className={T.textFaint} aria-hidden="true" />
          <input
            className="flex-1 bg-transparent text-sm outline-none"
            placeholder="Rechercher nom, type, date, statut…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Rechercher une transaction"
          />
          {search && (
            <button onClick={() => setSearch("")} className={T.textFaint} aria-label="Effacer">
              <X size={13} />
            </button>
          )}
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className={primaryBtn}
          aria-expanded={showForm}
        >
          <Plus size={15} aria-hidden="true" />
          <span>Ajouter</span>
        </button>
      </div>

      {/* ── Add form (collapsible) ── */}
      {showForm && (
        <div className={card}>
          <div className={`text-sm font-medium mb-3 ${T.textMuted}`}>Nouvelle ligne</div>
          <div className="grid grid-cols-2 gap-2 mb-2 sm:grid-cols-4">
            <input className={inputClass} placeholder="Nom" value={form.nom}
              onChange={(e) => setForm({ ...form, nom: e.target.value })} />
            <select className={inputClass} value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value as AssetType })}>
              {TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
            <input className={inputClass} placeholder="Projet" value={form.projet}
              onChange={(e) => setForm({ ...form, projet: e.target.value })} />
            <input className={inputClass} type="date" value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <input className={inputClass} type="number" placeholder="Montant €" value={form.montant}
              onChange={(e) => setForm({ ...form, montant: e.target.value })} />
            <input className={inputClass} type="number" placeholder="Gains €" value={form.gains}
              onChange={(e) => setForm({ ...form, gains: e.target.value })} />
            <input className={inputClass} type="number" placeholder="Valeur €" value={form.valeur}
              onChange={(e) => setForm({ ...form, valeur: e.target.value })} />
            <select className={inputClass} value={form.statut}
              onChange={(e) => setForm({ ...form, statut: e.target.value })}>
              {STATUTS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div className="flex gap-2 mt-3">
            <button onClick={() => { onAdd(); setShowForm(false); }} className={primaryBtn}>
              <Plus size={15} /> Ajouter
            </button>
            <button onClick={() => setShowForm(false)}
              className={`h-9 px-3 text-sm rounded-xl ${T.textFaint} hover:${T.text} transition-colors`}>
              Annuler
            </button>
          </div>
        </div>
      )}

      {/* ── Tables grouped by type ── */}
      {(() => {
        // Group sorted entries by type, preserving TYPES order
        const groups = TYPES.map((type) => ({
          type,
          rows: sorted.filter((e) => e.type === type),
        })).filter((g) => g.rows.length > 0);

        if (sorted.length === 0) {
          return (
            <div className={`${card} text-center py-10 ${T.textFaint}`}>
              {search ? "Aucun résultat pour cette recherche." : "Aucune transaction."}
            </div>
          );
        }

        // ── Shared table header ──
        const TableHead = () => (
          <thead>
            <tr className={`${T.headRow} text-xs`}>
              <th className={`text-left ${thClass}`} onClick={() => toggleSort("date")}>Date <SortIcon k="date" /></th>
              <th className={`text-left ${thClass}`} onClick={() => toggleSort("nom")}>Nom <SortIcon k="nom" /></th>
              <th className={`text-left px-3 py-2 ${T.textFaint} whitespace-nowrap`}>Projet</th>
              <th className={`text-right ${thClass}`} onClick={() => toggleSort("montant")}>Investi <SortIcon k="montant" /></th>
              <th className={`text-right px-3 py-2 ${T.textFaint} whitespace-nowrap`}>Gains</th>
              <th className={`text-right px-3 py-2 ${T.textFaint} whitespace-nowrap`}>Valeur</th>
              <th className={`text-right ${thClass}`} onClick={() => toggleSort("rendement")}>Rend. <SortIcon k="rendement" /></th>
              <th className={`text-left px-3 py-2 ${T.textFaint}`}>Statut</th>
              <th className="px-3 py-2 w-20" />
            </tr>
          </thead>
        );

        return (
          <div className="space-y-3">
            {/* Global count */}
            <div className={`text-xs ${T.textFaint}`}>
              {search
                ? `${sorted.length} résultat${sorted.length !== 1 ? "s" : ""} sur ${entries.length}`
                : `${entries.length} transaction${entries.length !== 1 ? "s" : ""}`}
            </div>

            {groups.map(({ type, rows }) => {
              const colors = TYPE_COLOR[type] ?? TYPE_COLOR["Autre"];
              const totalInvesti = rows.reduce((s, e) => s + e.montant, 0);
              const totalGains   = rows.reduce((s, e) => s + (e.gains ?? 0), 0);

              return (
                <div key={type} className={card}>
                  {/* ── Group header ── */}
                  <div className="flex items-center gap-3 mb-3">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${colors}`}>
                      {type}
                    </span>
                    <span className={`text-xs ${T.textFaint}`}>
                      {rows.length} ligne{rows.length > 1 ? "s" : ""}
                    </span>
                    <span className={`text-xs ml-auto tabular-nums ${T.textMuted}`}>
                      Investi : <span className={T.text}>{fmt(totalInvesti)}</span>
                      {totalGains !== 0 && (
                        <span className={`ml-2 ${totalGains >= 0 ? T.pos : T.neg}`}>
                          Gains : {fmt(totalGains)}
                        </span>
                      )}
                    </span>
                  </div>

                  {/* ── Table ── */}
                  <div className="overflow-x-auto">
                    <div className={`overflow-hidden rounded-lg border ${T.rowBorder}`}>
                      <table className="w-full text-sm">
                        <TableHead />
                        <tbody>
                          {rows.map((e) => {
                            const isEditing = editingId === e.id;
                            const r = rendement(e);
                            const dateStr = e.date
                              ? new Date(e.date).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" })
                              : "—";

                            // ── Editing row ──
                            if (isEditing && editState) {
                              return (
                                <tr key={e.id} className={`border-t ${T.rowBorder} bg-emerald-500/[0.04]`}>
                                  <td className="px-2 py-1.5">
                                    <input type="date" className={inputClass} style={{ minWidth: 120 }}
                                      value={editState.date} onChange={(ev) => setE({ date: ev.target.value })} />
                                  </td>
                                  <td className="px-2 py-1.5">
                                    <input className={inputClass} style={{ minWidth: 100 }}
                                      value={editState.nom} onChange={(ev) => setE({ nom: ev.target.value })} />
                                  </td>
                                  <td className="px-2 py-1.5">
                                    <input className={inputClass} style={{ minWidth: 90 }}
                                      value={editState.projet} onChange={(ev) => setE({ projet: ev.target.value })} />
                                  </td>
                                  <td className="px-2 py-1.5">
                                    <input type="number" className={`${inputClass} text-right`} style={{ minWidth: 80 }}
                                      value={editState.montant} onChange={(ev) => setE({ montant: ev.target.value })} />
                                  </td>
                                  <td className="px-2 py-1.5">
                                    <input type="number" className={`${inputClass} text-right`} style={{ minWidth: 80 }}
                                      value={editState.gains} onChange={(ev) => setE({ gains: ev.target.value })} />
                                  </td>
                                  <td className="px-2 py-1.5">
                                    <input type="number" className={`${inputClass} text-right`} style={{ minWidth: 80 }}
                                      value={editState.valeur} onChange={(ev) => setE({ valeur: ev.target.value })} />
                                  </td>
                                  <td className={`px-3 py-1.5 text-right text-xs tabular-nums ${r >= 0 ? T.pos : T.neg}`}>
                                    {fmtPct(r)}
                                  </td>
                                  <td className="px-2 py-1.5">
                                    <select className={inputClass} style={{ minWidth: 110 }}
                                      value={editState.statut} onChange={(ev) => setE({ statut: ev.target.value })}>
                                      {STATUTS.map((s) => <option key={s}>{s}</option>)}
                                    </select>
                                  </td>
                                  <td className="px-2 py-1.5">
                                    <div className="flex items-center gap-1.5 justify-end">
                                      <button onClick={saveEdit} aria-label="Sauvegarder"
                                        className="flex items-center gap-1 h-7 px-2 rounded-lg bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 transition-colors text-xs font-medium">
                                        <Save size={12} /> Ok
                                      </button>
                                      <button onClick={cancelEdit} aria-label="Annuler"
                                        className={`h-7 w-7 flex items-center justify-center rounded-lg hover:bg-white/10 transition-colors ${T.textFaint}`}>
                                        <X size={13} />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            }

                            // ── Read row ──
                            return (
                              <tr key={e.id} className={`glossy-row border-t ${T.rowBorder} group`}>
                                <td className={`px-3 py-2 tabular-nums whitespace-nowrap ${T.textFaint} text-xs`}>{dateStr}</td>
                                <td className="px-3 py-2 font-medium max-w-[140px] truncate">{e.nom}</td>
                                <td className={`px-3 py-2 ${T.textFaint} max-w-[110px] truncate`}>{e.projet || "—"}</td>
                                <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{fmt(e.montant)}</td>
                                <td className={`px-3 py-2 text-right tabular-nums whitespace-nowrap ${(e.gains ?? 0) >= 0 ? T.pos : T.neg}`}>
                                  {e.gains ? fmt(e.gains) : "—"}
                                </td>
                                <td className={`px-3 py-2 text-right tabular-nums whitespace-nowrap ${T.textFaint}`}>
                                  {e.valeur ? fmt(e.valeur) : "—"}
                                </td>
                                <td className={`px-3 py-2 text-right tabular-nums whitespace-nowrap ${r >= 0 ? T.pos : T.neg}`}>
                                  {fmtPct(r)}
                                </td>
                                <td className="px-3 py-2">
                                  <span className={`inline-block text-xs px-2 py-0.5 rounded-full whitespace-nowrap
                                    ${e.statut === "Vendu" || e.statut === "Remboursé"
                                      ? "bg-emerald-500/15 text-emerald-400"
                                      : "bg-white/[0.06] text-current opacity-60"}`}>
                                    {e.statut}
                                  </span>
                                </td>
                                <td className="px-3 py-2 text-right">
                                  <div className="flex items-center gap-1.5 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                                    <button onClick={() => startEdit(e)} aria-label={`Modifier ${e.nom}`}
                                      className={`touch-compact flex items-center justify-center w-7 h-7 rounded-lg hover:bg-white/[0.07] ${T.textFaint} hover:text-emerald-400 transition-colors`}>
                                      <Edit2 size={14} />
                                    </button>
                                    <button onClick={() => { setConfirmId(e.id); setEditingId(null); }} aria-label={`Supprimer ${e.nom}`}
                                      className={`touch-compact flex items-center justify-center w-7 h-7 rounded-lg hover:bg-red-500/[0.10] ${T.textFaint} hover:text-red-400 transition-colors`}>
                                      <Trash2 size={14} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        );
      })()}
      {/* ── Delete confirm modal — rendered into body via portal ── */}
      {confirmId && createPortal((() => {
        const target = entries.find((e) => e.id === confirmId);
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
            onClick={() => setConfirmId(null)}
          >
            {/* Subtle full-page blur — page stays clearly visible */}
            <div
              className="absolute inset-0 backdrop-blur-[3px]"
              style={{ backgroundColor: isDark ? "rgba(5,8,18,0.18)" : "rgba(200,210,225,0.15)" }}
              aria-hidden="true"
            />

            {/* Glass panel — more opaque than regular glass for readability */}
            <div
              role="document"
              className={`relative w-full max-w-sm rounded-2xl p-6 shadow-2xl backdrop-blur-3xl border ${T.rowBorder}`}
              style={{ backgroundColor: isDark ? "rgba(20,24,36,0.82)" : "rgba(255,255,255,0.88)" }}
              onClick={(ev) => ev.stopPropagation()}
            >
              {/* Red icon circle */}
              <div className="flex items-center justify-center w-12 h-12 rounded-full bg-red-500/15 mx-auto mb-4">
                <Trash2 size={22} className="text-red-400" aria-hidden="true" />
              </div>

              <h2 id="confirm-title" className={`text-base font-semibold text-center mb-1 ${T.text}`}>
                Supprimer cette transaction ?
              </h2>
              <p className={`text-sm text-center mb-6 ${T.textFaint}`}>
                {target ? (
                  <>
                    <span className={`font-medium ${T.text}`}>{target.nom}</span>
                    {" — "}{target.type}
                    {target.date ? ` · ${new Date(target.date).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" })}` : ""}
                  </>
                ) : "Cette action est irréversible."}
              </p>

              <div className="flex gap-3">
                <button
                  autoFocus
                  onClick={() => setConfirmId(null)}
                  className={`flex-1 h-10 rounded-xl text-sm font-medium transition-colors border ${T.rowBorder} ${T.textFaint} hover:brightness-110`}
                >
                  Annuler
                </button>
                <button
                  onClick={() => { onRemove(confirmId); setConfirmId(null); }}
                  className="flex-1 h-10 rounded-xl text-sm font-medium bg-red-500 hover:bg-red-600 text-white transition-colors"
                >
                  Supprimer
                </button>
              </div>
            </div>
          </div>
        );
      })(), document.body)}

    </div>
  );
}
