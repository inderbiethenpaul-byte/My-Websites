/** Wiederverwendbare Bausteine für mehrere Ansichten. */
import { bgDialog } from "./bg-dialog.js";
import { html, raw, mount, $$ } from "../lib/html.js";
import { icon } from "../lib/icons.js";
import { money, itemNumber } from "../lib/format.js";
import { STATUSES } from "../lib/defaults.js";
import { compressImage, isImage } from "../lib/images.js";
import { itemProfit } from "../lib/calc.js";
import * as store from "../data/store.js";
import { errorToast } from "../lib/ui.js";

export function pageHeader({ title, subtitle = "", actions = "", back = "" }) {
  return html`<header class="page-head">
    <div class="page-head__text">
      ${back ? html`<a class="back-link" href="${back}">${icon("back")} Zurück</a>` : ""}
      <h1 class="page-title">${title}</h1>
      ${subtitle ? html`<p class="page-subtitle">${subtitle}</p>` : ""}
    </div>
    ${actions ? html`<div class="page-head__actions">${actions}</div>` : ""}
  </header>`;
}

export function statusBadge(status) {
  const s = STATUSES[status] || { label: status, tone: "neutral" };
  return html`<span class="badge badge--${s.tone}">${s.label}</span>`;
}

export function photoImg(path, alt = "", cls = "") {
  return path
    ? html`<img class="${cls}" data-photo="${path}" alt="${alt}" loading="lazy" decoding="async" />`
    : html`<div class="${cls} photo-empty">${icon("image")}</div>`;
}

/** Lädt die (privaten) Foto-Links für alle <img data-photo> im Bereich. */
export async function hydratePhotos(root) {
  const imgs = $$("img[data-photo]", root);
  if (!imgs.length) return;
  try {
    const urls = await store.photoUrls([...new Set(imgs.map((i) => i.dataset.photo))]);
    for (const img of imgs) {
      const url = urls[img.dataset.photo];
      if (url) {
        img.addEventListener("load", () => img.classList.add("is-loaded"), { once: true });
        img.src = url;
      }
    }
  } catch (err) {
    console.error(err);
  }
}

export function itemCard(item) {
  const profit = itemProfit(item);
  const label = store.itemLabel(item);
  const priceText =
    item.status === "sold"
      ? money(item.sale_price)
      : item.price !== null && item.price !== undefined
        ? money(item.price)
        : "Kein Preis";
  return html`<a class="item-card" href="#/items/${item.id}">
    <div class="item-card__media">
      ${photoImg(item.photos && item.photos[0], label, "item-card__img")}
      <span class="item-card__num">${itemNumber(item.number)}</span>
    </div>
    <div class="item-card__body">
      <div class="item-card__row">
        <span class="item-card__title">${label}</span>
        ${statusBadge(item.status)}
      </div>
      <div class="item-card__meta">${[item.size && `Gr. ${item.size}`, item.color].filter(Boolean).join(" · ") || " "}</div>
      <div class="item-card__row item-card__prices">
        <span class="item-card__price">${priceText}</span>
        ${profit !== null
          ? html`<span class="${profit >= 0 ? "pos" : "neg"}">${profit >= 0 ? "+" : ""}${money(profit)}</span>`
          : html`<span class="muted">EK ${money(item.cost)}</span>`}
      </div>
    </div>
  </a>`;
}

export function emptyState({ iconName = "box", title, text = "", action = "" }) {
  return html`<div class="empty">
    <div class="empty__icon">${icon(iconName)}</div>
    <h3>${title}</h3>
    ${text ? html`<p class="muted">${text}</p>` : ""}
    ${action}
  </div>`;
}

export function partnerOptions(selected) {
  return ["a", "b"].map(
    (k) => html`<option value="${k}" ${raw(k === selected ? "selected" : "")}>${store.partnerName(k)}</option>`
  );
}

/** Umschalter Paul | Hector (optional | Schon geteilt). */
export function segmented(name, selected, { split = false } = {}) {
  const keys = split ? ["a", "b", "split"] : ["a", "b"];
  return html`<div class="segmented" role="radiogroup">
    ${keys.map(
      (k) => html`<label class="segmented__opt">
        <input type="radio" name="${name}" value="${k}" ${raw(k === selected ? "checked" : "")} />
        <span>${store.partnerName(k)}</span>
      </label>`
    )}
  </div>`;
}

export function typeOptions(selected) {
  return [
    html`<option value="">Bitte wählen</option>`,
    ...store.state.settings.productTypes.map(
      (t) => html`<option value="${t.key}" ${raw(t.key === selected ? "selected" : "")}>${t.label}</option>`
    ),
  ];
}

/**
 * Foto-Auswahl für neue Fotos (noch nicht hochgeladen).
 * Bilder werden direkt beim Auswählen verkleinert.
 * Gibt { getBlobs(), clear() } zurück.
 * initial: bereits vorhandene Fotos (Blobs). onUpdate: wird bei JEDER Änderung
 * aufgerufen (auch Reihenfolge und Hintergrund), onChange nur bei Anzahl-Änderungen.
 */
export function photoPicker(container, { onChange, onUpdate, compact = false, initial = [] } = {}) {
  let entries = initial.map((blob) => ({ blob, url: URL.createObjectURL(blob) })); // { blob, url }
  const changed = () => onUpdate && onUpdate(entries.map((e) => e.blob));

  function render() {
    mount(
      container,
      html`<div class="photo-picker ${compact ? "photo-picker--compact" : ""}">
        ${entries.map(
          (e, i) => html`<div class="photo-thumb">
            <img src="${e.url}" alt="Foto ${i + 1}" />
            ${i === 0 ? html`<span class="photo-thumb__badge">Titelbild</span>` : ""}
            <div class="photo-thumb__tools">
              ${i > 0 ? html`<button type="button" class="icon-btn icon-btn--sm" data-first="${i}" title="Als Titelbild" aria-label="Als Titelbild">${icon("up")}</button>` : ""}
              <button type="button" class="icon-btn icon-btn--sm" data-bg="${i}" title="Hintergrund entfernen" aria-label="Hintergrund entfernen">${icon("wand")}</button>
              <button type="button" class="icon-btn icon-btn--sm" data-remove="${i}" title="Entfernen" aria-label="Foto entfernen">${icon("x")}</button>
            </div>
          </div>`
        )}
        ${entries.length > 1
          ? html`<button type="button" class="photo-all-bg" data-bg-all>${icon("wand")}<span>Hintergrund für alle</span></button>`
          : ""}
        <label class="photo-add">
          <input type="file" accept="image/*" multiple hidden />
          ${icon("camera")}
          <span>${entries.length ? "Weitere Fotos" : "Fotos hinzufügen"}</span>
        </label>
      </div>`
    );
    container.querySelector("input[type=file]").addEventListener("change", async (e) => {
      const files = [...e.target.files].filter(isImage);
      const label = container.querySelector(".photo-add span");
      if (label) label.textContent = "Wird verarbeitet …";
      try {
        for (const file of files) {
          const blob = await compressImage(file);
          entries.push({ blob, url: URL.createObjectURL(blob) });
        }
      } catch (err) {
        errorToast(err);
      }
      render();
      changed();
      onChange && onChange(entries.length);
    });
    container.querySelectorAll("[data-remove]").forEach((b) =>
      b.addEventListener("click", () => {
        const [e] = entries.splice(Number(b.dataset.remove), 1);
        URL.revokeObjectURL(e.url);
        render();
        changed();
        onChange && onChange(entries.length);
      })
    );
    container.querySelectorAll("[data-bg]").forEach((b) =>
      b.addEventListener("click", async () => {
        const i = Number(b.dataset.bg);
        const res = await bgDialog([entries[i].blob]);
        if (!res) return;
        const fresh = { blob: res.blobs[0], url: URL.createObjectURL(res.blobs[0]) };
        if (res.mode === "replace") {
          URL.revokeObjectURL(entries[i].url);
          entries[i] = fresh;
        } else {
          entries.splice(i + 1, 0, fresh);
        }
        render();
        changed();
      })
    );
    const allBtn = container.querySelector("[data-bg-all]");
    if (allBtn) {
      allBtn.addEventListener("click", async () => {
        const res = await bgDialog(entries.map((e) => e.blob));
        if (!res) return;
        const fresh = res.blobs.map((blob) => ({ blob, url: URL.createObjectURL(blob) }));
        if (res.mode === "replace") {
          entries.forEach((e) => URL.revokeObjectURL(e.url));
          entries = fresh;
        } else {
          entries = [...entries, ...fresh];
        }
        render();
        changed();
      });
    }
    container.querySelectorAll("[data-first]").forEach((b) =>
      b.addEventListener("click", () => {
        const [e] = entries.splice(Number(b.dataset.first), 1);
        entries.unshift(e);
        render();
        changed();
      })
    );
  }

  render();
  return {
    getBlobs: () => entries.map((e) => e.blob),
    clear() {
      entries.forEach((e) => URL.revokeObjectURL(e.url));
      entries = [];
      render();
    },
    /** Objekt-URLs freigeben, wenn die Ansicht verlassen wird. */
    dispose() {
      entries.forEach((e) => URL.revokeObjectURL(e.url));
    },
  };
}

/** Liest alle Felder eines Formulars als Objekt. */
export function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}
