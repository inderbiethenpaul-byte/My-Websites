/**
 * Zentraler Zustand der App und alle Aktionen, die Daten verändern.
 * Ansichten lesen aus store.state und rufen nur die Funktionen hier auf.
 */

import { uuid } from "../lib/uuid.js";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "../config.js";
import { createLocalBackend } from "./local-backend.js";
import { createSupabaseBackend } from "./supabase-backend.js";
import { withDefaults } from "../lib/defaults.js";
import { splitEvenly } from "../lib/calc.js";
import { today } from "../lib/format.js";
import { dedupeWords } from "../lib/template.js";
import { toAiImage } from "../lib/images.js";

const backend =
  SUPABASE_URL && SUPABASE_ANON_KEY
    ? createSupabaseBackend({ url: SUPABASE_URL, anonKey: SUPABASE_ANON_KEY })
    : createLocalBackend();

const listeners = new Set();

export const state = {
  mode: backend.mode,
  session: null, // { partner: "a" | "b", email? }
  settings: withDefaults({}),
  purchases: [],
  items: [],
  settlements: [],
  activity: [],
};

function emit() {
  for (const fn of listeners) fn(state);
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const byNewest = (a, b) => String(b.created_at).localeCompare(String(a.created_at));

/* ------------------------------------------------------------------------ */
/* Sitzung                                                                  */
/* ------------------------------------------------------------------------ */

export async function init() {
  state.session = await backend.init();
  if (state.session) await refresh();
  return state.session;
}

export async function signIn(credentials) {
  state.session = await backend.signIn(credentials);
  await refresh();
  return state.session;
}

export async function signOut() {
  await backend.signOut();
  state.session = null;
  state.purchases = [];
  state.items = [];
  state.settlements = [];
  state.activity = [];
  emit();
}

export async function refresh() {
  const data = await backend.loadAll();
  state.settings = withDefaults(data.settings);
  state.purchases = data.purchases.sort(byNewest);
  state.items = data.items.sort(byNewest);
  state.settlements = data.settlements.sort(byNewest);
  state.activity = data.activity.sort(byNewest).slice(0, 50);
  emit();
}

export const me = () => (state.session ? state.session.partner : null);
export const partnerName = (key) =>
  key === "split" ? "Schon geteilt" : state.settings.partners[key] || key || "–";
export const otherPartner = (key) => (key === "a" ? "b" : "a");

/* ------------------------------------------------------------------------ */
/* Hilfen                                                                   */
/* ------------------------------------------------------------------------ */

async function log(action, text, itemId = null) {
  try {
    const row = await backend.insert("activity", {
      actor: me(),
      action,
      text,
      item_id: itemId,
    });
    state.activity = [row, ...state.activity].slice(0, 50);
  } catch {
    /* Aktivitäten sind nur Komfort – Fehler hier dürfen nichts blockieren. */
  }
}

function replaceIn(list, row) {
  const i = list.findIndex((r) => r.id === row.id);
  if (i >= 0) list[i] = row;
  else list.unshift(row);
}

export const getItem = (id) => state.items.find((it) => it.id === id) || null;
export const getPurchase = (id) => state.purchases.find((p) => p.id === id) || null;
export const itemsOfPurchase = (purchaseId) =>
  state.items.filter((it) => it.purchase_id === purchaseId).sort((a, b) => a.number - b.number);

export function itemLabel(item) {
  const type = state.settings.productTypes.find((t) => t.key === item.product_type);
  const parts = [item.brand, type ? type.label : ""].filter(Boolean);
  return parts.length ? dedupeWords(parts.join(" ")) : "Neuer Artikel";
}

export async function uploadPhotos(blobs) {
  const paths = [];
  for (const blob of blobs) paths.push(await backend.uploadPhoto(blob));
  return paths;
}

export const photoUrls = (paths) => backend.photoUrls(paths);

/* Eigene Hintergründe (z. B. Hectors Boden) – gemeinsam in den Einstellungen */
export const customBackgrounds = () => (Array.isArray(state.settings.backgrounds) ? state.settings.backgrounds : []);

export async function addCustomBackground(blob, name) {
  const [path] = await uploadPhotos([blob]);
  const bg = { id: uuid(), name: (name || "Eigener Boden").slice(0, 40), path };
  await saveSettings({ backgrounds: [...customBackgrounds(), bg] });
  return bg;
}

export async function removeCustomBackground(id) {
  const bg = customBackgrounds().find((b) => b.id === id);
  await saveSettings({ backgrounds: customBackgrounds().filter((b) => b.id !== id) });
  if (bg) await backend.removePhotos([bg.path]).catch(() => {});
}

/**
 * KI-Erkennung: Fotos (Blobs) → { product_type, brand, color, size, confidence, notes }.
 * Höchstens 4 Fotos, vorher verkleinert.
 */
/** Überlastung bei Google (kein echter Fehler) → kurz warten und erneut versuchen. */
const isBusyError = (err) =>
  /high demand|overloaded|unavailable|try again later|503|500|502|504|resource has been exhausted/i.test(
    String((err && err.message) || err)
  );

export async function analyzePhotos(blobs, { onRetry } = {}) {
  if (!blobs.length) throw new Error("Bitte zuerst Fotos hinzufügen.");
  const images = [];
  for (const b of blobs.slice(0, 4)) images.push(await toAiImage(b));
  const types = state.settings.productTypes.map((t) => ({ key: t.key, label: t.label }));
  const waits = [3, 8, 15];
  let result;
  for (let attempt = 0; ; attempt++) {
    try {
      result = await backend.analyze({ images, types });
      break;
    } catch (err) {
      if (!isBusyError(err) || attempt >= waits.length) {
        if (isBusyError(err)) {
          throw new Error("Googles KI ist gerade überlastet. Versuch es in ein paar Minuten nochmal – deine Fotos bleiben drin.");
        }
        throw err;
      }
      if (onRetry) onRetry(attempt + 1, waits[attempt]);
      await new Promise((r) => setTimeout(r, waits[attempt] * 1000));
    }
  }
  const known = new Set(types.map((t) => t.key));
  return {
    product_type: known.has(result.product_type) ? result.product_type : "",
    brand: String(result.brand || "").trim(),
    color: String(result.color || "").trim(),
    size: String(result.size || "").trim(),
    confidence: result.confidence || "",
    notes: String(result.notes || "").trim(),
  };
}

export const aiAvailable = () => backend.mode === "supabase";
export const photoBlob = (path) => backend.photoBlob(path);

/* ------------------------------------------------------------------------ */
/* Einkäufe                                                                 */
/* ------------------------------------------------------------------------ */

const ITEM_FIELDS = [
  "product_type", "brand", "size", "color", "cut", "length", "condition",
  "title", "description", "price", "vinted_account", "notes", "status",
];

function pickItemFields(src) {
  const out = {};
  for (const k of ITEM_FIELDS) if (src[k] !== undefined) out[k] = src[k];
  return out;
}

/**
 * Legt einen Einkauf mit einem oder mehreren Artikeln an.
 * entries: [{ cost?, photos: Blob[], ...Artikelfelder }]
 * Ohne eigene Kosten wird der Gesamtpreis gleichmäßig verteilt.
 */
export async function createPurchase({ purchased_at, source, total_price, paid_by, notes }, entries) {
  const purchase = await backend.insert("purchases", {
    purchased_at: purchased_at || today(),
    source: source || "",
    total_price: Number(total_price) || 0,
    paid_by,
    notes: notes || "",
    created_by: me(),
  });
  state.purchases.unshift(purchase);

  const even = splitEvenly(purchase.total_price, entries.length);
  const created = [];
  for (const [i, entry] of entries.entries()) {
    const photos = await uploadPhotos(entry.photos || []);
    const item = await backend.insert("items", {
      ...pickItemFields(entry),
      status: entry.status || "stock",
      vinted_account: entry.vinted_account || state.settings.defaultAccount,
      purchase_id: purchase.id,
      cost: entry.cost !== undefined && entry.cost !== null ? entry.cost : even[i],
      photos,
      created_by: me(),
    });
    state.items.unshift(item);
    created.push(item);
  }

  const n = entries.length;
  await log(
    "purchase",
    n === 1 ? "hat einen Einkauf erfasst" : `hat einen Einkauf mit ${n} Artikeln erfasst`,
    n === 1 ? created[0].id : null
  );
  emit();
  return { purchase, items: created };
}

export async function updatePurchase(id, patch) {
  const row = await backend.update("purchases", id, patch);
  replaceIn(state.purchases, row);
  emit();
  return row;
}

/** Löscht einen Einkauf. Mit withItems werden auch seine Artikel samt Fotos gelöscht. */
export async function deletePurchase(id, { withItems = false } = {}) {
  const items = itemsOfPurchase(id);
  if (withItems) {
    for (const it of items) await deleteItemOnly(it);
  }
  await backend.remove("purchases", id);
  state.purchases = state.purchases.filter((p) => p.id !== id);
  if (!withItems) {
    for (const it of items) it.purchase_id = null;
  }
  emit();
}

/** Teilt den Gesamtpreis eines Einkaufs neu auf seine Artikel auf. */
export async function setItemCosts(costsById) {
  for (const [id, cost] of Object.entries(costsById)) {
    const row = await backend.update("items", id, { cost });
    replaceIn(state.items, row);
  }
  emit();
}

/* ------------------------------------------------------------------------ */
/* Artikel                                                                  */
/* ------------------------------------------------------------------------ */

export async function updateItem(id, patch) {
  const before = getItem(id);
  const row = await backend.update("items", id, patch);
  replaceIn(state.items, row);

  // Einzelkauf: Einkaufspreis des Artikels = Preis des Einkaufs
  if (patch.cost !== undefined && row.purchase_id) {
    const siblings = itemsOfPurchase(row.purchase_id);
    const purchase = getPurchase(row.purchase_id);
    if (siblings.length === 1 && purchase && Number(purchase.total_price) !== Number(row.cost)) {
      replaceIn(state.purchases, await backend.update("purchases", purchase.id, { total_price: row.cost }));
    }
  }
  if (before && before.status !== row.status && row.status === "draft") {
    await log("draft", `hat ${itemLabel(row)} als Entwurf gespeichert`, row.id);
  }
  emit();
  return row;
}

export async function addItemPhotos(id, blobs) {
  const item = getItem(id);
  const paths = await uploadPhotos(blobs);
  return updateItem(id, { photos: [...(item.photos || []), ...paths] });
}

export async function removeItemPhoto(id, path) {
  const item = getItem(id);
  await updateItem(id, { photos: (item.photos || []).filter((p) => p !== path) });
  await backend.removePhotos([path]).catch(() => {});
}

/** Ersetzt ein Foto (z. B. nach dem Freistellen) an derselben Stelle. */
export async function replaceItemPhoto(id, oldPath, blob) {
  const item = getItem(id);
  const [newPath] = await uploadPhotos([blob]);
  await updateItem(id, { photos: (item.photos || []).map((p) => (p === oldPath ? newPath : p)) });
  await backend.removePhotos([oldPath]).catch(() => {});
  return newPath;
}

export async function setItemPhotos(id, photos) {
  return updateItem(id, { photos });
}

async function deleteItemOnly(item) {
  await backend.remove("items", item.id);
  state.items = state.items.filter((it) => it.id !== item.id);
  if (item.photos && item.photos.length) await backend.removePhotos(item.photos).catch(() => {});
}

/**
 * Löscht einen Artikel. War er der einzige Artikel seines Einkaufs,
 * wird der Einkauf mitgelöscht (sonst bliebe ein leerer Einkauf übrig).
 */
export async function deleteItem(id) {
  const item = getItem(id);
  if (!item) return;
  const purchaseId = item.purchase_id;
  await deleteItemOnly(item);
  if (purchaseId && itemsOfPurchase(purchaseId).length === 0) {
    await backend.remove("purchases", purchaseId);
    state.purchases = state.purchases.filter((p) => p.id !== purchaseId);
  }
  await log("delete", `hat ${itemLabel(item)} gelöscht`);
  emit();
}

export async function markOnline(id) {
  const row = await updateItem(id, { status: "online", listed_at: new Date().toISOString() });
  await log("online", `hat ${itemLabel(row)} auf Vinted eingestellt`, id);
  emit();
  return row;
}

export async function markSold(id, { sale_price, sold_at, received_by, extra_costs, platform }) {
  const row = await updateItem(id, {
    status: "sold",
    sale_price,
    sold_at: sold_at || today(),
    received_by,
    extra_costs: extra_costs || 0,
    platform: platform || "Vinted",
    shipped_at: null,
  });
  await log("sold", `hat ${itemLabel(row)} als verkauft markiert`, id);
  emit();
  return row;
}

export async function markShipped(id, shipped = true) {
  const row = await updateItem(id, { shipped_at: shipped ? new Date().toISOString() : null });
  if (shipped) await log("shipped", `hat ${itemLabel(row)} versendet`, id);
  emit();
  return row;
}

/** Ladenhüter: Preis angepasst (oder bewusst gelassen) – Erinnerung startet neu. */
export async function priceChecked(id, newPrice = null) {
  const patch = { price_checked_at: new Date().toISOString() };
  if (newPrice !== null) patch.price = newPrice;
  const row = await updateItem(id, patch);
  if (newPrice !== null) await log("price", `hat den Preis von ${itemLabel(row)} angepasst`, id);
  emit();
  return row;
}

export async function undoSold(id) {
  const row = await updateItem(id, {
    status: "online",
    sale_price: null,
    sold_at: null,
    received_by: null,
    extra_costs: 0,
  });
  await log("unsold", `hat den Verkauf von ${itemLabel(row)} rückgängig gemacht`, id);
  emit();
  return row;
}

/* ------------------------------------------------------------------------ */
/* Ausgleich                                                                */
/* ------------------------------------------------------------------------ */

export async function addSettlement({ from_partner, to_partner, amount, settled_at, note }) {
  const row = await backend.insert("settlements", {
    from_partner,
    to_partner,
    amount,
    settled_at: settled_at || today(),
    note: note || "",
    created_by: me(),
  });
  state.settlements.unshift(row);
  await log("settlement", `hat einen Ausgleich eingetragen`);
  emit();
  return row;
}

export async function deleteSettlement(id) {
  await backend.remove("settlements", id);
  state.settlements = state.settlements.filter((s) => s.id !== id);
  emit();
}

/* ------------------------------------------------------------------------ */
/* Einstellungen                                                            */
/* ------------------------------------------------------------------------ */

export async function saveSettings(patch) {
  const next = withDefaults({ ...state.settings, ...patch });
  await backend.saveSettings(next);
  state.settings = next;
  emit();
  return next;
}
