import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** True when Supabase credentials are available (v0/Vercel). Falls back to localStorage in bolt.dev or local dev without .env */
export const supabaseAvailable = Boolean(url && anonKey);

// Provide a no-op stub so imports never crash when env vars are missing.
const STUB_URL = "https://placeholder.supabase.co";
const STUB_KEY = "placeholder";

export const supabase = createClient(
  url ?? STUB_URL,
  anonKey ?? STUB_KEY,
  { auth: { persistSession: false } },
);
