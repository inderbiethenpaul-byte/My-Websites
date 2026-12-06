/** Erzeugt Titel und Beschreibung aus den Vorlagen in den Einstellungen. */

export function findType(settings, key) {
  return settings.productTypes.find((t) => t.key === key) || null;
}

function fill(template, values) {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match
  );
}

function placeholderValues(item, settings) {
  const type = findType(settings, item.product_type);
  const label = type ? type.label : "";
  const hashtags = [settings.generalHashtags, type ? type.hashtags : ""]
    .map((s) => String(s || "").trim())
    .filter(Boolean)
    .join(" ");
  return {
    marke: item.brand || "",
    schnitt: item.cut || "",
    farbe: item.color || "",
    groesse: item.size || "",
    laenge: item.length || "",
    zustand: item.condition || "",
    produktart: label,
    produkt: type ? `${type.article} ${label}` : "der Artikel",
    hashtags,
  };
}

export function buildTitle(item, settings) {
  const values = placeholderValues(item, settings);
  let title = fill(settings.titleTemplate, values);
  // "Gr. " ohne Größe entfernen, doppelte Leerzeichen glätten
  if (!item.size) title = title.replace(/\bGr\.\s*$/, "");
  return dedupeWords(title.replace(/\s+/g, " ").trim());
}

/** "Nudie Jeans Jeans" → "Nudie Jeans" */
export function dedupeWords(text) {
  return text.replace(/(^|\s)(\S+)(\s+\2)+(?=\s|$)/giu, "$1$2");
}

export function buildDescription(item, settings) {
  return fill(settings.descriptionTemplate, placeholderValues(item, settings)).trim();
}

export const PLACEHOLDERS = [
  ["{marke}", "Marke"],
  ["{schnitt}", "Schnitt"],
  ["{farbe}", "Farbe"],
  ["{groesse}", "Größe"],
  ["{laenge}", "Länge"],
  ["{zustand}", "Zustand"],
  ["{produktart}", "z. B. Jeans"],
  ["{produkt}", "z. B. die Jeans"],
  ["{hashtags}", "Allgemeine + passende Hashtags"],
];
