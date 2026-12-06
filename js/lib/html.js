/**
 * Kleiner, sicherer HTML-Baukasten.
 *
 * html`<p>${text}</p>` maskiert alle eingesetzten Werte automatisch.
 * Verschachtelte html`...`-Ergebnisse und Arrays davon werden unverändert übernommen.
 */

class SafeHtml {
  constructor(value) {
    this.value = value;
  }
  toString() {
    return this.value;
  }
}

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ESCAPES[ch]);
}

function render(value) {
  if (value instanceof SafeHtml) return value.value;
  if (Array.isArray(value)) return value.map(render).join("");
  if (value === null || value === undefined || value === false) return "";
  return escapeHtml(value);
}

export function html(strings, ...values) {
  let out = strings[0];
  values.forEach((value, i) => {
    out += render(value) + strings[i + 1];
  });
  return new SafeHtml(out);
}

/** Bereits geprüftes HTML (z. B. Icons) ohne Maskierung einsetzen. */
export function raw(value) {
  return new SafeHtml(String(value));
}

/** Setzt das HTML eines Elements. */
export function mount(el, content) {
  el.innerHTML = render(content);
  return el;
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
