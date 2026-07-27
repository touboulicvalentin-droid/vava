import { useState } from "react";
import { Plus, Wallet } from "lucide-react";
import type { AssetType, CryptoDatum, Entry, StockDatum, Suggestion } from "@/types";
import type { Theme } from "@/lib/theme";
import { fmt, fmtUsd } from "@/lib/finance";
import { AutoComplete } from "@/components/AutoComplete";

interface AssetFormState {
  nom: string;
  quantite: string;
  prixAchat: string;
  date: string;
}

interface AssetTableProps {
  kind: AssetType;
  T: Theme;
  themeName: "dark" | "light";
  entries: Entry[];
  form: AssetFormState;
  setForm: (f: AssetFormState) => void;
  data: Record<string, StockDatum | CryptoDatum>;
  dataLoading: boolean;
  dataUpdated: Date | null;
  refresh: () => void;
  suggestions: Suggestion[];
  unit: string;
  usdRate: number;
  argentLiquide: number; // EUR disponible (déjà déduit du déjà utilisé)
  onBuy: (kind: AssetType, f: AssetFormState, setF: (f: AssetFormState) => void, useLiquide: boolean) => Promise<void>;
  onSell: (id: string, prixVente: number) => Promise<void>;
  onShowDetail: (e: Entry) => void;
}

export function AssetTable({
  kind,
  T,
  themeName,
  entries,
  form,
  setForm,
  data,
  dataLoading: _dataLoading,
  dataUpdated,
  refresh: _refresh,
  suggestions,
  unit,
  usdRate,
  argentLiquide,
  onBuy,
  onSell,
  onShowDetail,
}: AssetTableProps) {
  const [sellingId, setSellingId] = useState<string | null>(null);
  const [sellPrice, setSellPrice] = useState("");
  const [useLiquide, setUseLiquide] = useState(false);

  const open = entries.filter((e) => e.type === kind && e.statut !== "Vendu");
  const sold = entries.filter((e) => e.type === kind && e.statut === "Vendu");

  const inputClass = `w-full h-9 px-2.5 text-sm rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${T.input}`;
  const card = `glossy-hover rounded-[24px] ${T.glass} p-4`;
  const primaryBtn =
    "glossy-btn flex items-center justify-center gap-1.5 h-9 px-3 text-sm rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-500 text-black font-medium";
  const ghostBtn = `glossy-ghost h-8 px-2.5 text-xs rounded-xl border ${themeName === "dark" ? "border-white/10 text-neutral-300 hover:bg-white/5" : "border-black/10 text-neutral-700 hover:bg-black/5"}`;

  // Montant en USD que cet achat coûterait
  const montantAchatUsd =
    parseFloat(form.quantite || "0") * parseFloat(form.prixAchat || "0");
  const montantAchatEur = montantAchatUsd * usdRate;
  const liquideSuffisant = argentLiquide >= montantAchatEur && montantAchatEur > 0;

  function toEur(usd: number): number {
    return usd * usdRate;
  }

  function confirmSell(id: string): void {
    const prixVente = parseFloat(sellPrice);
    if (isNaN(prixVente)) return;
    void onSell(id, prixVente).then(() => {
      setSellingId(null);
      setSellPrice("");
    });
  }

  function handleBuy() {
    void onBuy(kind, form, (f) => {
      setForm(f);
      setUseLiquide(false);
    }, useLiquide);
  }

  return (
    <div className="space-y-4">
      <div className={card}>
        <div className={`text-sm font-medium ${T.textMuted} mb-3`}>Acheter</div>
        <div className="grid grid-cols-5 gap-2 items-end">
          <AutoComplete
            value={form.nom}
            onChange={(v) => setForm({ ...form, nom: v })}
            suggestions={suggestions}
            placeholder="Nom / ticker"
            className={inputClass}
          />
          <input
            className={inputClass}
            type="number"
            step={kind === "Action" ? "1" : "any"}
            min={kind === "Action" ? "1" : "0"}
            placeholder="Quantité"
            value={form.quantite}
            onChange={(e) => setForm({ ...form, quantite: e.target.value })}
          />
          <input
            className={inputClass}
            type="number"
            step="0.01"
            placeholder={`Prix achat ${unit}`}
            value={form.prixAchat}
            onChange={(e) => setForm({ ...form, prixAchat: e.target.value })}
          />
          <input
            className={inputClass}
            type="date"
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
          />
          <button onClick={handleBuy} className={primaryBtn}>
            <Plus size={15} /> Acheter
          </button>
        </div>

        {/* Proposition argent liquide */}
        {argentLiquide > 0 && (
          <div className={`mt-3 flex items-center gap-3 rounded-xl px-3 py-2.5 ${
            themeName === "dark"
              ? "bg-emerald-500/10 border border-emerald-500/20"
              : "bg-emerald-50 border border-emerald-200"
          }`}>
            <Wallet size={14} className="text-emerald-400 shrink-0" aria-hidden="true" />
            <div className="flex-1 min-w-0">
              <span className={`text-xs ${T.textMuted}`}>
                Argent liquide disponible&nbsp;:&nbsp;
                <span className="text-emerald-400 font-semibold">{fmt(argentLiquide)}</span>
              </span>
              {montantAchatEur > 0 && !liquideSuffisant && (
                <span className={`ml-2 text-xs ${T.neg}`}>
                  (insuffisant pour {fmt(montantAchatEur)})
                </span>
              )}
            </div>
            <label className="flex items-center gap-2 cursor-pointer shrink-0">
              <span className={`text-xs ${liquideSuffisant ? T.textMuted : T.textFaint}`}>
                Utiliser le liquide
              </span>
              <button
                role="switch"
                aria-checked={useLiquide}
                disabled={!liquideSuffisant}
                onClick={() => setUseLiquide((v) => !v)}
                className={`relative w-9 h-5 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                  useLiquide
                    ? "bg-emerald-500"
                    : themeName === "dark"
                      ? "bg-white/10"
                      : "bg-black/10"
                } disabled:opacity-40 disabled:cursor-not-allowed`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                    useLiquide ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
            </label>
          </div>
        )}

        {/* Résumé si toggle activé */}
        {useLiquide && liquideSuffisant && (
          <p className={`mt-2 text-xs ${T.textFaint}`}>
            {fmt(montantAchatEur)} sera déduit de votre argent liquide.
            Solde après achat&nbsp;: <span className="text-emerald-400">{fmt(argentLiquide - montantAchatEur)}</span>
          </p>
        )}
      </div>

      <div className={card}>
        <div className="flex items-center justify-between mb-3">
          <div className={`text-sm font-medium ${T.textMuted}`}>
            Portefeuille
            {dataUpdated && (
              <span className={`ml-2 text-xs font-normal ${T.textFaint}`}>
                maj {dataUpdated.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
              </span>
            )}
          </div>
        </div>
        <div className={`overflow-hidden rounded-lg border ${T.rowBorder}`}>
          <table className="w-full text-sm">
            <thead>
              <tr className={`${T.headRow} text-xs`}>
                <th className="text-left px-3 py-2">Nom</th>
                <th className="text-right px-3 py-2">Quantité</th>
                <th className="text-right px-3 py-2">Prix moyen</th>
                <th className="text-right px-3 py-2">Prix actuel</th>
                <th className="text-right px-3 py-2">Valeur (€)</th>
                <th className="text-right px-3 py-2">Latent</th>
                <th className="text-right px-3 py-2">Vente</th>
              </tr>
            </thead>
            <tbody>
              {open.map((e) => {
                const d = data[e.nom];
                const prixActuel =
                  (d as StockDatum | undefined)?.price ??
                  (d as CryptoDatum | undefined)?.prix ??
                  e.prix_achat ?? 0;
                const valeurUsd = (e.quantite ?? 0) * prixActuel;
                const latent = valeurUsd - e.montant;
                return (
                  <tr key={e.id} className={`glossy-row border-t ${T.rowBorder}`}>
                    <td className="px-3 py-2 font-medium">
                      <button onClick={() => onShowDetail(e)} className="hover:underline">
                        {e.nom}
                      </button>
                    </td>
                    <td className="px-3 py-2 text-right">{e.quantite}</td>
                    <td className={`px-3 py-2 text-right ${T.textFaint}`}>
                      {fmtUsd(e.prix_achat ?? 0)}
                    </td>
                    <td className="px-3 py-2 text-right">{fmtUsd(prixActuel)}</td>
                    <td className="px-3 py-2 text-right">{fmt(toEur(valeurUsd))}</td>
                    <td className={`px-3 py-2 text-right ${latent >= 0 ? T.pos : T.neg}`}>
                      {fmtUsd(latent)}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {sellingId === e.id ? (
                        <div className="flex gap-1 justify-end">
                          <input
                            className={`w-24 h-8 px-2 text-sm rounded-lg ${T.input}`}
                            type="number"
                            step="0.01"
                            placeholder={`Prix vente ${unit}`}
                            value={sellPrice}
                            onChange={(ev) => setSellPrice(ev.target.value)}
                            autoFocus
                          />
                          <button onClick={() => confirmSell(e.id)} className={ghostBtn}>
                            Valider
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => {
                            setSellingId(e.id);
                            setSellPrice("");
                          }}
                          className={ghostBtn}
                        >
                          Vendre
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {open.length === 0 && (
                <tr>
                  <td colSpan={7} className={`px-3 py-6 text-center ${T.textFaint}`}>
                    Rien en portefeuille.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className={`text-xs ${T.textFaint} mt-2`}>Prix en direct — rafraichir via le bouton en haut de l&apos;application.</p>
      </div>

      <div className={card}>
        <div className={`text-sm font-medium ${T.textMuted} mb-3`}>Vendues</div>
        <div className={`overflow-hidden rounded-lg border ${T.rowBorder}`}>
          <table className="w-full text-sm">
            <thead>
              <tr className={`${T.headRow} text-xs`}>
                <th className="text-left px-3 py-2">Nom</th>
                <th className="text-right px-3 py-2">Quantité</th>
                <th className="text-right px-3 py-2">Achat</th>
                <th className="text-right px-3 py-2">Vente</th>
                <th className="text-right px-3 py-2">Gain ({unit})</th>
                <th className="text-right px-3 py-2">Gain (€)</th>
              </tr>
            </thead>
            <tbody>
              {sold.map((e) => {
                const gain = e.valeur - e.montant;
                return (
                  <tr key={e.id} className={`glossy-row border-t ${T.rowBorder}`}>
                    <td className="px-3 py-2">{e.nom}</td>
                    <td className="px-3 py-2 text-right">{e.quantite}</td>
                    <td className="px-3 py-2 text-right">{fmtUsd(e.prix_achat ?? 0)}</td>
                    <td className="px-3 py-2 text-right">{fmtUsd(e.prix_vente ?? 0)}</td>
                    <td className={`px-3 py-2 text-right ${gain >= 0 ? T.pos : T.neg}`}>{fmtUsd(gain)}</td>
                    <td className={`px-3 py-2 text-right ${gain >= 0 ? T.pos : T.neg}`}>
                      {fmt(toEur(gain))}
                    </td>
                  </tr>
                );
              })}
              {sold.length === 0 && (
                <tr>
                  <td colSpan={6} className={`px-3 py-6 text-center ${T.textFaint}`}>
                    Aucune vente.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
