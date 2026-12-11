/**
 * Supabase-Anbindung: Login, Datenbank und privater Foto-Speicher.
 * Nutzt die offizielle Bibliothek aus vendor/supabase.js (globales "supabase").
 */
import { uuid } from "../lib/uuid.js";

const PAGE = 1000;
const BUCKET = "photos";
const URL_TTL = 60 * 60; // Sekunden, wie lange ein Foto-Link gültig ist

export function createSupabaseBackend({ url, anonKey }) {
  const client = window.supabase.createClient(url, anonKey, {
    auth: { persistSession: true, autoRefreshToken: true },
  });
  const urlCache = new Map(); // path -> { url, expires }

  function check({ data, error }) {
    if (error) throw new Error(error.message || "Unbekannter Fehler bei Supabase.");
    return data;
  }

  async function fetchAll(table, order = "created_at") {
    const rows = [];
    for (let from = 0; ; from += PAGE) {
      const data = check(
        await client
          .from(table)
          .select("*")
          .order(order, { ascending: false })
          .range(from, from + PAGE - 1)
      );
      rows.push(...data);
      if (data.length < PAGE) return rows;
    }
  }

  async function partnerFor(userId) {
    const data = check(
      await client.from("members").select("partner").eq("user_id", userId).maybeSingle()
    );
    return data ? data.partner : null;
  }

  return {
    mode: "supabase",

    async init() {
      const { data } = await client.auth.getSession();
      const user = data.session && data.session.user;
      if (!user) return null;
      const partner = await partnerFor(user.id);
      if (!partner) {
        await client.auth.signOut();
        return null;
      }
      return { partner, email: user.email };
    },

    async signIn({ email, password }) {
      const data = check(await client.auth.signInWithPassword({ email, password }));
      const partner = await partnerFor(data.user.id);
      if (!partner) {
        await client.auth.signOut();
        throw new Error("Dieser Login ist noch nicht freigeschaltet (fehlt in „members“).");
      }
      return { partner, email: data.user.email };
    },

    async signOut() {
      await client.auth.signOut();
      urlCache.clear();
    },

    async loadAll() {
      const [settingsRow, purchases, items, settlements, activity] = await Promise.all([
        client.from("settings").select("data").eq("id", 1).maybeSingle().then(check),
        fetchAll("purchases"),
        fetchAll("items"),
        fetchAll("settlements"),
        client
          .from("activity")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(50)
          .then(check),
      ]);
      return {
        settings: (settingsRow && settingsRow.data) || {},
        purchases,
        items,
        settlements,
        activity,
      };
    },

    /** Nur die gemeinsamen Einstellungen (für Listing Studio). */
    async loadSettings() {
      const row = check(await client.from("settings").select("data").eq("id", 1).maybeSingle());
      return (row && row.data) || {};
    },

    async insert(table, row) {
      return check(await client.from(table).insert(row).select().single());
    },

    async update(table, id, patch) {
      return check(await client.from(table).update(patch).eq("id", id).select().single());
    },

    async remove(table, id) {
      check(await client.from(table).delete().eq("id", id));
    },

    async saveSettings(data) {
      check(await client.from("settings").update({ data }).eq("id", 1));
      return data;
    },

    async uploadPhoto(blob) {
      const d = new Date();
      const path = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}/${uuid()}.jpg`;
      check(
        await client.storage.from(BUCKET).upload(path, blob, {
          contentType: "image/jpeg",
          upsert: false,
        })
      );
      return path;
    },

    async photoUrls(paths) {
      const now = Date.now();
      const missing = paths.filter((p) => {
        const c = urlCache.get(p);
        return !c || c.expires < now + 60_000;
      });
      if (missing.length) {
        const data = check(await client.storage.from(BUCKET).createSignedUrls(missing, URL_TTL));
        for (const entry of data) {
          if (entry.signedUrl) {
            urlCache.set(entry.path, { url: entry.signedUrl, expires: now + URL_TTL * 1000 });
          }
        }
      }
      const result = {};
      for (const p of paths) if (urlCache.has(p)) result[p] = urlCache.get(p).url;
      return result;
    },

    async photoBlob(path) {
      return check(await client.storage.from(BUCKET).download(path));
    },

    /** KI-Erkennung über die Edge Function "analyze-item". */
    async analyze({ images, types }) {
      const { data, error } = await client.functions.invoke("analyze-item", {
        body: { images, types },
      });
      if (error) {
        let message = error.message;
        try {
          const body = await error.context.json();
          if (body && body.error) message = body.error;
        } catch {
          /* Antwort war kein JSON */
        }
        if (/not found/i.test(message)) {
          message = "KI-Funktion „analyze-item“ nicht gefunden – heißt sie in Supabase genau so?";
        } else if (/Failed to send|NetworkError|Load failed/i.test(message)) {
          // Meist: Funktion startet nicht (Fehler im eingefügten Code) oder kein Internet
          message = `KI-Funktion antwortet nicht – evtl. Fehler im Code der Funktion (Details: ${error.message})`;
        }
        throw new Error(message);
      }
      return data.result;
    },

    async removePhotos(paths) {
      if (!paths.length) return;
      check(await client.storage.from(BUCKET).remove(paths));
      for (const p of paths) urlCache.delete(p);
    },
  };
}
