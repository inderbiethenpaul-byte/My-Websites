/**
 * Listing bearbeiten: Fotos, KI-Erkennung, Angaben, Titel & Beschreibung, Preis.
 * Alles wird automatisch auf dem Gerät gespeichert.
 */
import { html, mount, $ } from "../../../js/lib/html.js";
import { icon } from "../../../js/lib/icons.js";
import { money, parseAmount, amountInput } from "../../../js/lib/format.js";
import { CONDITIONS } from "../../../js/lib/defaults.js";
import { buildTitle, buildDescription } from "../../../js/lib/template.js";
import { suggestPrice } from "../../../js/lib/calc.js";
import { navigate } from "../../../js/router.js";
import { confirmDialog, errorToast, toast } from "../../../js/lib/ui.js";
import { pageHeader, emptyState, photoPicker, typeOptions } from "../../../js/views/components.js";
import { aiBox, runAi, scanLabel } from "../../../js/views/ai-box.js";
import * as store from "../store.js";

const val = (v) => (v === null || v === undefined ? "" : v);
const TEXT_FIELDS = ["product_type", "brand", "size", "color", "cut", "length", "condition"];
// "length" kollidiert mit form.elements.length – das Feld heißt im Formular daher "item_length"
const inputName = (key) => (key === "length" ? "item_length" : key);

export async function editorView(root, { id }) {
  let listing = await store.getListing(id);
  if (!listing) {
    mount(root, emptyState({ title: "Listing nicht gefunden", action: html`<a class="btn btn--primary" href="#/">Zur Übersicht</a>` }));
    return;
  }
  const settings = store.state.settings;

  mount(
    root,
    html`${pageHeader({
        back: "#/",
        title: listing.title || store.itemLabel(listing),
        subtitle: html`<span data-saved>${icon("check")} Wird automatisch gespeichert</span>`,
      })}
      ${listing.status === "online"
        ? html`<div class="notice notice--ok">
            ${icon("check")} Dieses Listing ist als <strong>online</strong> markiert.
            <button type="button" class="link-btn" data-to-draft>Wieder zu Entwürfen</button>
          </div>`
        : ""}
      <div class="listing-layout">
        <div class="listing-layout__side">
          <section class="panel sticky">
            <h2 class="panel__title">Fotos</h2>
            <div id="photos"></div>
            <p class="muted small">Das erste Foto wird zum Titelbild. Mit ${icon("wand")} tauschst du den Hintergrund – z. B. Betonboden.</p>
            ${store.aiAvailable()
              ? html`<button type="button" class="btn btn--secondary btn--block" data-label>${icon("tag")} Etikett scannen</button>`
              : ""}
            <div id="ai-box"></div>
          </section>
        </div>

        <div class="listing-layout__main">
          <form class="form listing-form" novalidate>
            <section class="panel">
              <h2 class="panel__title">Artikel</h2>
              <div class="grid-2">
                <label class="field">
                  <span class="field__label">Produktart</span>
                  <select class="input" name="product_type">${typeOptions(listing.product_type)}</select>
                </label>
                <label class="field">
                  <span class="field__label">Marke</span>
                  <input class="input" name="brand" value="${val(listing.brand)}" placeholder="z. B. Carhartt" autocomplete="off" />
                </label>
                <label class="field">
                  <span class="field__label">Größe</span>
                  <input class="input" name="size" value="${val(listing.size)}" placeholder="z. B. M oder W32 L32" autocomplete="off" />
                </label>
                <label class="field">
                  <span class="field__label">Farbe</span>
                  <input class="input" name="color" value="${val(listing.color)}" placeholder="z. B. Blau" autocomplete="off" />
                </label>
                <label class="field">
                  <span class="field__label">Schnitt</span>
                  <input class="input" name="cut" value="${val(listing.cut)}" autocomplete="off" />
                </label>
                <label class="field">
                  <span class="field__label">Länge</span>
                  <input class="input" name="item_length" value="${val(listing.length)}" autocomplete="off" />
                </label>
                <label class="field">
                  <span class="field__label">Zustand</span>
                  <input class="input" name="condition" value="${val(listing.condition)}" list="condition-list" autocomplete="off" />
                </label>
              </div>
              <datalist id="condition-list">${CONDITIONS.map((c) => html`<option value="${c}"></option>`)}</datalist>
            </section>

            <section class="panel">
              <div class="panel__head">
                <h2 class="panel__title">Listing-Text</h2>
                <a class="muted small link" href="#/settings">Vorlage ändern</a>
              </div>
              <label class="field">
                <span class="field__label field__label--row">
                  Titel
                  <button type="button" class="link-btn" data-regen="title">${icon("sparkle")} Neu erzeugen</button>
                </span>
                <input class="input" name="title" value="${val(listing.title)}" maxlength="120" />
              </label>
              <label class="field">
                <span class="field__label field__label--row">
                  Beschreibung
                  <button type="button" class="link-btn" data-regen="description">${icon("sparkle")} Neu erzeugen</button>
                </span>
                <textarea class="input textarea" name="description" rows="12">${val(listing.description)}</textarea>
              </label>
            </section>

            <section class="panel">
              <h2 class="panel__title">Preis</h2>
              <label class="field" style="max-width:260px">
                <span class="field__label">Preis auf Vinted (€)</span>
                <input class="input input--money" name="price" inputmode="decimal" value="${amountInput(listing.price)}" placeholder="0,00" />
              </label>
              <div class="field__hint" data-suggestion></div>
            </section>
          </form>

          <div class="action-bar">
            <button class="btn btn--ghost" data-delete>${icon("trash")} Löschen</button>
            <button class="btn btn--primary" data-vinted>${icon("send")} Für Vinted kopieren</button>
          </div>
        </div>
      </div>`
  );

  const form = $("form", root);
  const f = (name) => form.elements[inputName(name)];

  /* ---------- Speichern ---------- */
  let timer = null;
  let saving = Promise.resolve();
  const savedEl = $("[data-saved]", root);

  function collect() {
    const priceText = f("price").value.trim();
    const price = parseAmount(priceText);
    return {
      ...listing,
      ...Object.fromEntries(TEXT_FIELDS.map((k) => [k, f(k).value.trim()])),
      title: f("title").value.trim(),
      description: f("description").value.trim(),
      price: priceText && price !== null ? price : null,
    };
  }

  function flush() {
    clearTimeout(timer);
    timer = null;
    listing = collect();
    saving = saving
      .then(() => store.saveListing(listing))
      .then((saved) => {
        listing = { ...listing, updated_at: saved.updated_at };
        if (savedEl) savedEl.classList.remove("is-pending");
      })
      .catch(errorToast);
    return saving;
  }

  function scheduleSave() {
    if (savedEl) savedEl.classList.add("is-pending");
    clearTimeout(timer);
    timer = setTimeout(flush, 400);
  }

  // iPhone: beim Wechsel in die Vinted-App sofort sichern
  const onHide = () => {
    if (document.visibilityState === "hidden" && timer) flush();
  };
  document.addEventListener("visibilitychange", onHide);

  /* ---------- Titel & Beschreibung aus der Vorlage ---------- */
  function current() {
    return Object.fromEntries(TEXT_FIELDS.map((k) => [k, f(k).value.trim()]));
  }

  const headTitle = $(".page-title", root);
  function regenerate(force = null) {
    const cur = current();
    if (listing.title_auto || force === "title") f("title").value = buildTitle(cur, settings);
    if (listing.desc_auto || force === "description") f("description").value = buildDescription(cur, settings);
    updateSuggestion();
    updateHeading();
  }
  function updateHeading() {
    if (headTitle) headTitle.textContent = f("title").value.trim() || store.itemLabel(current());
  }

  function updateSuggestion() {
    const hint = $("[data-suggestion]", root);
    const cur = current();
    const s = suggestPrice({ brand: cur.brand, productType: cur.product_type }, { priceList: settings.priceList, items: [] });
    if (!s) {
      mount(hint, html`<span class="muted">Preis legst du fest. Für Marken aus deiner Preisliste gibt es hier einen Vorschlag.</span>`);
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
      scheduleSave();
    });
  }

  form.addEventListener("input", (e) => {
    const name = e.target.name;
    if (name === "title") {
      listing.title_auto = false;
      updateHeading();
    }
    else if (name === "description") listing.desc_auto = false;
    else if (TEXT_FIELDS.map(inputName).includes(name)) regenerate();
    scheduleSave();
  });
  form.addEventListener("change", (e) => {
    if (e.target.name === "product_type") {
      regenerate();
      scheduleSave();
    }
  });
  form.addEventListener("submit", (e) => e.preventDefault());
  root.querySelectorAll("[data-regen]").forEach((b) =>
    b.addEventListener("click", () => {
      if (b.dataset.regen === "title") listing.title_auto = true;
      else listing.desc_auto = true;
      regenerate(b.dataset.regen);
      scheduleSave();
    })
  );

  /* ---------- KI ---------- */
  function applyAi(result, { overwrite = false, force = [] } = {}) {
    for (const key of ["product_type", "brand", "color", "size"]) {
      const value = result[key];
      if (!value) continue;
      const el = f(key);
      if (overwrite || force.includes(key) || !el.value.trim()) {
        el.value = value;
        el.classList.add("is-ai");
      }
    }
    if (overwrite) {
      listing.title_auto = true;
      listing.desc_auto = true;
    }
    regenerate();
    listing.ai_done = true;
    flush();
  }

  const box = aiBox($("#ai-box", root), { onRetry: () => analyze(true) });
  async function analyze(overwrite = false) {
    const blobs = picker.getBlobs();
    if (!blobs.length) return;
    const result = await runAi(box, blobs);
    if (result) applyAi(result, { overwrite });
  }

  let lastCount = listing.photos.length;
  let aiTimer = null;
  const picker = photoPicker($("#photos", root), {
    initial: listing.photos,
    onUpdate(blobs) {
      listing.photos = blobs;
      flush();
    },
    onChange(count) {
      // Neue Fotos → nochmal erkennen (füllt nur leere Felder)
      if (store.aiAvailable() && count > lastCount) {
        clearTimeout(aiTimer);
        aiTimer = setTimeout(() => analyze(false), 400);
      }
      lastCount = count;
    },
  });

  box.set(store.aiAvailable() ? "idle" : "unavailable");
  if (store.aiAvailable() && !listing.ai_done && listing.photos.length) analyze(false);

  const labelBtn = $("[data-label]", root);
  if (labelBtn) {
    labelBtn.addEventListener("click", async () => {
      const result = await scanLabel(box, picker.getBlobs());
      if (result) {
        // Marke und Größe vom Etikett sind verlässlicher als vom Foto
        applyAi(result, { force: ["brand", "size"] });
        toast("Etikett erkannt", "success");
      }
    });
  }

  regenerate();

  /* ---------- Aktionen ---------- */
  $("[data-vinted]", root).addEventListener("click", async () => {
    await flush();
    navigate(`/l/${listing.id}/vinted`);
  });

  $("[data-delete]", root).addEventListener("click", async () => {
    const ok = await confirmDialog({
      title: "Listing löschen?",
      message: "Fotos und Texte dieses Listings werden von diesem Gerät gelöscht.",
      confirmLabel: "Löschen",
      danger: true,
    });
    if (!ok) return;
    clearTimeout(timer);
    timer = null;
    await saving;
    await store.deleteListing(listing.id);
    listing = null;
    toast("Listing gelöscht", "success");
    navigate("/", { replace: true });
  });

  const toDraft = $("[data-to-draft]", root);
  if (toDraft) {
    toDraft.addEventListener("click", async () => {
      listing.status = "draft";
      listing.online_at = null;
      await flush();
      toast("Wieder bei den Entwürfen", "success");
      navigate(`/l/${listing.id}`, { replace: true });
    });
  }

  return () => {
    document.removeEventListener("visibilitychange", onHide);
    clearTimeout(aiTimer);
    if (timer && listing) flush();
    picker.dispose();
  };
}
