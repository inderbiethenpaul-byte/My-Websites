/** Formatierung von Geld, Zahlen und Datum (deutsch). */

const moneyFormatters = new Map();

export function money(value, currency = "EUR") {
  if (!moneyFormatters.has(currency)) {
    moneyFormatters.set(
      currency,
      new Intl.NumberFormat("de-DE", { style: "currency", currency })
    );
  }
  return moneyFormatters.get(currency).format(Number(value) || 0);
}

/** Wandelt eine Eingabe wie "12,50" oder "12.5" in eine Zahl um. Leer → null. */
export function parseAmount(input) {
  if (input === null || input === undefined) return null;
  const text = String(input).trim().replace(/\s|€/g, "");
  if (text === "") return null;
  // "1.234,56" → "1234.56"; "12,5" → "12.5"
  const normalized = text.includes(",")
    ? text.replace(/\./g, "").replace(",", ".")
    : text;
  const n = Number(normalized);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

/** Zahl für Eingabefelder: 12.5 → "12,50" */
export function amountInput(value) {
  if (value === null || value === undefined || value === "") return "";
  return Number(value).toFixed(2).replace(".", ",");
}

const dateFormatter = new Intl.DateTimeFormat("de-DE", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export function date(value) {
  if (!value) return "–";
  const d = typeof value === "string" && value.length === 10 ? new Date(value + "T12:00:00") : new Date(value);
  return Number.isNaN(d.getTime()) ? "–" : dateFormatter.format(d);
}

/** Heutiges Datum als YYYY-MM-DD (lokale Zeit). */
export function today() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function monthKey(value) {
  return String(value || "").slice(0, 7);
}

export function monthLabel(key) {
  const [y, m] = key.split("-").map(Number);
  return new Intl.DateTimeFormat("de-DE", { month: "long", year: "numeric" }).format(
    new Date(y, m - 1, 1)
  );
}

export function relativeTime(value) {
  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return "gerade eben";
  if (minutes < 60) return `vor ${minutes} Min.`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `vor ${hours} Std.`;
  const days = Math.round(hours / 24);
  if (days === 1) return "gestern";
  if (days < 30) return `vor ${days} Tagen`;
  return date(value);
}

export function itemNumber(n) {
  return n ? `#${String(n).padStart(3, "0")}` : "#—";
}
