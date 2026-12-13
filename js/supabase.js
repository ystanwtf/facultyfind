// Paste your Supabase Project URL and Publishable key here. Never use the Secret/service-role key in browser code.
const SUPABASE_URL = "https://jvzizvvjukqwnbijlvea.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_7F9QjWLxGPiLEJACdgoeRQ_HTmEF9tC";

let supabaseClient = null;

function getSupabaseClient() {
  if (SUPABASE_URL.includes("PASTE_") || SUPABASE_PUBLISHABLE_KEY.includes("PASTE_")) {
    throw new Error("Add your Project URL and Publishable key in js/supabase.js.");
  }
  if (!window.supabase) {
    throw new Error("Supabase library did not load. Check your internet connection.");
  }
  // One client per page keeps the auth session and realtime socket in sync.
  if (!supabaseClient) {
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  }
  return supabaseClient;
}
