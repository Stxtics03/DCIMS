import { createClient } from "@supabase/supabase-js";

const supabaseUrl  = import.meta.env.VITE_SUPABASE_URL  || "https://placeholder.supabase.co";
const supabaseAnon = import.meta.env.VITE_SUPABASE_ANON_KEY || "placeholder-anon-key";

if (!import.meta.env.VITE_SUPABASE_URL) {
  console.warn(
    "[DCIMS] Supabase env vars not set — running in mock mode. " +
    "Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env for live data."
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnon, {
  realtime: {
    params: { eventsPerSecond: 10 },
  },
  auth: {
    autoRefreshToken:  true,
    persistSession:    true,
    detectSessionInUrl: true,
  },
});
