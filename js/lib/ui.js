/** Kleine UI-Helfer: Hinweise (Toasts), Dialoge, Kopieren, Teilen. */
import { html, mount, $ } from "./html.js";
import { icon } from "./icons.js";

export function toast(message, tone = "default") {
  let host = $("#toasts");
  if (!host) {
    host = document.createElement("div");
    host.id = "toasts";
    host.setAttribute("role", "status");
    host.setAttribute("aria-live", "polite");
    document.body.append(host);
  }
  const el = document.createElement("div");
  el.className = `toast toast--${tone}`;
  el.textContent = message;
  host.append(el);
  requestAnimationFrame(() => el.classList.add("is-in"));
  setTimeout(() => {
    el.classList.remove("is-in");
    setTimeout(() => el.remove(), 300);
  }, 2600);
}

export function errorToast(err) {
  console.error(err);
  toast(err && err.message ? err.message : "Etwas ist schiefgelaufen.", "danger");
}

/**
 * Öffnet einen Dialog. content: html`` – Buttons mit data-action="close"
 * schließen ihn. onMount(el, close) zum Verbinden von Ereignissen.
 * Gibt ein Promise zurück, das mit dem Wert von close(value) aufgelöst wird.
 */
export function openDialog({ title, content, onMount, wide = false }) {
  return new Promise((resolve) => {
    const dialog = document.createElement("dialog");
    dialog.className = `dialog ${wide ? "dialog--wide" : ""}`;
    mount(
      dialog,
      html`<div class="dialog__head">
          <h2 class="dialog__title">${title}</h2>
          <button class="icon-btn" data-action="close" aria-label="Schließen">${icon("x")}</button>
        </div>
        <div class="dialog__body">${content}</div>`
    );
    document.body.append(dialog);
    let result;
    const close = (value) => {
      result = value;
      dialog.close();
    };
    dialog.addEventListener("close", () => {
      dialog.remove();
      resolve(result);
    });
    dialog.addEventListener("click", (e) => {
      if (e.target === dialog) close();
      if (e.target.closest('[data-action="close"]')) close();
    });
    dialog.showModal();
    if (onMount) onMount(dialog, close);
  });
}

export function confirmDialog({ title, message, confirmLabel = "Bestätigen", danger = false }) {
  return openDialog({
    title,
    content: html`<p class="muted">${message}</p>
      <div class="dialog__actions">
        <button class="btn btn--ghost" data-action="close">Abbrechen</button>
        <button class="btn ${danger ? "btn--danger" : "btn--primary"}" data-confirm>${confirmLabel}</button>
      </div>`,
    onMount(el, close) {
      el.querySelector("[data-confirm]").addEventListener("click", () => close(true));
    },
  }).then(Boolean);
}

export async function copyText(text, label = "Text") {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.append(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
  toast(`${label} kopiert`, "success");
}

/** Sperrt einen Button während einer Aktion und zeigt einen Lade-Zustand. */
export async function busy(button, fn) {
  if (!button) return fn();
  button.disabled = true;
  button.classList.add("is-busy");
  try {
    return await fn();
  } finally {
    button.disabled = false;
    button.classList.remove("is-busy");
  }
}
