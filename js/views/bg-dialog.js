/**
 * Dialog „Hintergrund entfernen“: freistellen, Hintergrund wählen, Vorschau,
 * dann ersetzen oder als zusätzliches Foto übernehmen.
 * Ergebnis: { blob, mode: "replace" | "add" } oder undefined (abgebrochen).
 */
import { html } from "../lib/html.js";
import { icon } from "../lib/icons.js";
import { openDialog, errorToast } from "../lib/ui.js";
import { cutout, compose, BACKGROUNDS } from "../lib/bg-remove.js";
import { compressImage } from "../lib/images.js";

export function bgDialog(sourceBlob, { allowAdd = true } = {}) {
  return openDialog({
    title: "Hintergrund entfernen",
    content: html`<div class="bg-tool">
      <div class="bg-tool__stage" data-stage>
        <div class="bg-tool__busy" data-busy>
          <span class="ai-spinner"></span>
          <span data-status>Wird vorbereitet …</span>
          <div class="bg-tool__bar"><div data-bar></div></div>
          <span class="muted small">Läuft direkt auf deinem Gerät – das Foto wird nicht hochgeladen.</span>
        </div>
        <img data-preview alt="Vorschau mit neuem Hintergrund" hidden />
      </div>
      <div class="bg-tool__swatches" role="radiogroup" aria-label="Hintergrund" data-swatches hidden>
        ${BACKGROUNDS.map(
          (b, i) => html`<label class="bg-swatch">
            <input type="radio" name="bg" value="${b.key}" ${i === 0 ? "checked" : ""} />
            <span class="bg-swatch__chip bg-swatch__chip--${b.key}"></span>
            <span class="small">${b.label}</span>
          </label>`
        )}
      </div>
      <div class="dialog__actions" data-actions hidden>
        ${allowAdd ? html`<button type="button" class="btn btn--secondary" data-add>${icon("plus")} Als neues Foto</button>` : ""}
        <button type="button" class="btn btn--primary" data-replace>${icon("check")} Foto ersetzen</button>
      </div>
    </div>`,
    async onMount(dialog, close) {
      const $ = (s) => dialog.querySelector(s);
      let cut = null;
      let current = null;
      let url = null;

      async function preview(key) {
        current = await compressImage(await compose(cut, key));
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(current);
        $("[data-preview]").src = url;
      }
      dialog.addEventListener("close", () => url && URL.revokeObjectURL(url));

      try {
        cut = await cutout(sourceBlob, (text, pct) => {
          $("[data-status]").textContent = text;
          $("[data-bar]").style.width = `${Math.round(pct * 100)}%`;
        });
        await preview("white");
        $("[data-busy]").hidden = true;
        $("[data-preview]").hidden = false;
        $("[data-swatches]").hidden = false;
        $("[data-actions]").hidden = false;
      } catch (err) {
        errorToast(new Error(`Freistellen hat nicht geklappt: ${err.message || err}`));
        close();
        return;
      }
      $("[data-swatches]").addEventListener("change", (e) => preview(e.target.value).catch(errorToast));
      $("[data-replace]").addEventListener("click", () => close({ blob: current, mode: "replace" }));
      const add = $("[data-add]");
      if (add) add.addEventListener("click", () => close({ blob: current, mode: "add" }));
    },
  });
}
