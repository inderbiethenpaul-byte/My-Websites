/** Neues Listing: Fotos + Artikeldaten + Einkauf in einem Schritt. */
import { html, mount, $ } from "../lib/html.js";
import { icon } from "../lib/icons.js";
import * as store from "../data/store.js";
import { navigate } from "../router.js";
import { busy, errorToast, toast } from "../lib/ui.js";
import { pageHeader, photoPicker } from "./components.js";
import { listingForm } from "./listing-form.js";

export function newListingView(root) {
  mount(
    root,
    html`${pageHeader({
        title: "Neues Listing",
        subtitle: "Fotos hochladen, Angaben prüfen – Titel und Beschreibung entstehen automatisch aus eurer Vorlage.",
      })}
      <div class="listing-layout">
        <div class="listing-layout__side">
          <section class="panel sticky">
            <h2 class="panel__title">Fotos</h2>
            <div id="photos"></div>
            <p class="muted small">Das erste Foto wird zum Titelbild. Bilder werden automatisch verkleinert.</p>
            <div class="ai-note">
              ${icon("sparkle")}
              <span><strong>KI-Erkennung</strong> von Marke, Farbe und Größe folgt in Etappe 2.</span>
            </div>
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

  const picker = photoPicker($("#photos", root));
  const lf = listingForm($("#form", root), { withPurchase: true });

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
