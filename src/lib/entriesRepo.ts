import { supabase, supabaseAvailable } from "@/lib/supabase";
import type { Entry, NewEntry } from "@/types";

const TABLE        = "portfolio_entries";
const LS_KEY       = "portfolio_entries_local";

type EntryPatch = Partial<NewEntry>;

// ── localStorage helpers ────────────────────────────────────────────────────

function lsLoad(): Entry[] {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) ?? "[]") as Entry[];
  } catch {
    return [];
  }
}

function lsSave(entries: Entry[]) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(entries)); } catch { /* quota */ }
}

function newId(): string {
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// ── Supabase row mapper ─────────────────────────────────────────────────────

function toRow(e: EntryPatch): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  if (e.nom       !== undefined) row.nom       = e.nom;
  if (e.type      !== undefined) row.type      = e.type;
  if (e.projet    !== undefined) row.projet    = e.projet;
  if (e.date      !== undefined) row.date      = e.date;
  if (e.montant   !== undefined) row.montant   = e.montant;
  if (e.gains     !== undefined) row.gains     = e.gains;
  if (e.valeur    !== undefined) row.valeur    = e.valeur;
  if (e.statut    !== undefined) row.statut    = e.statut;
  if (e.quantite  !== undefined) row.quantite  = e.quantite;
  if (e.prix_achat !== undefined) row.prix_achat = e.prix_achat;
  if (e.prix_vente !== undefined) row.prix_vente = e.prix_vente;
  return row;
}

// ── Public API ──────────────────────────────────────────────────────────────

export async function loadEntries(): Promise<Entry[]> {
  if (!supabaseAvailable) return lsLoad();
  const { data, error } = await supabase
    .from(TABLE)
    .select("*")
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data as Entry[]) ?? [];
}

export async function insertEntry(e: NewEntry): Promise<Entry | null> {
  if (!supabaseAvailable) {
    const entries = lsLoad();
    const newEntry: Entry = {
      ...e,
      id: newId(),
      created_at: new Date().toISOString(),
    } as unknown as Entry;
    lsSave([...entries, newEntry]);
    return newEntry;
  }
  const { data, error } = await supabase
    .from(TABLE)
    .insert(toRow(e as EntryPatch))
    .select("*")
    .single();
  if (error) throw error;
  return data as Entry;
}

export async function updateEntry(id: string, patch: EntryPatch): Promise<Entry | null> {
  if (!supabaseAvailable) {
    const entries = lsLoad();
    const idx = entries.findIndex((x) => x.id === id);
    if (idx === -1) return null;
    const updated = { ...entries[idx], ...patch } as Entry;
    entries[idx] = updated;
    lsSave(entries);
    return updated;
  }
  const { data, error } = await supabase
    .from(TABLE)
    .update(toRow(patch))
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  return data as Entry;
}

export async function deleteEntry(id: string): Promise<void> {
  if (!supabaseAvailable) {
    lsSave(lsLoad().filter((x) => x.id !== id));
    return;
  }
  const { error } = await supabase.from(TABLE).delete().eq("id", id);
  if (error) throw error;
}
