/**
 * Lokaler Speicher (IndexedDB) – wird benutzt, solange Supabase noch nicht
 * eingerichtet ist. Die Daten bleiben nur in diesem Browser auf diesem Gerät.
 */
import { uuid } from "../lib/uuid.js";

const DB_NAME = "vinted-platform";
const DB_VERSION = 1;
const TABLES = ["purchases", "items", "settlements", "activity"];

function request(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function openDb() {
  const req = indexedDB.open(DB_NAME, DB_VERSION);
  req.onupgradeneeded = () => {
    const db = req.result;
    for (const t of TABLES) {
      if (!db.objectStoreNames.contains(t)) db.createObjectStore(t, { keyPath: "id" });
    }
    if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv");
    if (!db.objectStoreNames.contains("blobs")) db.createObjectStore("blobs");
  };
  return request(req);
}

const nowIso = () => new Date().toISOString();

export function createLocalBackend() {
  let db;
  const urlCache = new Map();

  const store = (name, mode = "readonly") => db.transaction(name, mode).objectStore(name);

  async function getAll(table) {
    return request(store(table).getAll());
  }

  return {
    mode: "local",

    async init() {
      db = await openDb();
      const partner = (await request(store("kv").get("partner"))) || null;
      return partner ? { partner } : null;
    },

    /** Im lokalen Modus wählt man nur aus, wer man ist. */
    async signIn({ partner }) {
      await request(store("kv", "readwrite").put(partner, "partner"));
      return { partner };
    },

    async signOut() {
      await request(store("kv", "readwrite").delete("partner"));
    },

    async loadAll() {
      const [settings, purchases, items, settlements, activity] = await Promise.all([
        request(store("kv").get("settings")),
        getAll("purchases"),
        getAll("items"),
        getAll("settlements"),
        getAll("activity"),
      ]);
      return { settings: settings || {}, purchases, items, settlements, activity };
    },

    async insert(table, row) {
      const record = { id: uuid(), created_at: nowIso(), ...row };
      if (table === "items") {
        const items = await getAll("items");
        record.number = items.reduce((m, it) => Math.max(m, it.number || 0), 0) + 1;
        record.updated_at = record.created_at;
      }
      await request(store(table, "readwrite").put(record));
      return record;
    },

    async update(table, id, patch) {
      const current = await request(store(table).get(id));
      if (!current) throw new Error("Eintrag nicht gefunden.");
      const record = { ...current, ...patch };
      if (table === "items") record.updated_at = nowIso();
      await request(store(table, "readwrite").put(record));
      return record;
    },

    async remove(table, id) {
      await request(store(table, "readwrite").delete(id));
    },

    async saveSettings(data) {
      await request(store("kv", "readwrite").put(data, "settings"));
      return data;
    },

    async uploadPhoto(blob) {
      const path = `${uuid()}.jpg`;
      await request(store("blobs", "readwrite").put(blob, path));
      return path;
    },

    async photoUrls(paths) {
      const result = {};
      for (const path of paths) {
        if (!urlCache.has(path)) {
          const blob = await request(store("blobs").get(path));
          if (blob) urlCache.set(path, URL.createObjectURL(blob));
        }
        if (urlCache.has(path)) result[path] = urlCache.get(path);
      }
      return result;
    },

    async photoBlob(path) {
      return request(store("blobs").get(path));
    },

    async analyze() {
      throw new Error("KI-Erkennung funktioniert nur mit Supabase-Verbindung.");
    },

    async removePhotos(paths) {
      const s = store("blobs", "readwrite");
      await Promise.all(paths.map((p) => request(s.delete(p))));
      for (const p of paths) {
        if (urlCache.has(p)) URL.revokeObjectURL(urlCache.get(p));
        urlCache.delete(p);
      }
    },
  };
}
