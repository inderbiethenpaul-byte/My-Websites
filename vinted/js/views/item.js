/** Artikel-Detail: Fotos, Status, Bearbeiten, Verkauf, Löschen. */
import { html, mount, $ } from "../lib/html.js";
import { icon } from "../lib/icons.js";
import { money, date, itemNumber } from "../lib/format.js";
import { itemProfit, daysOnline, reducedPrice } from "../lib/calc.js";
import { STATUSES } from "../lib/defaults.js";
import * as store from "../data/store.js";
import { navigate, render } from "../router.js";
import { busy, confirmDialog, errorToast, toast } from "../lib/ui.js";
import { compressImage, isImage } from "../lib/images.js";
import { pageHeader, statusBadge, hydratePhotos, emptyState } from "./components.js";
import { listingForm } from "./listing-form.js";
import { soldDialog } from "./sold-dialog.js";
import { aiBox, runAi, scanLabel } from "./ai-box.js";
import { bgDialog } from "./bg-dialog.js";

export function itemView(root, { id }) {
  const item = store.getItem(id);
  if (!item) {
    mount(root, emptyState({ title: "Artikel nicht gefunden", action: html`<a class="btn" href="#/items">Zur Übersicht</a>` }));
    return;
  }
  const profit = itemProfit(item);
  const isStale =
    item.status === "online" && item.listed_at &&
    daysOnline(item) >= (Number(store.state.settings.staleDays) || 30);
  const purchase = item.purchase_id ? store.getPurchase(item.purchase_id) : null;

  mount(
    root,
    html`${pageHeader({
        back: "#/items",
        title: html`<span class="num-tag">${itemNumber(item.number)}</span> ${store.itemLabel(item)}`,
        subtitle: html`${statusBadge(item.status)} ${purchase ? html`<span class="muted">· gekauft am ${date(purchase.purchased_at)}${purchase.source ? ` bei ${purchase.source}` : ""}</span>` : ""}`,
      })}
      <div class="listing-layout">
        <div class="listing-layout__side">
          <section class="panel">
            <h2 class="panel__title">Fotos</h2>
            <div class="photo-picker">
              ${(item.photos || []).map(
                (p, i) => html`<div class="photo-thumb">
                  <img data-photo="${p}" alt="Foto ${i + 1}" />
                  ${i === 0 ? html`<span class="photo-thumb__badge">Titelbild</span>` : ""}
                  <div class="photo-thumb__tools">
                    ${i > 0 ? html`<button class="icon-btn icon-btn--sm" data-first="${p}" title="Als Titelbild">${icon("up")}</button>` : ""}
                    <button class="icon-btn icon-btn--sm" data-bg="${p}" title="Hintergrund entfernen" aria-label="Hintergrund entfernen">${icon("wand")}</button>
                    <button class="icon-btn icon-btn--sm" data-remove-photo="${p}" title="Foto löschen" aria-label="Foto löschen">${icon("x")}</button>
                  </div>
                </div>`
              )}
              ${(item.photos || []).length > 1
                ? html`<button type="button" class="photo-all-bg" data-bg-all>${icon("wand")}<span>Hintergrund für alle</span></button>`
                : ""}
              <label class="photo-add">
                <input type="file" accept="image/*" multiple hidden data-add-photos />
                ${icon("camera")}<span>Fotos hinzufügen</span>
              </label>
            </div>
            ${store.aiAvailable() && item.photos && item.photos.length
              ? html`<button class="btn btn--secondary btn--block btn--sm" data-ai>${icon("sparkle")} Mit KI erkennen</button>`
              : ""}
            ${store.aiAvailable()
              ? html`<button class="btn btn--secondary btn--block btn--sm" data-label>${icon("tag")} Etikett scannen</button>
                  <div id="ai-box"></div>`
              : ""}
          </section>

          ${isStale
            ? html`<section class="panel stale-panel">
                <h2 class="panel__title">${icon("bell")} Seit ${daysOnline(item)} Tagen online</h2>
                <p class="muted small">Noch nicht verkauft. Vorschlag: Preis um ca. 10 % senken. Denk daran, den Preis auch bei Vinted zu ändern.</p>
                ${item.price
                  ? html`<button class="btn btn--primary btn--block" data-reduce="${reducedPrice(item.price)}">
                      Preis auf ${money(reducedPrice(item.price))} senken
                    </button>`
                  : ""}
                <button class="btn btn--ghost btn--block" data-keep-price>Preis lassen, später erinnern</button>
              </section>`
            : ""}

          <section class="panel status-panel">
            <h2 class="panel__title">Status</h2>
            ${item.status === "sold"
              ? html`<dl class="facts">
                  <div><dt>Verkauft am</dt><dd>${date(item.sold_at)}</dd></div>
                  <div><dt>Verkaufspreis</dt><dd>${money(item.sale_price)}</dd></div>
                  <div><dt>Einkaufspreis</dt><dd>${money(item.cost)}</dd></div>
                  ${Number(item.extra_costs) ? html`<div><dt>Sonstige Kosten</dt><dd>${money(item.extra_costs)}</dd></div>` : ""}
                  <div><dt>Gewinn</dt><dd class="${profit >= 0 ? "pos" : "neg"}"><strong>${money(profit)}</strong> · je ${money(profit / 2)}</dd></div>
                  <div><dt>Geld erhalten</dt><dd>${store.partnerName(item.received_by)}</dd></div>
                  <div><dt>Verkauft über</dt><dd>${item.platform || "Vinted"}</dd></div>
                  <div><dt>Versand</dt><dd>${item.shipped_at ? html`<span class="pos">versendet ${date(item.shipped_at)}</span>` : html`<span class="warn">noch offen</span>`}</dd></div>
                </dl>
                ${item.shipped_at
                  ? html`<button class="btn btn--ghost btn--block" data-ship="0">Versand zurücksetzen</button>`
                  : html`<button class="btn btn--primary btn--block" data-ship="1">${icon("truck")} Als versendet markieren</button>`}
                <button class="btn btn--ghost btn--block" data-unsold>${icon("undo")} Verkauf rückgängig</button>`
              : html`<label class="field">
                    <span class="field__label">Status ändern</span>
                    <select class="input" data-status>
                      ${["stock", "draft", "online"].map(
                        (s) => html`<option value="${s}" ${s === item.status ? "selected" : ""}>${STATUSES[s].label}</option>`
                      )}
                    </select>
                  </label>
                  <a class="btn btn--secondary btn--block" href="#/items/${item.id}/vinted">${icon("send")} Für Vinted vorbereiten</a>
                  <button class="btn btn--primary btn--block" data-sold>${icon("check")} Als verkauft markieren</button>`}
            <button class="btn btn--danger-ghost btn--block" data-delete>${icon("trash")} Artikel löschen</button>
          </section>
        </div>

        <div class="listing-layout__main">
          <div id="form"></div>
          <div class="action-bar">
            <button class="btn btn--primary" data-save>${icon("check")} Änderungen speichern</button>
          </div>
        </div>
      </div>`
  );

  hydratePhotos(root);
  const lf = listingForm($("#form", root), { item });

  const aiHolder = $("#ai-box", root);
  const box = aiHolder ? aiBox(aiHolder) : null;
  const labelBtn = $("[data-label]", root);
  if (labelBtn && box) {
    labelBtn.addEventListener("click", async () => {
      try {
        const others = await Promise.all((item.photos || []).slice(0, 3).map((p) => store.photoBlob(p)));
        const result = await scanLabel(box, others.filter(Boolean));
        if (result) {
          lf.applyAi(result, { force: ["brand", "size"] });
          toast("Etikett erkannt – prüfen und speichern", "success");
        }
      } catch (err) {
        errorToast(err);
      }
    });
  }

  const aiBtn = $("[data-ai]", root);
  if (aiBtn && box) {
    aiBtn.addEventListener("click", () =>
      busy(aiBtn, async () => {
        try {
          const blobs = await Promise.all(item.photos.slice(0, 4).map((p) => store.photoBlob(p)));
          const result = await runAi(box, blobs);
          if (result) {
            lf.applyAi(result, { overwrite: true });
            toast("Erkannt – prüfen und speichern", "success");
          }
        } catch (err) {
          errorToast(err);
        }
      })
    );
  }

  $("[data-save]", root).addEventListener("click", (e) =>
    busy(e.currentTarget, async () => {
      try {
        const v = lf.values();
        const patch = { ...v };
        // Ein Artikel im Lager mit fertigem Titel wird automatisch zum Entwurf
        if (item.status === "stock" && v.title && v.description) patch.status = "draft";
        await store.updateItem(item.id, patch);
        toast("Gespeichert", "success");
        render();
      } catch (err) {
        errorToast(err);
      }
    })
  );

  const statusSelect = $("[data-status]", root);
  if (statusSelect) {
    statusSelect.addEventListener("change", async () => {
      try {
        if (statusSelect.value === "online") await store.markOnline(item.id);
        else await store.updateItem(item.id, { status: statusSelect.value });
        toast("Status geändert", "success");
        render();
      } catch (err) {
        errorToast(err);
      }
    });
  }

  const soldBtn = $("[data-sold]", root);
  if (soldBtn) {
    soldBtn.addEventListener("click", async () => {
      if (await soldDialog(store.getItem(item.id))) render();
    });
  }

  const shipBtn = $("[data-ship]", root);
  if (shipBtn) {
    shipBtn.addEventListener("click", () =>
      busy(shipBtn, async () => {
        try {
          await store.markShipped(item.id, shipBtn.dataset.ship === "1");
          render();
        } catch (err) {
          errorToast(err);
        }
      })
    );
  }

  const reduceBtn = $("[data-reduce]", root);
  if (reduceBtn) {
    reduceBtn.addEventListener("click", () =>
      busy(reduceBtn, async () => {
        try {
          await store.priceChecked(item.id, Number(reduceBtn.dataset.reduce));
          toast("Preis gesenkt – bitte auch bei Vinted ändern", "success");
          render();
        } catch (err) {
          errorToast(err);
        }
      })
    );
  }
  const keepBtn = $("[data-keep-price]", root);
  if (keepBtn) {
    keepBtn.addEventListener("click", () =>
      busy(keepBtn, async () => {
        try {
          await store.priceChecked(item.id);
          toast("Okay – du wirst später wieder erinnert");
          render();
        } catch (err) {
          errorToast(err);
        }
      })
    );
  }

  const unsoldBtn = $("[data-unsold]", root);
  if (unsoldBtn) {
    unsoldBtn.addEventListener("click", async () => {
      const ok = await confirmDialog({
        title: "Verkauf rückgängig machen?",
        message: "Der Artikel wird wieder auf „Online“ gesetzt. Verkaufspreis und Datum werden entfernt.",
        confirmLabel: "Rückgängig machen",
      });
      if (!ok) return;
      try {
        await store.undoSold(item.id);
        render();
      } catch (err) {
        errorToast(err);
      }
    });
  }

  $("[data-delete]", root).addEventListener("click", async () => {
    const siblings = item.purchase_id ? store.itemsOfPurchase(item.purchase_id).length : 0;
    const ok = await confirmDialog({
      title: "Artikel löschen?",
      message:
        siblings === 1
          ? "Der Artikel, seine Fotos und der zugehörige Einkauf werden endgültig gelöscht."
          : "Der Artikel und seine Fotos werden endgültig gelöscht. Der Einkauf (Bundle) bleibt bestehen.",
      confirmLabel: "Endgültig löschen",
      danger: true,
    });
    if (!ok) return;
    try {
      await store.deleteItem(item.id);
      toast("Artikel gelöscht");
      navigate("/items", { replace: true });
    } catch (err) {
      errorToast(err);
    }
  });

  $("[data-add-photos]", root).addEventListener("change", async (e) => {
    const label = e.target.parentElement.querySelector("span");
    label.textContent = "Wird hochgeladen …";
    try {
      const blobs = [];
      for (const file of [...e.target.files].filter(isImage)) blobs.push(await compressImage(file));
      await store.addItemPhotos(item.id, blobs);
      render();
    } catch (err) {
      errorToast(err);
      label.textContent = "Fotos hinzufügen";
    }
  });

  root.querySelectorAll("[data-remove-photo]").forEach((b) =>
    b.addEventListener("click", async () => {
      const ok = await confirmDialog({
        title: "Foto löschen?",
        message: "Das Foto wird endgültig gelöscht.",
        confirmLabel: "Löschen",
        danger: true,
      });
      if (!ok) return;
      try {
        await store.removeItemPhoto(item.id, b.dataset.removePhoto);
        render();
      } catch (err) {
        errorToast(err);
      }
    })
  );

  root.querySelectorAll("[data-bg]").forEach((b) =>
    b.addEventListener("click", async () => {
      try {
        const source = await store.photoBlob(b.dataset.bg);
        if (!source) throw new Error("Foto konnte nicht geladen werden.");
        const res = await bgDialog([source]);
        if (!res) return;
        await busy(b, async () => {
          if (res.mode === "replace") await store.replaceItemPhoto(item.id, b.dataset.bg, res.blobs[0]);
          else await store.addItemPhotos(item.id, res.blobs);
        });
        toast(res.mode === "replace" ? "Foto ersetzt" : "Freigestelltes Foto hinzugefügt", "success");
        render();
      } catch (err) {
        errorToast(err);
      }
    })
  );

  const allBgBtn = $("[data-bg-all]", root);
  if (allBgBtn) {
    allBgBtn.addEventListener("click", async () => {
      try {
        const paths = [...item.photos];
        const sources = await Promise.all(paths.map((p) => store.photoBlob(p)));
        if (sources.some((s) => !s)) throw new Error("Nicht alle Fotos konnten geladen werden.");
        const res = await bgDialog(sources);
        if (!res) return;
        await busy(allBgBtn, async () => {
          if (res.mode === "replace") {
            for (let i = 0; i < paths.length; i++) await store.replaceItemPhoto(item.id, paths[i], res.blobs[i]);
          } else {
            await store.addItemPhotos(item.id, res.blobs);
          }
        });
        toast(res.mode === "replace" ? "Alle Fotos aktualisiert" : "Neue Fotos hinzugefügt", "success");
        render();
      } catch (err) {
        errorToast(err);
      }
    });
  }

  root.querySelectorAll("[data-first]").forEach((b) =>
    b.addEventListener("click", async () => {
      const photos = [b.dataset.first, ...item.photos.filter((p) => p !== b.dataset.first)];
      try {
        await store.setItemPhotos(item.id, photos);
        render();
      } catch (err) {
        errorToast(err);
      }
    })
  );
}
