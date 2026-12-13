/**
 * FacultyFind – Supabase client
 * ------------------------------------------------------------
 * 1. Paste your project URL and anon (publishable) key below.
 *    Supabase Dashboard → Project Settings → API.
 * 2. Run supabase/teacher-schema.sql in the SQL editor once.
 *
 * While the placeholders below are left unchanged, every teacher
 * screen runs in DEMO MODE using sample data saved in localStorage,
 * so you can preview the whole flow without a database.
 */
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

export const SUPABASE_URL = "https://jvzizvvjukqwnbijlvea.supabase.co";
export const SUPABASE_ANON_KEY = "sb_publishable_7F9QjWLxGPiLEJACdgoeRQ_HTmEF9tC";

/** Page a signed-out teacher is sent to. Change it to your login page. */
export const LOGIN_PAGE = "index.html";

/** Table names – rename here if your schema uses different names. */
export const TABLES = {
  faculty: "faculty",
  availability: "faculty_availability",
  classes: "class_schedules",
  requests: "poke_requests",
  events: "calendar_events",
};

export const isSupabaseConfigured =
  !SUPABASE_URL.includes("YOUR-PROJECT-REF") && !SUPABASE_ANON_KEY.includes("YOUR-ANON-KEY");

export const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;
