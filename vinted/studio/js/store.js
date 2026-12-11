/**
 * Daten von Listing Studio.
 *
 * - Anmeldung, KI-Erkennung und eigene Hintergründe laufen über dasselbe
 *   Supabase-Projekt wie Vinted Desk (gleicher Login).
 * - Vorlagen, Hashtags und Produktarten sind die gemeinsamen Einstellungen.
 * - Die Listings selbst (mit Fotos) liegen nur auf diesem Gerät.
 *
 * Die gemeinsamen Bausteine aus ../../js/views (Foto-Auswahl, KI-Box,
 * Hintergrund-Tool) importieren "../data/store.js". Die Import-Map in
 * studio/index.html leitet das auf diese Datei um.
 */
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "../../js/config.js";
import { createSupabaseBackend } from "../../js/data/supabase-backend.js";
import { withDefaults } from "../../js/lib/defaults.js";
import { dedupeWords } from "../../js/lib/template.js";
import { analyzeImages } from "../../js/lib/ai.js";
import { uuid } from "../../js/lib/uuid.js";
import * as db from "./db.js";

const SETTINGS_KEY = "listing-studio:settings";

const remote =
  SUPABASE_URL && SUPABASE_ANON_KEY && window.supabase
    ? createSupabaseBackend({ url: SUPABASE_URL, anonKey: SUPABASE_ANON_KEY })
    : null;

export const state = {
  mode: remote ? "supabase" : "local",
  session: null,
  settings: withDefaults(readCachedSettings()),
  items: [],
};

function readCachedSettings() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
  } catch {
    return {};
  }
}

function cacheSettings(data) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(data));
  } catch {
    /* Speicher voll oder privat – nicht schlimm */
  }
}

/* ---------------- Sitzung & Einstellungen ---------------- */

export async function init() {
  if (!remote) {
    state.session = { partner: "a", local: true };
    return state.session;
  }
  state.session = await remote.init();
  if (state.session) await refreshSettings();
  return state.session;
}

export async function signIn({ email, password }) {
  state.session = await remote.signIn({ email, password });
  await refreshSettings();
  return state.session;
}

export async function signOut() {
  if (remote) await remote.signOut();
  state.session = null;
}

export async function refreshSettings() {
  if (!remote) return state.settings;
  try {
    const data = await remote.loadSettings();
    state.settings = withDefaults(data);
    cacheSettings(data);
  } catch (err) {
    // Offline: mit den zuletzt geladenen Einstellungen weitermachen
    console.warn(err);
  }
  return state.settings;
}

/**
 * Speichert Änderungen. Vorher werden die aktuellen Einstellungen geladen,
 * damit nichts überschrieben wird, was in Vinted Desk geändert wurde.
 */
export async function saveSettings(patch) {
  const base = remote ? await remote.loadSettings() : readCachedSettings();
  const next = withDefaults({ ...base, ...patch });
  if (remote) await remote.saveSettings(next);
  cacheSettings(next);
  state.settings = next;
  return next;
}

export const partnerName = (key) => state.settings.partners[key] || key || "–";
export const me = () => (state.session ? state.session.partner : null);

export function itemLabel(item) {
  const type = state.settings.productTypes.find((t) => t.key === item.product_type);
  const parts = [item.brand, type ? type.label : ""].filter(Boolean);
  return parts.length ? dedupeWords(parts.join(" ")) : "Neues Listing";
}

/* ---------------- KI ---------------- */

export const aiAvailable = () => Boolean(remote);

export function analyzePhotos(blobs, { onRetry } = {}) {
  if (!remote) return Promise.reject(new Error("KI-Erkennung braucht eine Supabase-Verbindung."));
  return analyzeImages(remote.analyze, blobs, state.settings.productTypes, { onRetry });
}

/* ---------------- Eigene Hintergründe (z. B. Hectors Boden) ---------------- */

export const customBackgrounds = () =>
  Array.isArray(state.settings.backgrounds) ? state.settings.backgrounds : [];

export async function addCustomBackground(blob, name) {
  const id = uuid();
  let path;
  if (remote) {
    path = await remote.uploadPhoto(blob);
  } else {
    path = `local:${id}`;
    await db.putBlob(path, blob);
  }
  const bg = { id, name: (name || "Eigener Boden").slice(0, 40), path };
  await saveSettings({ backgrounds: [...customBackgrounds(), bg] });
  return bg;
}

export async function removeCustomBackground(id) {
  const bg = customBackgrounds().find((b) => b.id === id);
  await saveSettings({ backgrounds: customBackgrounds().filter((b) => b.id !== id) });
  if (!bg) return;
  if (bg.path.startsWith("local:")) await db.deleteBlob(bg.path).catch(() => {});
  else if (remote) await remote.removePhotos([bg.path]).catch(() => {});
}

export async function photoBlob(path) {
  if (String(path).startsWith("local:")) {
    const blob = await db.getBlob(path);
    if (!blob) throw new Error("Foto nicht gefunden.");
    return blob;
  }
  if (!remote) throw new Error("Foto nicht verfügbar.");
  return remote.photoBlob(path);
}

export const photoUrls = (paths) => (remote ? remote.photoUrls(paths) : Promise.resolve({}));

/* ---------------- Listings (nur auf diesem Gerät) ---------------- */

const nowIso = () => new Date().toISOString();

export async function listListings() {
  const rows = await db.allListings();
  return rows.sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
}

export const getListing = (id) => db.getListing(id);

export async function createListing(photos = []) {
  const d = state.settings.defaults;
  const row = {
    id: uuid(),
    created_at: nowIso(),
    updated_at: nowIso(),
    status: "draft",
    product_type: "",
    brand: "",
    size: "",
    color: "",
    cut: d.cut,
    length: d.length,
    condition: d.condition,
    title: "",
    description: "",
    title_auto: true,
    desc_auto: true,
    price: null,
    photos,
    ai_done: false,
    online_at: null,
  };
  await db.putListing(row);
  return row;
}

export async function saveListing(row) {
  const next = { ...row, updated_at: nowIso() };
  await db.putListing(next);
  return next;
}

export const deleteListing = (id) => db.deleteListing(id);

/** Leer = noch nichts eingegeben (z. B. „Neu“ getippt und wieder zurück). */
export const isEmptyListing = (l) =>
  !l.photos.length && !l.brand && !l.product_type && !l.size && !l.color && (l.price === null || l.price === undefined);
