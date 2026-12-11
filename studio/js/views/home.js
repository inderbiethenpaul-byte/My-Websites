/** Start: neues Listing aus Fotos + alle bisherigen Listings. */
import { html, mount, $ } from "../../../js/lib/html.js";
import { icon } from "../../../js/lib/icons.js";
import { money, relativeTime } from "../../../js/lib/format.js";
import { emptyState } from "../../../js/views/components.js";
import * as store from "../store.js";
import { startFromFiles } from "../actions.js";

const FILTERS = [
  ["draft", "Entwürfe"],
  ["online", "Online"],
];

let filter = "draft";

export async function homeView(root) {
  let listings = await store.listListings();
  // Leere Listings (z. B. „Neu“ getippt und wieder zurück) aufräumen
  for (const l of listings.filter(store.isEmptyListing)) await store.deleteListing(l.id);
  listings = listings.filter((l) => !store.isEmptyListing(l));

  const counts = Object.fromEntries(FILTERS.map(([k]) => [k, listings.filter((l) => l.status === k).length]));
  if (!counts[filter] && counts.online && filter === "draft") filter = "online";
  const urls = [];
  const cover = (l) => {
    if (!l.photos.length) return "";
    const url = URL.createObjectURL(l.photos[0]);
    urls.push(url);
    return url;
  };

  function card(l) {
    const src = cover(l);
    const title = l.title || store.itemLabel(l);
    const meta = [l.size && `Gr. ${l.size}`, l.color].filter(Boolean).join(" · ");
    return html`<a class="item-card" href="#/l/${l.id}">
      <div class="item-card__media">
        ${src
          ? html`<img class="item-card__img" src="${src}" alt="" decoding="async" />`
          : html`<div class="item-card__img photo-empty">${icon("image")}</div>`}
        ${l.photos.length > 1 ? html`<span class="item-card__num">${icon("image")} ${l.photos.length}</span>` : ""}
      </div>
      <div class="item-card__body">
        <span class="item-card__title">${title}</span>
        <div class="item-card__meta">${meta || " "}</div>
        <div class="item-card__row item-card__prices">
          <span class="item-card__price">${l.price !== null && l.price !== undefined ? money(l.price) : html`<span class="muted">Kein Preis</span>`}</span>
          <span class="muted small studio-time">${relativeTime(l.updated_at)}</span>
        </div>
      </div>
    </a>`;
  }

  function renderList() {
    const shown = listings.filter((l) => l.status === filter);
    mount(
      $("#list", root),
      shown.length
        ? html`<div class="item-grid">${shown.map(card)}</div>`
        : emptyState({
            iconName: filter === "online" ? "send" : "image",
            title: filter === "online" ? "Noch nichts online" : "Keine offenen Entwürfe",
            text:
              filter === "online"
                ? "Sobald du ein Listing bei Vinted eingestellt und bestätigt hast, landet es hier."
                : "Wähl oben Fotos aus – den Rest macht die App.",
          })
    );
    root.querySelectorAll("[data-filter]").forEach((b) => b.classList.toggle("is-active", b.dataset.filter === filter));
  }

  mount(
    root,
    html`<section class="studio-hero">
        <div class="studio-hero__text">
          <h1 class="page-title">Neues Listing</h1>
          <p class="page-subtitle">Fotos auswählen – Marke, Größe, Titel und Beschreibung entstehen automatisch. Du prüfst nur noch und setzt den Preis.</p>
        </div>
        <label class="studio-drop" data-drop>
          <input type="file" accept="image/*" multiple hidden data-files />
          <span class="studio-drop__icon">${icon("camera")}</span>
          <span class="studio-drop__title">Fotos auswählen</span>
          <span class="studio-drop__sub">Vorderseite, Rückseite, Etikett – bis zu 20 Fotos</span>
        </label>
      </section>

      ${listings.length
        ? html`<div class="studio-list-head">
            <h2 class="panel__title">Deine Listings</h2>
            <div class="chips">
              ${FILTERS.map(
                ([k, label]) => html`<button class="chip" data-filter="${k}">${label} <span class="chip__count">${counts[k]}</span></button>`
              )}
            </div>
          </div>
          <div id="list"></div>`
        : ""}`
  );

  if (listings.length) {
    renderList();
    root.querySelectorAll("[data-filter]").forEach((b) =>
      b.addEventListener("click", () => {
        filter = b.dataset.filter;
        renderList();
      })
    );
  }

  const input = $("[data-files]", root);
  input.addEventListener("change", () => startFromFiles([...input.files], $("[data-drop]", root)));

  // Desktop: Fotos einfach auf die Fläche ziehen
  const drop = $("[data-drop]", root);
  drop.addEventListener("dragover", (e) => {
    e.preventDefault();
    drop.classList.add("is-over");
  });
  drop.addEventListener("dragleave", () => drop.classList.remove("is-over"));
  drop.addEventListener("drop", (e) => {
    e.preventDefault();
    drop.classList.remove("is-over");
    startFromFiles([...e.dataTransfer.files], drop);
  });

  return () => urls.forEach((u) => URL.revokeObjectURL(u));
}
