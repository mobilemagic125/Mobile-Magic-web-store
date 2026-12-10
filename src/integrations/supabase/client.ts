// Supabase client for the storefront.
//
// The project URL and the publishable (anon) key come from Vite env vars:
//   VITE_SUPABASE_URL
//   VITE_SUPABASE_PUBLISHABLE_KEY   (VITE_SUPABASE_ANON_KEY also accepted)
// Both are safe to ship to the browser; the row level security policies in the
// database decide what the anon key can read.
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";

const env = import.meta.env as Record<string, string | undefined>;

const SUPABASE_URL = (env.VITE_SUPABASE_URL ?? "").trim();
const SUPABASE_KEY = (
  env.VITE_SUPABASE_PUBLISHABLE_KEY ??
  env.VITE_SUPABASE_ANON_KEY ??
  ""
).trim();

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);

export const SUPABASE_CONFIG_ERROR =
  "إعدادات قاعدة البيانات غير مكتملة: يجب ضبط VITE_SUPABASE_URL و VITE_SUPABASE_PUBLISHABLE_KEY في ملف .env ثم إعادة بناء الموقع.";

// createClient throws on an empty URL, so fall back to a placeholder that never
// receives a request. Every catalog call checks `isSupabaseConfigured` first.
export const supabase = createClient<Database>(
  SUPABASE_URL || "http://localhost:54321",
  SUPABASE_KEY || "public-anon-key",
  {
    auth: {
      storage: typeof localStorage === "undefined" ? undefined : localStorage,
      persistSession: true,
      autoRefreshToken: true,
    },
  },
);
