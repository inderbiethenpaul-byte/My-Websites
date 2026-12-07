/**
 * Standard-Einstellungen. Alles hier lässt sich in der App unter
 * "Einstellungen" ändern; gespeicherte Werte überschreiben diese Vorgaben.
 */

export const STATUSES = {
  stock: { label: "Im Lager", tone: "neutral" },
  draft: { label: "Entwurf", tone: "info" },
  online: { label: "Online", tone: "accent" },
  sold: { label: "Verkauft", tone: "success" },
};

export const PLATFORMS = ["Vinted", "eBay", "Kleinanzeigen", "Etsy", "Depop", "Privat / Meetup", "Sonstiges"];

/** Partner-Schlüssel "split" = Betrag wurde direkt 50/50 geteilt (zählt nicht für den Ausgleich). */
export const SPLIT = "split";

export const CONDITIONS = [
  "Neu mit Etikett",
  "Neu ohne Etikett",
  "sehr gut",
  "gut",
  "zufriedenstellend",
];

const DEFAULT_TEMPLATE = `Marke: {marke}
Schnitt: {schnitt}
Farbe: {farbe}
Größe: {groesse}
Länge: {laenge}
Zustand: {zustand}

✨Special Deal:
❗️5% Rabatt bei Follow❗️

📦 Versand spätestens am nächsten Tag, sorgfältig verpackt. Fragen immer willkommen

Ich gehe sehr sorgfältig mit meinen Sachen um
- {produkt} wurde gut behandelt und kommt aus einem gepflegten Haushalt.

📍Meetup möglich
 ❗️Privatverkauf, keine Garantie oder Rücknahme

{hashtags}`;

const GENERAL_HASHTAGS =
  "#vinted #designer #luxury #premium #highfashion #streetwear #fashion #trendy #rare #exclusive #vintage #archive #aesthetic #outfit #style #fashionista #musthave #hype #quality #branded #statementpiece #oldmoney #y2k #retro #unisex #casualwear #fashionstyle #designerwear #preloved #secondhand #oversized #fit #drip #streetstyle #designerclothes #luxurystyle #highendfashion #fashionfinds #clothing #clothes #brand #stylish #cool #modern #basic #minimalistic #chic #classy";

export const DEFAULT_SETTINGS = {
  partners: { a: "Paul", b: "Hector" },
  defaultAccount: "a",
  currency: "EUR",
  staleDays: 30,
  monthlyGoal: 300,
  sound: true,
  defaults: {
    cut: "Gerade",
    length: "siehe Bildern",
    condition: "sehr gut",
  },
  titleTemplate: "{marke} {produktart} {schnitt} {farbe} Gr. {groesse}",
  descriptionTemplate: DEFAULT_TEMPLATE,
  generalHashtags: GENERAL_HASHTAGS,
  productTypes: [
    {
      key: "jeans",
      label: "Jeans",
      article: "die",
      hashtags: "#pants #jeans #trousers #baggy #wideleg #straightfit",
    },
    {
      key: "jacke",
      label: "Jacke",
      article: "die",
      hashtags: "#jacket #jacke #outerwear #coat #layering",
    },
    {
      key: "pullover",
      label: "Pullover",
      article: "der",
      hashtags: "#pullover #hoodie #sweater #sweatshirt #knit #cozy",
    },
    {
      key: "tshirt",
      label: "T-Shirt",
      article: "das",
      hashtags: "#tshirt #tee #shirt #top #graphictee",
    },
  ],
  priceList: [
    { brand: "G-Star", type: "jeans", price: 42 },
    { brand: "Nudie Jeans", type: "jeans", price: 45 },
    { brand: "Ralph Lauren", type: "pullover", price: 50 },
  ],
};

/** Gespeicherte Einstellungen mit den Vorgaben zusammenführen. */
export function withDefaults(stored = {}) {
  const s = stored || {};
  return {
    ...DEFAULT_SETTINGS,
    ...s,
    partners: { ...DEFAULT_SETTINGS.partners, ...(s.partners || {}) },
    defaults: { ...DEFAULT_SETTINGS.defaults, ...(s.defaults || {}) },
    productTypes: Array.isArray(s.productTypes) && s.productTypes.length
      ? s.productTypes
      : DEFAULT_SETTINGS.productTypes,
    priceList: Array.isArray(s.priceList) ? s.priceList : DEFAULT_SETTINGS.priceList,
  };
}
