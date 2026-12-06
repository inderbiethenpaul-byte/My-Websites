/**
 * Verbindung zu Supabase.
 *
 * Solange beide Werte leer sind, läuft die App im lokalen Modus:
 * Die Daten bleiben dann nur in diesem Browser auf diesem Gerät.
 *
 * Die Werte findest du in Supabase unter: Project Settings → API
 *   - Project URL            → SUPABASE_URL
 *   - publishable / anon key → SUPABASE_ANON_KEY
 *
 * Der "anon"/"publishable" Schlüssel ist dafür gedacht, öffentlich im Code zu
 * stehen. Geschützt werden die Daten durch die Zugriffsregeln (Row Level
 * Security) aus supabase/schema.sql. Den "service_role"/"secret" Schlüssel
 * NIEMALS hier eintragen!
 */
export const SUPABASE_URL = "https://savpicurjneudxkcllnz.supabase.co";
export const SUPABASE_ANON_KEY = "sb_publishable_MofZfBNSIWLxMHIJaOoCww_c6lJ4LdE";
