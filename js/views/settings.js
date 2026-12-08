/** Einstellungen: Namen, Standardwerte, Vorlagen, Hashtags, Preisliste, Export. */
import { html, mount, $ } from "../lib/html.js";
import { icon } from "../lib/icons.js";
import { parseAmount, amountInput } from "../lib/format.js";
import { CONDITIONS } from "../lib/defaults.js";
import { buildTitle, buildDescription, PLACEHOLDERS } from "../lib/template.js";
import { shareProfitXlsx, copyProfitTable } from "../lib/export.js";
import * as store from "../data/store.js";
import { render } from "../router.js";
import { busy, errorToast, toast } from "../lib/ui.js";
import { pageHeader, segmented } from "./components.js";

const SAMPLE = {
  product_type: "jeans",
  brand: "G-Star",
  size: "M",
  color: "Blau",
};

const slug = (s) =>
  String(s).toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "typ";

export function settingsView(root) {
  const s = structuredClone(store.state.settings);

  function typeRow(t) {
    return html`<div class="type-row" data-type="${t.key}">
      <div class="type-row__head">
        <input class="input" data-f="label" value="${t.label}" aria-label="Bezeichnung" placeholder="z. B. Hemd" />
        <select class="input type-row__article" data-f="article" aria-label="Artikel">
          ${["der", "die", "das"].map((a) => html`<option ${a === t.article ? "selected" : ""}>${a}</option>`)}
        </select>
        <button type="button" class="icon-btn" data-remove-type aria-label="Produktart entfernen">${icon("trash")}</button>
      </div>
      <textarea class="input textarea textarea--sm" data-f="hashtags" rows="2" aria-label="Hashtags">${t.hashtags}</textarea>
    </div>`;
  }

  function priceRow(p) {
    return html`<div class="price-row">
      <input class="input" data-f="brand" value="${p.brand}" placeholder="Marke" aria-label="Marke" />
      <select class="input" data-f="type" aria-label="Produktart">
        <option value="">Alle Arten</option>
        ${s.productTypes.map((t) => html`<option value="${t.key}" ${t.key === p.type ? "selected" : ""}>${t.label}</option>`)}
      </select>
      <input class="input input--money" data-f="price" inputmode="decimal" value="${amountInput(p.price)}" placeholder="0,00" aria-label="Preis" />
      <button type="button" class="icon-btn" data-remove-price aria-label="Entfernen">${icon("trash")}</button>
    </div>`;
  }

  mount(
    root,
    html`${pageHeader({
        title: "Einstellungen",
        subtitle: "Vorlagen und Standardwerte für eure Listings.",
      })}
      <form class="settings form" id="settings-form" novalidate>
        <section class="panel">
          <h2 class="panel__title">Personen & Konto</h2>
          <div class="grid-2">
            <label class="field">
              <span class="field__label">Name Person 1</span>
              <input class="input" name="partner_a" value="${s.partners.a}" />
            </label>
            <label class="field">
              <span class="field__label">Name Person 2</span>
              <input class="input" name="partner_b" value="${s.partners.b}" />
            </label>
          </div>
          <div class="field">
            <span class="field__label">Standard-Vinted-Konto (bekommt auch das Geld)</span>
            ${segmented("defaultAccount", s.defaultAccount)}
          </div>
        </section>

        <section class="panel">
          <h2 class="panel__title">Standardwerte für neue Artikel</h2>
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
          <label class="field">
            <span class="field__label">Ladenhüter-Erinnerung nach … Tagen online</span>
            <input class="input" name="staleDays" type="number" min="1" max="365" inputmode="numeric" value="${s.staleDays}" style="max-width:160px" />
          </label>
          <label class="field">
            <span class="field__label">Monatsziel Gewinn (€)</span>
            <input class="input" name="monthlyGoal" type="number" min="1" max="100000" inputmode="numeric" value="${s.monthlyGoal}" style="max-width:160px" />
            <span class="field__hint">Wird auf der Übersicht als Ring angezeigt.</span>
          </label>
          <label class="field field--check">
            <input type="checkbox" name="sound" ${s.sound !== false ? "checked" : ""} />
            <span>Ton beim Verkauf (Ka-Ching)</span>
          </label>
        </section>

        <section class="panel">
          <h2 class="panel__title">Vorlagen</h2>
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
              <span class="field__label">Vorschau (Beispiel: G-Star Jeans, M, Blau)</span>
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
          <p class="muted small">Grundlage für Preisvorschläge. Sobald ihr mindestens 2 Teile einer Marke verkauft habt, schlägt die App euren echten Durchschnitt vor.</p>
          <div id="prices" class="price-list">${s.priceList.map(priceRow)}</div>
          <button type="button" class="btn btn--secondary btn--sm" data-add-price>${icon("plus")} Marke hinzufügen</button>
        </section>

        <div class="action-bar action-bar--sticky">
          <button type="submit" class="btn btn--primary">${icon("check")} Einstellungen speichern</button>
        </div>
      </form>

      <section class="panel">
        <h2 class="panel__title">Gewinn-Tabelle für Excel</h2>
        <p class="muted small">Alle verkauften Artikel mit Einkauf, Verkauf und Gewinn – ganz unten der Gesamtgewinn.</p>
        <div class="btn-row">
          <button class="btn btn--primary" data-export="xlsx">${icon("file")} Excel-Datei</button>
          <button class="btn btn--secondary" data-export="copy">${icon("copy")} Kopieren</button>
        </div>
        <p class="muted small">Auf dem iPhone: „Excel-Datei“ tippen und im Teilen-Menü <b>Excel</b> wählen. Oder „Kopieren“ und in Excel einfügen.</p>
      </section>

      <section class="panel">
        <h2 class="panel__title">Verbindung</h2>
        ${store.state.mode === "local"
          ? html`<p><span class="badge badge--warn">Lokaler Modus</span></p>
              <p class="muted small">
                Daten werden nur in diesem Browser gespeichert. Für gemeinsamen Zugriff von mehreren
                Geräten Supabase einrichten – Anleitung in <code>vinted/EINRICHTUNG.md</code> im Projekt.
              </p>`
          : html`<p><span class="badge badge--success">Mit Supabase verbunden</span></p>
              <p class="muted small">Angemeldet als ${store.state.session.email || store.partnerName(store.me())}.</p>`}
      </section>`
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
      partners: {
        a: form.elements.partner_a.value.trim() || "Person 1",
        b: form.elements.partner_b.value.trim() || "Person 2",
      },
      defaultAccount: form.elements.defaultAccount.value,
      staleDays: Math.max(1, Math.min(365, parseInt(form.elements.staleDays.value, 10) || 30)),
      monthlyGoal: Math.max(1, Math.min(100000, parseInt(form.elements.monthlyGoal.value, 10) || 300)),
      sound: form.elements.sound.checked,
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

  root.querySelectorAll("[data-export]").forEach((b) =>
    b.addEventListener("click", () => {
      const fn = b.dataset.export === "copy" ? copyProfitTable : shareProfitXlsx;
      fn(store.state, store.itemLabel);
    })
  );

  updatePreview();
}
