/** Neues Listing: Fotos + Artikeldaten + Einkauf in einem Schritt. */
import { html, mount, $ } from "../lib/html.js";
import { icon } from "../lib/icons.js";
import * as store from "../data/store.js";
import { navigate } from "../router.js";
import { busy, errorToast, toast } from "../lib/ui.js";
import { pageHeader, photoPicker } from "./components.js";
import { listingForm } from "./listing-form.js";
import { aiBox, runAi, scanLabel } from "./ai-box.js";

export function newListingView(root) {
  mount(
    root,
    html`${pageHeader({
        title: "Neues Listing",
        subtitle: "Fotos hochladen – die KI erkennt den Artikel, Titel und Beschreibung entstehen aus eurer Vorlage. Du setzt nur noch den Preis.",
      })}
      <div class="listing-layout">
        <div class="listing-layout__side">
          <section class="panel sticky">
            <h2 class="panel__title">Fotos</h2>
            <div id="photos"></div>
            <p class="muted small">Das erste Foto wird zum Titelbild. Mit ${icon("wand")} entfernst du den Hintergrund.</p>
            ${store.aiAvailable()
              ? html`<button type="button" class="btn btn--secondary btn--block" data-label>${icon("tag")} Etikett scannen</button>`
              : ""}
            <div id="ai-box"></div>
          </section>
        </div>
        <div class="listing-layout__main">
          <div id="form"></div>
          <div class="action-bar">
            <button class="btn btn--ghost" data-save="stock">Nur ins Lager</button>
            <button class="btn btn--secondary" data-save="draft">Als Entwurf speichern</button>
            <button class="btn btn--primary" data-save="vinted">${icon("send")} Für Vinted vorbereiten</button>
          </div>
        </div>
      </div>`
  );

  const box = aiBox($("#ai-box", root), { onRetry: () => analyze(true) });
  let lastCount = 0;
  let timer = null;

  async function analyze(overwrite = false) {
    const result = await runAi(box, picker.getBlobs());
    if (result) lf.applyAi(result, { overwrite });
  }

  const picker = photoPicker($("#photos", root), {
    onChange(count) {
      if (!store.aiAvailable()) return;
      // Nur bei neu hinzugefügten Fotos automatisch erkennen (kurz warten, falls mehrere kommen)
      if (count > lastCount) {
        clearTimeout(timer);
        timer = setTimeout(() => analyze(false), 400);
      }
      lastCount = count;
    },
  });
  const lf = listingForm($("#form", root), { withPurchase: true });
  box.set(store.aiAvailable() ? "idle" : "unavailable");

  const labelBtn = $("[data-label]", root);
  if (labelBtn) {
    labelBtn.addEventListener("click", async () => {
      const result = await scanLabel(box, picker.getBlobs());
      if (result) {
        // Marke und Größe vom Etikett sind verlässlicher als vom Foto
        lf.applyAi(result, { force: ["brand", "size"] });
        toast("Etikett erkannt", "success");
      }
    });
  }

  root.querySelectorAll("[data-save]").forEach((btn) =>
    btn.addEventListener("click", () =>
      busy(btn, async () => {
        try {
          const v = lf.values();
          const mode = btn.dataset.save;
          const { purchase, ...fields } = v;
          const { items } = await store.createPurchase(
            { ...purchase, total_price: fields.cost },
            [{ ...fields, status: mode === "stock" ? "stock" : "draft", photos: picker.getBlobs() }]
          );
          toast(mode === "stock" ? "Im Lager gespeichert" : "Entwurf gespeichert", "success");
          navigate(mode === "vinted" ? `/items/${items[0].id}/vinted` : `/items/${items[0].id}`, { replace: true });
        } catch (err) {
          errorToast(err);
        }
      })
    )
  );
}
