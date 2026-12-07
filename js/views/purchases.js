/** Einkäufe: Liste, neuer Einkauf (einzeln oder Bundle), Detail mit Preisaufteilung. */
import { html, mount, $ } from "../lib/html.js";
import { icon } from "../lib/icons.js";
import { money, date, today, parseAmount, amountInput, itemNumber } from "../lib/format.js";
import { splitEvenly } from "../lib/calc.js";
import * as store from "../data/store.js";
import { navigate, render } from "../router.js";
import { busy, confirmDialog, errorToast, toast } from "../lib/ui.js";
import {
  pageHeader, emptyState, photoPicker, segmented, typeOptions, statusBadge, photoImg, hydratePhotos,
} from "./components.js";
import { uuid } from "../lib/uuid.js";
import { buildTitle, buildDescription } from "../lib/template.js";

/* ------------------------------------------------------------------------ */
/* Liste                                                                    */
/* ------------------------------------------------------------------------ */

export function purchasesView(root) {
  const purchases = store.state.purchases;
  const totalSpent = purchases.reduce((s, p) => s + Number(p.total_price || 0), 0);

  mount(
    root,
    html`${pageHeader({
        title: "Einkäufe",
        subtitle: `${purchases.length} Einkäufe · insgesamt ${money(totalSpent)} ausgegeben`,
        actions: html`<a class="btn btn--primary" href="#/purchases/new">${icon("plus")} Einkauf erfassen</a>`,
      })}
      ${purchases.length
        ? html`<div class="list">
            ${purchases.map((p) => {
              const items = store.itemsOfPurchase(p.id);
              const sold = items.filter((i) => i.status === "sold").length;
              return html`<a class="list-row" href="#/purchases/${p.id}">
                <div class="list-row__thumbs">
                  ${items.slice(0, 3).map((i) => photoImg(i.photos && i.photos[0], "", "thumb"))}
                </div>
                <div class="list-row__main">
                  <div class="list-row__title">
                    ${items.length === 1 ? store.itemLabel(items[0]) : `Bundle · ${items.length} Artikel`}
                  </div>
                  <div class="muted small">
                    ${date(p.purchased_at)}${p.source ? ` · ${p.source}` : ""} · bezahlt von ${store.partnerName(p.paid_by)}
                  </div>
                </div>
                <div class="list-row__end">
                  <div class="strong">${money(p.total_price)}</div>
                  <div class="muted small">${sold}/${items.length} verkauft</div>
                </div>
              </a>`;
            })}
          </div>`
        : emptyState({
            iconName: "bag",
            title: "Noch keine Einkäufe",
            text: "Erfasse Einzelkäufe oder ganze Bundles – der Preis wird automatisch auf die Artikel verteilt.",
            action: html`<a class="btn btn--primary" href="#/purchases/new">${icon("plus")} Einkauf erfassen</a>`,
          })}`
  );
  hydratePhotos(root);
}

/* ------------------------------------------------------------------------ */
/* Neuer Einkauf                                                            */
/* ------------------------------------------------------------------------ */

export function newPurchaseView(root) {
  let rows = [{ id: uuid() }];
  const pickers = new Map();

  mount(
    root,
    html`${pageHeader({
        back: "#/purchases",
        title: "Einkauf erfassen",
        subtitle: "Ein Teil oder ein ganzes Bundle. Details fürs Listing könnt ihr später ergänzen.",
      })}
      <form class="form" id="purchase-form" novalidate>
        <section class="panel">
          <h2 class="panel__title">Einkauf</h2>
          <div class="grid-2">
            <label class="field">
              <span class="field__label">Gesamtpreis (€)</span>
              <input class="input input--money" name="total_price" inputmode="decimal" placeholder="0,00" required />
            </label>
            <label class="field">
              <span class="field__label">Gekauft am</span>
              <input class="input" type="date" name="purchased_at" value="${today()}" />
            </label>
            <label class="field">
              <span class="field__label">Gekauft bei / wo</span>
              <input class="input" name="source" placeholder="z. B. bei Freund, Niederlande-Trip" autocomplete="off" />
            </label>
            <div class="field">
              <span class="field__label">Wer hat bezahlt?</span>
              ${segmented("paid_by", store.me(), { split: true })}
            </div>
          </div>
          <label class="field">
            <span class="field__label">Notiz (optional)</span>
            <input class="input" name="notes" autocomplete="off" />
          </label>
        </section>

        <section class="panel">
          <div class="panel__head">
            <h2 class="panel__title">Artikel <span class="muted" data-count></span></h2>
            <button type="button" class="btn btn--secondary btn--sm" data-add-row>${icon("plus")} Artikel</button>
          </div>
          <div id="rows" class="bundle-rows"></div>
        </section>

        <div class="action-bar">
          <button type="submit" class="btn btn--primary">${icon("check")} Einkauf speichern</button>
        </div>
      </form>`
  );

  const form = $("#purchase-form", root);
  const rowsEl = $("#rows", root);

  function renderRows() {
    // Eingaben der bestehenden Zeilen merken
    for (const r of rows) {
      const el = rowsEl.querySelector(`[data-row="${r.id}"]`);
      if (el) {
        r.product_type = el.querySelector("[name=product_type]").value;
        r.brand = el.querySelector("[name=brand]").value;
      }
    }
    const total = parseAmount(form.elements.total_price.value) || 0;
    const shares = splitEvenly(total, rows.length);
    // Foto-Bereiche behalten (enthalten bereits ausgewählte Bilder)
    const keep = new Map();
    for (const r of rows) {
      const el = rowsEl.querySelector(`[data-photos="${r.id}"]`);
      if (el) keep.set(r.id, el);
    }
    mount(
      rowsEl,
      html`${rows.map(
        (r, i) => html`<div class="bundle-row" data-row="${r.id}">
          <div class="bundle-row__num">${i + 1}</div>
          <div class="bundle-row__fields">
            <select class="input" name="product_type" aria-label="Produktart">${typeOptions(r.product_type || "")}</select>
            <input class="input" name="brand" placeholder="Marke (optional)" value="${r.brand || ""}" autocomplete="off" aria-label="Marke" />
            <div class="bundle-row__photos" data-photos-slot="${r.id}"></div>
            <div class="bundle-row__ai small" data-ai-status="${r.id}">${r.aiText || ""}</div>
          </div>
          <div class="bundle-row__end">
            <span class="muted small">Anteil</span>
            <strong>${money(shares[i])}</strong>
            ${rows.length > 1
              ? html`<button type="button" class="icon-btn icon-btn--sm" data-remove-row="${r.id}" aria-label="Entfernen">${icon("x")}</button>`
              : ""}
          </div>
        </div>`
      )}`
    );
    for (const r of rows) {
      const slot = rowsEl.querySelector(`[data-photos-slot="${r.id}"]`);
      if (keep.has(r.id)) {
        slot.replaceWith(keep.get(r.id));
      } else {
        const holder = document.createElement("div");
        holder.dataset.photos = r.id;
        slot.replaceWith(holder);
        let last = 0;
        pickers.set(
          r.id,
          photoPicker(holder, {
            compact: true,
            onChange(count) {
              if (count > last && store.aiAvailable()) analyzeRow(r);
              last = count;
            },
          })
        );
      }
    }
    $("[data-count]", root).textContent = `(${rows.length})`;
    rowsEl.querySelectorAll("[data-remove-row]").forEach((b) =>
      b.addEventListener("click", () => {
        rows = rows.filter((r) => r.id !== b.dataset.removeRow);
        pickers.delete(b.dataset.removeRow);
        renderRows();
      })
    );
  }

  /** KI-Erkennung für eine Bundle-Zeile: füllt Produktart & Marke, merkt sich Farbe & Größe. */
  async function analyzeRow(r) {
    const status = () => rowsEl.querySelector(`[data-ai-status="${r.id}"]`);
    const setStatus = (text, cls = "") => {
      r.aiText = text;
      const el = status();
      if (el) {
        el.textContent = text;
        el.className = `bundle-row__ai small ${cls}`;
      }
    };
    setStatus("✨ Wird erkannt …", "muted");
    try {
      const result = await store.analyzePhotos(pickers.get(r.id).getBlobs(), {
        onRetry: (n, secs) => setStatus(`Google ausgelastet – neuer Versuch in ${secs} s …`, "muted"),
      });
      r.ai = result;
      const el = rowsEl.querySelector(`[data-row="${r.id}"]`);
      if (el) {
        const type = el.querySelector("[name=product_type]");
        const brand = el.querySelector("[name=brand]");
        if (result.product_type && !type.value) type.value = result.product_type;
        if (result.brand && !brand.value.trim()) brand.value = result.brand;
      }
      const label = [result.color, result.size && `Gr. ${result.size}`].filter(Boolean).join(" · ");
      setStatus(`✓ Erkannt${label ? `: ${label}` : ""}`, "pos");
    } catch (err) {
      setStatus(`Erkennung fehlgeschlagen: ${err.message}`, "warn");
    }
  }

  $("[data-add-row]", root).addEventListener("click", () => {
    rows.push({ id: uuid() });
    renderRows();
  });
  form.elements.total_price.addEventListener("input", () => {
    const total = parseAmount(form.elements.total_price.value) || 0;
    const shares = splitEvenly(total, rows.length);
    rowsEl.querySelectorAll(".bundle-row__end strong").forEach((el, i) => (el.textContent = money(shares[i])));
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    busy(form.querySelector("[type=submit]"), async () => {
      try {
        const total = parseAmount(form.elements.total_price.value);
        if (total === null) throw new Error("Bitte den Gesamtpreis eingeben.");
        const d = store.state.settings.defaults;
        const entries = rows.map((r) => {
          const el = rowsEl.querySelector(`[data-row="${r.id}"]`);
          const entry = {
            product_type: el.querySelector("[name=product_type]").value,
            brand: el.querySelector("[name=brand]").value.trim(),
            color: (r.ai && r.ai.color) || "",
            size: (r.ai && r.ai.size) || "",
            cut: d.cut,
            length: d.length,
            condition: d.condition,
            photos: pickers.get(r.id) ? pickers.get(r.id).getBlobs() : [],
          };
          // Mit erkannter Produktart entsteht direkt ein fertiger Entwurf
          if (entry.product_type) {
            entry.title = buildTitle(entry, store.state.settings);
            entry.description = buildDescription(entry, store.state.settings);
            entry.status = "draft";
          }
          return entry;
        });
        const { purchase, items } = await store.createPurchase(
          {
            total_price: total,
            purchased_at: form.elements.purchased_at.value,
            source: form.elements.source.value.trim(),
            paid_by: form.elements.paid_by.value,
            notes: form.elements.notes.value.trim(),
          },
          entries
        );
        toast("Einkauf gespeichert", "success");
        navigate(items.length === 1 ? `/items/${items[0].id}` : `/purchases/${purchase.id}`, { replace: true });
      } catch (err) {
        errorToast(err);
      }
    });
  });

  renderRows();
}

/* ------------------------------------------------------------------------ */
/* Einkauf-Detail                                                           */
/* ------------------------------------------------------------------------ */

export function purchaseView(root, { id }) {
  const p = store.getPurchase(id);
  if (!p) {
    mount(root, emptyState({ title: "Einkauf nicht gefunden", action: html`<a class="btn" href="#/purchases">Zu den Einkäufen</a>` }));
    return;
  }
  const items = store.itemsOfPurchase(id);
  const sumItems = items.reduce((s, i) => s + Number(i.cost || 0), 0);

  mount(
    root,
    html`${pageHeader({
        back: "#/purchases",
        title: items.length === 1 ? store.itemLabel(items[0]) : `Bundle · ${items.length} Artikel`,
        subtitle: `Einkauf vom ${date(p.purchased_at)}`,
      })}
      <div class="grid-sidebar">
        <form class="panel form" id="purchase-edit" novalidate>
          <h2 class="panel__title">Einkauf</h2>
          <label class="field">
            <span class="field__label">Gesamtpreis (€)</span>
            <input class="input input--money" name="total_price" inputmode="decimal" value="${amountInput(p.total_price)}" />
          </label>
          <label class="field">
            <span class="field__label">Gekauft am</span>
            <input class="input" type="date" name="purchased_at" value="${p.purchased_at}" />
          </label>
          <label class="field">
            <span class="field__label">Gekauft bei / wo</span>
            <input class="input" name="source" value="${p.source}" autocomplete="off" />
          </label>
          <div class="field">
            <span class="field__label">Wer hat bezahlt?</span>
            ${segmented("paid_by", p.paid_by, { split: true })}
          </div>
          <label class="field">
            <span class="field__label">Notiz</span>
            <input class="input" name="notes" value="${p.notes}" autocomplete="off" />
          </label>
          <button type="submit" class="btn btn--primary btn--block">Speichern</button>
          <button type="button" class="btn btn--danger-ghost btn--block" data-delete>${icon("trash")} Einkauf löschen</button>
        </form>

        <section class="panel">
          <div class="panel__head">
            <h2 class="panel__title">Preis pro Artikel</h2>
            ${items.length > 1 ? html`<button class="btn btn--secondary btn--sm" data-even>Gleichmäßig verteilen</button>` : ""}
          </div>
          ${items.length
            ? html`<div class="cost-table">
                ${items.map(
                  (it) => html`<div class="cost-row">
                    <a href="#/items/${it.id}" class="cost-row__item">
                      ${photoImg(it.photos && it.photos[0], "", "thumb")}
                      <span>
                        <span class="strong">${itemNumber(it.number)} ${store.itemLabel(it)}</span>
                        ${statusBadge(it.status)}
                      </span>
                    </a>
                    <input class="input input--money cost-row__input" data-cost="${it.id}" inputmode="decimal" value="${amountInput(it.cost)}" aria-label="Einkaufspreis" />
                  </div>`
                )}
              </div>
              <div class="cost-sum" data-sum></div>
              ${items.length > 1 ? html`<button class="btn btn--primary" data-save-costs>Aufteilung speichern</button>` : ""}`
            : html`<p class="muted">Zu diesem Einkauf gibt es keine Artikel mehr.</p>`}
        </section>
      </div>`
  );
  hydratePhotos(root);

  const costInputs = [...root.querySelectorAll("[data-cost]")];
  function updateSum() {
    const el = $("[data-sum]", root);
    if (!el) return;
    const sum = costInputs.reduce((s, i) => s + (parseAmount(i.value) || 0), 0);
    const total = Number(p.total_price);
    const diff = Math.round((total - sum) * 100) / 100;
    mount(
      el,
      diff === 0
        ? html`<span class="pos">${icon("check")} Summe ${money(sum)} passt zum Gesamtpreis</span>`
        : html`<span class="warn">Summe ${money(sum)} – ${diff > 0 ? "noch" : "zu viel:"} ${money(Math.abs(diff))} ${diff > 0 ? "nicht verteilt" : ""}</span>`
    );
  }
  costInputs.forEach((i) => i.addEventListener("input", updateSum));
  updateSum();

  const evenBtn = $("[data-even]", root);
  if (evenBtn) {
    evenBtn.addEventListener("click", () => {
      const shares = splitEvenly(p.total_price, costInputs.length);
      costInputs.forEach((i, idx) => (i.value = amountInput(shares[idx])));
      updateSum();
    });
  }

  const saveCosts = $("[data-save-costs]", root);
  if (saveCosts) {
    saveCosts.addEventListener("click", () =>
      busy(saveCosts, async () => {
        try {
          const costs = {};
          for (const i of costInputs) {
            const v = parseAmount(i.value);
            if (v === null) throw new Error("Bitte für jeden Artikel einen Preis eingeben.");
            costs[i.dataset.cost] = v;
          }
          await store.setItemCosts(costs);
          toast("Aufteilung gespeichert", "success");
          render();
        } catch (err) {
          errorToast(err);
        }
      })
    );
  }

  const form = $("#purchase-edit", root);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    busy(form.querySelector("[type=submit]"), async () => {
      try {
        const total = parseAmount(form.elements.total_price.value);
        if (total === null) throw new Error("Bitte einen gültigen Gesamtpreis eingeben.");
        await store.updatePurchase(p.id, {
          total_price: total,
          purchased_at: form.elements.purchased_at.value || p.purchased_at,
          source: form.elements.source.value.trim(),
          paid_by: form.elements.paid_by.value,
          notes: form.elements.notes.value.trim(),
        });
        // Einzelkauf: Artikelpreis mitziehen
        if (items.length === 1 && Number(items[0].cost) !== total) {
          await store.setItemCosts({ [items[0].id]: total });
        }
        toast("Einkauf gespeichert", "success");
        render();
      } catch (err) {
        errorToast(err);
      }
    });
  });

  $("[data-delete]", root).addEventListener("click", async () => {
    const ok = await confirmDialog({
      title: "Einkauf löschen?",
      message: items.length
        ? `Der Einkauf und alle ${items.length} zugehörigen Artikel inklusive Fotos werden endgültig gelöscht.`
        : "Der Einkauf wird endgültig gelöscht.",
      confirmLabel: "Endgültig löschen",
      danger: true,
    });
    if (!ok) return;
    try {
      await store.deletePurchase(p.id, { withItems: true });
      toast("Einkauf gelöscht");
      navigate("/purchases", { replace: true });
    } catch (err) {
      errorToast(err);
    }
  });
}
