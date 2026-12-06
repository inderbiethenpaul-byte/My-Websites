/** Lager & Listings: alle Artikel mit Status-Filter und Suche. */
import { html, mount, $ } from "../lib/html.js";
import { icon } from "../lib/icons.js";
import { STATUSES } from "../lib/defaults.js";
import { itemNumber } from "../lib/format.js";
import * as store from "../data/store.js";
import { pageHeader, itemCard, hydratePhotos, emptyState } from "./components.js";

function queryParam(name) {
  const q = (location.hash.split("?")[1] || "");
  return new URLSearchParams(q).get(name);
}

export function itemsView(root) {
  let status = queryParam("status") || "active";
  let search = "";

  const filters = [
    ["active", "Nicht verkauft"],
    ["stock", STATUSES.stock.label],
    ["draft", STATUSES.draft.label],
    ["online", STATUSES.online.label],
    ["sold", STATUSES.sold.label],
    ["all", "Alle"],
  ];

  function filtered() {
    const q = search.trim().toLowerCase();
    return store.state.items.filter((it) => {
      if (status === "active" && it.status === "sold") return false;
      if (!["active", "all"].includes(status) && it.status !== status) return false;
      if (!q) return true;
      const hay = [
        itemNumber(it.number), String(it.number), it.brand, it.title, it.color, it.size,
        store.itemLabel(it), it.notes,
      ].join(" ").toLowerCase();
      return hay.includes(q);
    });
  }

  function count(key) {
    const items = store.state.items;
    if (key === "all") return items.length;
    if (key === "active") return items.filter((i) => i.status !== "sold").length;
    return items.filter((i) => i.status === key).length;
  }

  mount(
    root,
    html`${pageHeader({
        title: "Lager & Listings",
        subtitle: "Alle eure Artikel – vom Einkauf bis zum Verkauf.",
        actions: html`<a class="btn btn--primary" href="#/new">${icon("plus")} Neues Listing</a>`,
      })}
      <div class="toolbar">
        <div class="chips" role="tablist">
          ${filters.map(
            ([key, label]) => html`<button class="chip" data-filter="${key}" role="tab">
              ${label} <span class="chip__count">${count(key)}</span>
            </button>`
          )}
        </div>
        <label class="search">
          ${icon("search")}
          <input class="input" type="search" placeholder="Suchen: Nummer, Marke, Farbe …" aria-label="Artikel suchen" />
        </label>
      </div>
      <div id="item-list"></div>`
  );

  const list = $("#item-list", root);

  function renderList() {
    root.querySelectorAll("[data-filter]").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.filter === status);
      b.setAttribute("aria-selected", b.dataset.filter === status);
    });
    const items = filtered();
    mount(
      list,
      items.length
        ? html`<div class="item-grid">${items.map(itemCard)}</div>`
        : emptyState({
            title: search ? "Nichts gefunden" : "Hier ist noch nichts",
            text: search ? "Versuch es mit einem anderen Suchbegriff." : "Sobald ihr Artikel anlegt, erscheinen sie hier.",
          })
    );
    hydratePhotos(list);
  }

  root.querySelectorAll("[data-filter]").forEach((b) =>
    b.addEventListener("click", () => {
      status = b.dataset.filter;
      history.replaceState(null, "", `#/items?status=${status}`);
      renderList();
    })
  );
  $(".search input", root).addEventListener("input", (e) => {
    search = e.target.value;
    renderList();
  });

  renderList();
}
