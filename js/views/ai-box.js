/** Kleine Statusanzeige für die KI-Erkennung (läuft, erkannt, Fehler). */
import { html, mount } from "../lib/html.js";
import { icon } from "../lib/icons.js";
import * as store from "../data/store.js";
import { compressImage, isImage } from "../lib/images.js";

export function aiBox(container, { onRetry } = {}) {
  function set(state, data = {}) {
    if (state === "unavailable") {
      mount(
        container,
        html`<div class="ai-note">${icon("sparkle")}<span><strong>KI-Erkennung</strong> funktioniert nur mit Supabase-Verbindung.</span></div>`
      );
      return;
    }
    if (state === "idle") {
      mount(
        container,
        html`<div class="ai-note">${icon("sparkle")}<span><strong>KI-Erkennung:</strong> Sobald du Fotos hinzufügst, werden Produktart, Marke, Farbe und Größe automatisch erkannt.</span></div>`
      );
      return;
    }
    if (state === "busy") {
      mount(
        container,
        html`<div class="ai-note is-busy"><span class="ai-spinner"></span><span>${data.text || "Fotos werden analysiert …"}</span></div>`
      );
      return;
    }
    if (state === "done") {
      const r = data.result;
      const type = store.state.settings.productTypes.find((t) => t.key === r.product_type);
      const parts = [type && type.label, r.brand, r.color, r.size && `Gr. ${r.size}`].filter(Boolean);
      mount(
        container,
        html`<div class="ai-note ai-note--ok">
          ${icon("check")}
          <span>
            <strong>Erkannt:</strong> ${parts.join(" · ") || "nichts Eindeutiges"}
            ${r.confidence ? html`<span class="muted"> (Sicherheit: ${r.confidence})</span>` : ""}
            ${r.notes ? html`<br /><span class="muted">${r.notes}</span>` : ""}
            <br /><span class="muted">Bitte kurz prüfen – erkannte Felder sind blau markiert.</span>
            ${onRetry ? html`<br /><button type="button" class="link-btn" data-ai-retry>${icon("sparkle")} Erneut erkennen</button>` : ""}
          </span>
        </div>`
      );
    }
    if (state === "error") {
      mount(
        container,
        html`<div class="ai-note ai-note--error">
          ${icon("x")}
          <span>
            <strong>Erkennung fehlgeschlagen:</strong> ${data.message}
            ${onRetry ? html`<br /><button type="button" class="link-btn" data-ai-retry>Nochmal versuchen</button>` : ""}
          </span>
        </div>`
      );
    }
    const retry = container.querySelector("[data-ai-retry]");
    if (retry && onRetry) retry.addEventListener("click", onRetry);
  }
  return { set };
}

const retryNote = (box) => (n, secs) =>
  box.set("busy", { text: `Google ist gerade ausgelastet – neuer Versuch (${n}/3) in ${secs} Sekunden …` });

/** Führt die Erkennung aus und zeigt den Status in der Box an. */
export async function runAi(box, blobs) {
  box.set("busy");
  try {
    const result = await store.analyzePhotos(blobs, { onRetry: retryNote(box) });
    box.set("done", { result });
    return result;
  } catch (err) {
    box.set("error", { message: err.message || String(err) });
    return null;
  }
}

/** Öffnet die Kamera (bzw. Fotoauswahl) für ein einzelnes Foto. */
export function pickPhoto() {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.setAttribute("capture", "environment");
    input.addEventListener("change", () => resolve(input.files[0] && isImage(input.files[0]) ? input.files[0] : null));
    input.addEventListener("cancel", () => resolve(null));
    input.click();
  });
}

/**
 * Etikett scannen: Foto vom Etikett + (bis zu 3) Artikelfotos an die KI.
 * Das Etikett-Foto wird nicht ins Listing übernommen.
 */
export async function scanLabel(box, otherBlobs = []) {
  const file = await pickPhoto();
  if (!file) return null;
  box.set("busy");
  try {
    const label = await compressImage(file);
    const result = await store.analyzePhotos([label, ...otherBlobs.slice(0, 3)], { onRetry: retryNote(box) });
    box.set("done", { result });
    return result;
  } catch (err) {
    box.set("error", { message: err.message || String(err) });
    return null;
  }
}
