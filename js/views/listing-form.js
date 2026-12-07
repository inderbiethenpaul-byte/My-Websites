/**
 * Formular für Artikel- und Listing-Daten.
 * Titel und Beschreibung werden automatisch aus der Vorlage erzeugt, solange
 * man sie nicht selbst geändert hat ("Neu erzeugen" schaltet zurück auf automatisch).
 */
import { html, mount, $ } from "../lib/html.js";
import { icon } from "../lib/icons.js";
import { money, parseAmount, amountInput, today } from "../lib/format.js";
import { CONDITIONS } from "../lib/defaults.js";
import { buildTitle, buildDescription } from "../lib/template.js";
import { suggestPrice } from "../lib/calc.js";
import * as store from "../data/store.js";
import { segmented, typeOptions } from "./components.js";

const val = (v) => (v === null || v === undefined ? "" : v);

export function listingForm(container, { item = null, withPurchase = false } = {}) {
  const settings = store.state.settings;
  const d = settings.defaults;
  const it = item || {
    product_type: "",
    brand: "",
    size: "",
    color: "",
    cut: d.cut,
    length: d.length,
    condition: d.condition,
    title: "",
    description: "",
    price: null,
    cost: null,
    vinted_account: settings.defaultAccount,
    notes: "",
  };
  // Bei bestehenden Artikeln: automatisch nur, wenn noch nichts gespeichert ist
  let titleAuto = !it.title;
  let descAuto = !it.description;

  mount(
    container,
    html`<form class="form listing-form" novalidate>
      <section class="panel">
        <h2 class="panel__title">Artikel</h2>
        <div class="grid-2">
          <label class="field">
            <span class="field__label">Produktart</span>
            <select class="input" name="product_type">${typeOptions(it.product_type)}</select>
          </label>
          <label class="field">
            <span class="field__label">Marke</span>
            <input class="input" name="brand" value="${val(it.brand)}" placeholder="z. B. G-Star" autocomplete="off" list="brand-list" />
          </label>
          <label class="field">
            <span class="field__label">Größe</span>
            <input class="input" name="size" value="${val(it.size)}" placeholder="z. B. M oder W32 L32" autocomplete="off" />
          </label>
          <label class="field">
            <span class="field__label">Farbe</span>
            <input class="input" name="color" value="${val(it.color)}" placeholder="z. B. Blau" autocomplete="off" />
          </label>
          <label class="field">
            <span class="field__label">Schnitt</span>
            <input class="input" name="cut" value="${val(it.cut)}" autocomplete="off" />
          </label>
          <label class="field">
            <span class="field__label">Länge</span>
            <input class="input" name="item_length" value="${val(it.length)}" autocomplete="off" />
          </label>
          <label class="field">
            <span class="field__label">Zustand</span>
            <input class="input" name="condition" value="${val(it.condition)}" list="condition-list" autocomplete="off" />
          </label>
        </div>
        <datalist id="condition-list">${CONDITIONS.map((c) => html`<option value="${c}"></option>`)}</datalist>
        <datalist id="brand-list">${[...new Set(store.state.items.map((i) => i.brand).filter(Boolean))].map((b) => html`<option value="${b}"></option>`)}</datalist>
      </section>

      <section class="panel">
        <div class="panel__head">
          <h2 class="panel__title">Listing-Text</h2>
          <span class="muted small">aus eurer Vorlage</span>
        </div>
        <label class="field">
          <span class="field__label field__label--row">
            Titel
            <button type="button" class="link-btn" data-regen="title">${icon("sparkle")} Neu erzeugen</button>
          </span>
          <input class="input" name="title" value="${val(it.title)}" maxlength="120" />
        </label>
        <label class="field">
          <span class="field__label field__label--row">
            Beschreibung
            <button type="button" class="link-btn" data-regen="description">${icon("sparkle")} Neu erzeugen</button>
          </span>
          <textarea class="input textarea" name="description" rows="12">${val(it.description)}</textarea>
        </label>
      </section>

      <section class="panel">
        <h2 class="panel__title">Preis</h2>
        <div class="grid-2">
          <label class="field">
            <span class="field__label">Verkaufspreis (€)</span>
            <input class="input input--money" name="price" inputmode="decimal" value="${amountInput(it.price)}" placeholder="0,00" />
            <span class="field__hint" data-suggestion></span>
          </label>
          <label class="field">
            <span class="field__label">Einkaufspreis (€)</span>
            <input class="input input--money" name="cost" inputmode="decimal" value="${amountInput(it.cost)}" placeholder="0,00" />
            ${item && item.purchase_id
              ? html`<span class="field__hint"><a class="link" href="#/purchases/${item.purchase_id}">Zum Einkauf</a></span>`
              : ""}
          </label>
        </div>
        <div class="profit-preview" data-profit></div>
      </section>

      ${withPurchase
        ? html`<section class="panel">
            <h2 class="panel__title">Einkauf</h2>
            <div class="grid-2">
              <label class="field">
                <span class="field__label">Gekauft am</span>
                <input class="input" type="date" name="purchased_at" value="${today()}" />
              </label>
              <label class="field">
                <span class="field__label">Gekauft bei / wo</span>
                <input class="input" name="source" placeholder="z. B. bei Freund, Flohmarkt" autocomplete="off" />
              </label>
            </div>
            <div class="field">
              <span class="field__label">Wer hat bezahlt?</span>
              ${segmented("paid_by", store.me(), { split: true })}
            </div>
          </section>`
        : ""}

      <section class="panel">
        <h2 class="panel__title">Vinted & Notizen</h2>
        <div class="field">
          <span class="field__label">Auf welchem Vinted-Konto?</span>
          ${segmented("vinted_account", it.vinted_account || settings.defaultAccount)}
        </div>
        <label class="field">
          <span class="field__label">Interne Notiz (nicht für Vinted)</span>
          <input class="input" name="notes" value="${val(it.notes)}" placeholder="z. B. kleiner Fleck am Ärmel" autocomplete="off" />
        </label>
      </section>
    </form>`
  );

  const form = $("form", container);
  const f = (name) => form.elements[name];

  function currentItem() {
    return {
      product_type: f("product_type").value,
      brand: f("brand").value.trim(),
      size: f("size").value.trim(),
      color: f("color").value.trim(),
      cut: f("cut").value.trim(),
      length: f("item_length").value.trim(),
      condition: f("condition").value.trim(),
    };
  }

  function regenerate({ force = false } = {}) {
    const cur = currentItem();
    if (titleAuto || force === "title") f("title").value = buildTitle(cur, settings);
    if (descAuto || force === "description") f("description").value = buildDescription(cur, settings);
    updateSuggestion();
    updateProfit();
  }

  function updateSuggestion() {
    const hint = $("[data-suggestion]", container);
    const cur = currentItem();
    const s = suggestPrice(
      { brand: cur.brand, productType: cur.product_type },
      { priceList: settings.priceList, items: store.state.items }
    );
    if (!s) {
      mount(hint, html`<span class="muted">Noch kein Preisvorschlag für diese Marke.</span>`);
      return;
    }
    mount(
      hint,
      html`<button type="button" class="suggest" data-use-price="${s.price}">
        ${icon("sparkle")} Vorschlag ${money(s.price)} <span class="muted">· ${s.reason}</span>
      </button>`
    );
    $("[data-use-price]", hint).addEventListener("click", () => {
      f("price").value = amountInput(s.price);
      updateProfit();
    });
  }

  function updateProfit() {
    const box = $("[data-profit]", container);
    const price = parseAmount(f("price").value);
    const cost = parseAmount(f("cost").value) || 0;
    if (price === null) {
      mount(box, "");
      return;
    }
    const profit = Math.round((price - cost) * 100) / 100;
    mount(
      box,
      html`<span>Gewinn bei diesem Preis</span>
        <strong class="${profit >= 0 ? "pos" : "neg"}">${money(profit)}</strong>
        <span class="muted">→ ${money(profit / 2)} pro Person</span>`
    );
  }

  form.addEventListener("input", (e) => {
    const name = e.target.name;
    if (name === "title") titleAuto = false;
    else if (name === "description") descAuto = false;
    else if (["price", "cost"].includes(name)) updateProfit();
    else if (["product_type", "brand", "size", "color", "cut", "item_length", "condition"].includes(name)) regenerate();
  });
  form.addEventListener("change", (e) => {
    if (e.target.name === "product_type") regenerate();
  });
  container.querySelectorAll("[data-regen]").forEach((b) =>
    b.addEventListener("click", () => {
      if (b.dataset.regen === "title") titleAuto = true;
      else descAuto = true;
      regenerate({ force: b.dataset.regen });
    })
  );
  form.addEventListener("submit", (e) => e.preventDefault());

  regenerate();

  return {
    form,
    /**
     * Übernimmt KI-Ergebnisse. Ohne overwrite werden nur leere Felder gefüllt,
     * damit eigene Eingaben nicht verloren gehen.
     */
    applyAi(result, { overwrite = false, force = [] } = {}) {
      const map = { product_type: "product_type", brand: "brand", color: "color", size: "size" };
      const changed = [];
      for (const [key, field] of Object.entries(map)) {
        const value = result[key];
        if (!value) continue;
        const el = f(field);
        if (overwrite || force.includes(key) || !el.value.trim()) {
          el.value = value;
          el.classList.add("is-ai");
          changed.push(key);
        }
      }
      if (overwrite) {
        titleAuto = true;
        descAuto = true;
      }
      regenerate();
      return changed;
    },
    /** Liefert die Werte oder wirft einen Fehler mit verständlicher Meldung. */
    values() {
      const price = parseAmount(f("price").value);
      const cost = parseAmount(f("cost").value);
      if (f("price").value.trim() && price === null) throw new Error("Bitte einen gültigen Verkaufspreis eingeben.");
      if (f("cost").value.trim() && cost === null) throw new Error("Bitte einen gültigen Einkaufspreis eingeben.");
      const out = {
        ...currentItem(),
        title: f("title").value.trim(),
        description: f("description").value.trim(),
        price,
        cost: cost ?? 0,
        vinted_account: form.elements.vinted_account.value,
        notes: f("notes").value.trim(),
      };
      if (withPurchase) {
        out.purchase = {
          purchased_at: f("purchased_at").value || today(),
          source: f("source").value.trim(),
          paid_by: form.elements.paid_by.value,
        };
      }
      return out;
    },
  };
}
