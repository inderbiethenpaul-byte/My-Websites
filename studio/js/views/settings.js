/** Einstellungen: Standardwerte, Vorlagen, Hashtags, Produktarten, Preisliste, Konto. */
import { html, mount, $ } from "../../../js/lib/html.js";
import { icon } from "../../../js/lib/icons.js";
import { parseAmount, amountInput } from "../../../js/lib/format.js";
import { CONDITIONS } from "../../../js/lib/defaults.js";
import { buildTitle, buildDescription, PLACEHOLDERS } from "../../../js/lib/template.js";
import { render } from "../../../js/router.js";
import { busy, errorToast, toast } from "../../../js/lib/ui.js";
import { pageHeader } from "../../../js/views/components.js";
import * as store from "../store.js";

const SAMPLE = { brand: "Carhartt", size: "M", color: "Blau" };

const slug = (s) =>
  String(s).toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "typ";

export function isStandalone() {
  return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;
}

export function settingsView(root, { onLogout } = {}) {
  const s = structuredClone(store.state.settings);
  const shared = store.state.mode === "supabase";

  const typeRow = (t) => html`<div class="type-row" data-type="${t.key}">
      <div class="type-row__head">
        <input class="input" data-f="label" value="${t.label}" aria-label="Bezeichnung" placeholder="z. B. Hemd" />
        <select class="input type-row__article" data-f="article" aria-label="Artikel">
          ${["der", "die", "das"].map((a) => html`<option ${a === t.article ? "selected" : ""}>${a}</option>`)}
        </select>
        <button type="button" class="icon-btn" data-remove-type aria-label="Produktart entfernen">${icon("trash")}</button>
      </div>
      <textarea class="input textarea textarea--sm" data-f="hashtags" rows="2" aria-label="Hashtags">${t.hashtags}</textarea>
    </div>`;

  const priceRow = (p) => html`<div class="price-row">
      <input class="input" data-f="brand" value="${p.brand}" placeholder="Marke" aria-label="Marke" />
      <select class="input" data-f="type" aria-label="Produktart">
        <option value="">Alle Arten</option>
        ${s.productTypes.map((t) => html`<option value="${t.key}" ${t.key === p.type ? "selected" : ""}>${t.label}</option>`)}
      </select>
      <input class="input input--money" data-f="price" inputmode="decimal" value="${amountInput(p.price)}" placeholder="0,00" aria-label="Preis" />
      <button type="button" class="icon-btn" data-remove-price aria-label="Entfernen">${icon("trash")}</button>
    </div>`;

  mount(
    root,
    html`${pageHeader({
        title: "Einstellungen",
        subtitle: shared
          ? "Vorlage, Hashtags und Preise – gelten auch in Vinted Desk."
          : "Vorlage, Hashtags und Preise für deine Listings.",
      })}
      ${isStandalone()
        ? ""
        : html`<section class="panel install-card">
            <img src="img/icon-192.png" alt="" width="56" height="56" />
            <div>
              <h2 class="panel__title">Als App installieren</h2>
              <p class="muted small" style="margin:4px 0 0">
                iPhone/iPad: In Safari unten auf <strong>Teilen</strong> tippen → <strong>Zum Home-Bildschirm</strong>.
                Dann öffnet sich Listing Studio wie eine echte App – mit eigenem Icon.
              </p>
            </div>
          </section>`}

      <form class="settings form" id="settings-form" novalidate>
        <section class="panel">
          <h2 class="panel__title">Standardwerte für neue Listings</h2>
          <div class="grid-3">
            <label class="field">
              <span class="field__label">Schnitt</span>
              <input class="input" name="def_cut" value="${s.defaults.cut}" />
            </label>
            <label class="field">
              <span class="field__label">Länge</span>
              <input class="input" name="def_length" value="${s.defaults.length}" />
            </label>
            <label class="field">
              <span class="field__label">Zustand</span>
              <input class="input" name="def_condition" value="${s.defaults.condition}" list="cond-list" />
              <datalist id="cond-list">${CONDITIONS.map((c) => html`<option value="${c}"></option>`)}</datalist>
            </label>
          </div>
        </section>

        <section class="panel">
          <h2 class="panel__title">Vorlage</h2>
          <p class="muted small">Platzhalter antippen, um ihn an der Cursor-Position einzufügen:</p>
          <div class="placeholder-chips">
            ${PLACEHOLDERS.map(([ph, label]) => html`<button type="button" class="chip chip--sm" data-ph="${ph}" title="${label}">${ph}</button>`)}
          </div>
          <label class="field">
            <span class="field__label">Titel</span>
            <input class="input" name="titleTemplate" value="${s.titleTemplate}" data-template />
          </label>
          <div class="template-grid">
            <label class="field">
              <span class="field__label">Beschreibung</span>
              <textarea class="input textarea textarea--mono" name="descriptionTemplate" rows="18" data-template>${s.descriptionTemplate}</textarea>
            </label>
            <div class="field">
              <span class="field__label">Vorschau (Beispiel: Carhartt, M, Blau)</span>
              <div class="preview" data-preview></div>
            </div>
          </div>
        </section>

        <section class="panel">
          <h2 class="panel__title">Hashtags</h2>
          <label class="field">
            <span class="field__label">Allgemein (kommen in jedes Listing)</span>
            <textarea class="input textarea textarea--sm" name="generalHashtags" rows="4">${s.generalHashtags}</textarea>
          </label>
          <div class="field">
            <span class="field__label">Produktarten – mit Artikel (der/die/das) und eigenen Hashtags</span>
            <div id="types" class="type-list">${s.productTypes.map(typeRow)}</div>
            <button type="button" class="btn btn--secondary btn--sm" data-add-type>${icon("plus")} Produktart hinzufügen</button>
          </div>
        </section>

        <section class="panel">
          <h2 class="panel__title">Preisliste</h2>
          <p class="muted small">Daraus kommen die Preisvorschläge. Den Preis legst du trotzdem immer selbst fest.</p>
          <div id="prices" class="price-list">${s.priceList.map(priceRow)}</div>
          <button type="button" class="btn btn--secondary btn--sm" data-add-price>${icon("plus")} Marke hinzufügen</button>
        </section>

        <div class="action-bar action-bar--sticky">
          <button type="submit" class="btn btn--primary">${icon("check")} Einstellungen speichern</button>
        </div>
      </form>

      ${shared
        ? html`<section class="panel">
            <h2 class="panel__title">Konto</h2>
            <p class="muted small">Angemeldet als ${store.state.session.email || store.partnerName(store.me())}.</p>
            <button class="btn btn--secondary" data-logout>${icon("logout")} Abmelden</button>
          </section>`
        : html`<section class="panel">
            <h2 class="panel__title">Verbindung</h2>
            <p><span class="badge badge--warn">Lokaler Modus</span></p>
            <p class="muted small">Ohne Supabase-Verbindung gibt es keine KI-Erkennung.</p>
          </section>`}`
  );

  const form = $("#settings-form", root);
  const typesEl = $("#types", root);
  const pricesEl = $("#prices", root);
  let lastTemplateField = form.elements.descriptionTemplate;

  function collectTypes() {
    return [...typesEl.querySelectorAll("[data-type]")]
      .map((row) => ({
        key: row.dataset.type,
        label: row.querySelector('[data-f="label"]').value.trim(),
        article: row.querySelector('[data-f="article"]').value,
        hashtags: row.querySelector('[data-f="hashtags"]').value.trim(),
      }))
      .filter((t) => t.label);
  }

  function collect() {
    const prices = [];
    for (const row of pricesEl.querySelectorAll(".price-row")) {
      const brand = row.querySelector('[data-f="brand"]').value.trim();
      const priceText = row.querySelector('[data-f="price"]').value;
      if (!brand && !priceText) continue;
      const price = parseAmount(priceText);
      if (!brand || price === null) throw new Error("In der Preisliste fehlt bei einer Zeile Marke oder Preis.");
      prices.push({ brand, type: row.querySelector('[data-f="type"]').value, price });
    }
    const types = collectTypes();
    if (!types.length) throw new Error("Mindestens eine Produktart wird gebraucht.");
    return {
      defaults: {
        cut: form.elements.def_cut.value.trim(),
        length: form.elements.def_length.value.trim(),
        condition: form.elements.def_condition.value.trim(),
      },
      titleTemplate: form.elements.titleTemplate.value,
      descriptionTemplate: form.elements.descriptionTemplate.value,
      generalHashtags: form.elements.generalHashtags.value.trim(),
      productTypes: types,
      priceList: prices,
    };
  }

  function updatePreview() {
    const preview = {
      ...s,
      titleTemplate: form.elements.titleTemplate.value,
      descriptionTemplate: form.elements.descriptionTemplate.value,
      generalHashtags: form.elements.generalHashtags.value,
      productTypes: collectTypes(),
    };
    const sample = {
      ...SAMPLE,
      product_type: preview.productTypes[0] ? preview.productTypes[0].key : "",
      cut: form.elements.def_cut.value,
      length: form.elements.def_length.value,
      condition: form.elements.def_condition.value,
    };
    mount(
      $("[data-preview]", root),
      html`<div class="preview__title">${buildTitle(sample, preview)}</div>
        <div class="preview__text">${buildDescription(sample, preview)}</div>`
    );
  }

  form.addEventListener("input", updatePreview);
  form.addEventListener("focusin", (e) => {
    if (e.target.matches("[data-template]")) lastTemplateField = e.target;
  });

  root.querySelectorAll("[data-ph]").forEach((b) =>
    b.addEventListener("click", () => {
      const el = lastTemplateField;
      const start = el.selectionStart ?? el.value.length;
      const end = el.selectionEnd ?? el.value.length;
      el.value = el.value.slice(0, start) + b.dataset.ph + el.value.slice(end);
      el.focus();
      el.selectionStart = el.selectionEnd = start + b.dataset.ph.length;
      updatePreview();
    })
  );

  function bindRemove(scope) {
    scope.querySelectorAll("[data-remove-type]").forEach((b) =>
      b.addEventListener("click", () => {
        b.closest("[data-type]").remove();
        updatePreview();
      })
    );
    scope.querySelectorAll("[data-remove-price]").forEach((b) =>
      b.addEventListener("click", () => b.closest(".price-row").remove())
    );
  }
  bindRemove(root);

  function append(container, content) {
    const tmp = document.createElement("div");
    mount(tmp, content);
    const el = tmp.firstElementChild;
    container.append(el);
    bindRemove(el);
    return el;
  }

  $("[data-add-type]", root).addEventListener("click", () => {
    const el = append(typesEl, typeRow({ key: `${slug("neu")}-${Date.now().toString(36)}`, label: "", article: "das", hashtags: "" }));
    el.querySelector('[data-f="label"]').focus();
  });
  $("[data-add-price]", root).addEventListener("click", () => {
    s.productTypes = collectTypes();
    const el = append(pricesEl, priceRow({ brand: "", type: "", price: null }));
    el.querySelector('[data-f="brand"]').focus();
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    busy(form.querySelector("[type=submit]"), async () => {
      try {
        await store.saveSettings(collect());
        toast("Einstellungen gespeichert", "success");
        render();
      } catch (err) {
        errorToast(err);
      }
    });
  });

  const logout = $("[data-logout]", root);
  if (logout && onLogout) logout.addEventListener("click", onLogout);

  updatePreview();
}
