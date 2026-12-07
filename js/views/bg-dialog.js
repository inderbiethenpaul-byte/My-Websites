/**
 * Dialog „Hintergrund ändern“ für ein oder mehrere Fotos:
 * alle freistellen → Hintergrund wählen (Beton, Studio, eigener Boden …) →
 * für alle übernehmen. Ergebnis: { blobs, mode: "replace" | "add" } oder undefined.
 */
import { html, mount } from "../lib/html.js";
import { icon } from "../lib/icons.js";
import { openDialog, errorToast, toast } from "../lib/ui.js";
import { cutout, compose, backgroundThumb, BACKGROUNDS } from "../lib/bg-remove.js";
import { compressImage, isImage } from "../lib/images.js";
import * as store from "../data/store.js";

const LAST_KEY = "vinted-desk:last-bg";

async function loadBackgrounds() {
  const custom = await Promise.all(
    store.customBackgrounds().map(async (c) => {
      const blob = await store.photoBlob(c.path).catch(() => null);
      return blob ? { key: `custom:${c.id}`, id: c.id, label: c.name, kind: "image", blob } : null;
    })
  );
  const list = [...custom.filter(Boolean), ...BACKGROUNDS];
  for (const bg of list) bg.thumb = await backgroundThumb(bg);
  return list;
}

export function bgDialog(sourceBlobs, { allowAdd = true } = {}) {
  const blobs = Array.isArray(sourceBlobs) ? sourceBlobs : [sourceBlobs];
  const many = blobs.length > 1;
  return openDialog({
    title: many ? `Hintergrund für ${blobs.length} Fotos` : "Hintergrund ändern",
    wide: true,
    content: html`<div class="bg-tool">
      <div class="bg-tool__stage">
        <div class="bg-tool__busy" data-busy>
          <span class="ai-spinner"></span>
          <span data-status>Wird vorbereitet …</span>
          <div class="bg-tool__bar"><div data-bar></div></div>
          <span class="muted small">Läuft direkt auf deinem Gerät – die Fotos werden dafür nicht hochgeladen.</span>
        </div>
        <img data-preview alt="Vorschau mit neuem Hintergrund" hidden />
      </div>
      <div class="bg-tool__strip" data-strip hidden></div>
      <div data-picker hidden>
        <div class="bg-tool__label small muted">Hintergrund</div>
        <div class="bg-tool__swatches" role="radiogroup" aria-label="Hintergrund" data-swatches></div>
      </div>
      <div class="dialog__actions" data-actions hidden>
        ${allowAdd ? html`<button type="button" class="btn btn--secondary" data-add>${icon("plus")} ${many ? "Als neue Fotos" : "Als neues Foto"}</button>` : ""}
        <button type="button" class="btn btn--primary" data-replace>${icon("check")} ${many ? "Für alle übernehmen" : "Foto ersetzen"}</button>
      </div>
    </div>`,
    async onMount(dialog, close) {
      const $ = (s) => dialog.querySelector(s);
      const cuts = [];
      let backgrounds = [];
      let selected = null;
      let shown = 0;
      let url = null;
      let seq = 0;

      const setStatus = (text, pct) => {
        $("[data-status]").textContent = text;
        $("[data-bar]").style.width = `${Math.round(pct * 100)}%`;
      };

      async function preview() {
        const my = ++seq;
        const out = await compose(cuts[shown], selected);
        if (my !== seq) return;
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(out);
        $("[data-preview]").src = url;
      }
      dialog.addEventListener("close", () => url && URL.revokeObjectURL(url));

      function renderSwatches() {
        mount(
          $("[data-swatches]"),
          html`${backgrounds.map(
              (b) => html`<div class="bg-swatch">
                <label>
                  <input type="radio" name="bg" value="${b.key}" ${b === selected ? "checked" : ""} />
                  <img class="bg-swatch__chip" src="${b.thumb}" alt="" />
                  <span class="small">${b.label}</span>
                </label>
                ${b.id ? html`<button type="button" class="bg-swatch__del" data-del="${b.id}" aria-label="${b.label} löschen">${icon("x")}</button>` : ""}
              </div>`
            )}
            <label class="bg-swatch bg-swatch--upload">
              <input type="file" accept="image/*" data-upload />
              <span class="bg-swatch__chip">${icon("plus")}</span>
              <span class="small">Eigener Boden</span>
            </label>`
        );
      }

      function renderStrip() {
        if (!many) return;
        $("[data-strip]").hidden = false;
        mount(
          $("[data-strip]"),
          html`${blobs.map(
            (_, i) => html`<button type="button" class="bg-tool__thumb ${i === shown ? "is-active" : ""}" data-show="${i}" aria-label="Foto ${i + 1} ansehen">${i + 1}</button>`
          )}`
        );
      }

      try {
        for (let i = 0; i < blobs.length; i++) {
          const prefix = many ? `Foto ${i + 1} von ${blobs.length}: ` : "";
          cuts.push(
            await cutout(blobs[i], (text, pct) => setStatus(prefix + text, many ? (i + pct) / blobs.length : pct))
          );
          if (many) setStatus(`Foto ${i + 1} von ${blobs.length} fertig`, (i + 1) / blobs.length);
        }
        setStatus("Hintergründe werden vorbereitet …", 1);
        backgrounds = await loadBackgrounds();
        const last = localStorage.getItem(LAST_KEY);
        selected = backgrounds.find((b) => b.key === last) || backgrounds.find((b) => b.key === "concrete");
        await preview();
        renderSwatches();
        renderStrip();
        $("[data-busy]").hidden = true;
        $("[data-preview]").hidden = false;
        $("[data-picker]").hidden = false;
        $("[data-actions]").hidden = false;
      } catch (err) {
        errorToast(new Error(`Freistellen hat nicht geklappt: ${err.message || err}`));
        close();
        return;
      }

      dialog.addEventListener("change", async (e) => {
        if (e.target.name === "bg") {
          selected = backgrounds.find((b) => b.key === e.target.value);
          localStorage.setItem(LAST_KEY, selected.key);
          preview().catch(errorToast);
        }
        if (e.target.matches("[data-upload]")) {
          const file = e.target.files[0];
          if (!file || !isImage(file)) return;
          try {
            const label = e.target.closest("label").querySelector("span.small");
            label.textContent = "Wird gespeichert …";
            const name = prompt("Name für den Hintergrund (z. B. „Hectors Boden“):", "Eigener Boden");
            const blob = await compressImage(file);
            const saved = await store.addCustomBackground(blob, name || "Eigener Boden");
            const bg = { key: `custom:${saved.id}`, id: saved.id, label: saved.name, kind: "image", blob };
            bg.thumb = await backgroundThumb(bg);
            backgrounds.unshift(bg);
            selected = bg;
            localStorage.setItem(LAST_KEY, bg.key);
            renderSwatches();
            await preview();
            toast("Hintergrund gespeichert – auch Hector sieht ihn", "success");
          } catch (err) {
            errorToast(err);
            renderSwatches();
          }
        }
      });

      dialog.addEventListener("click", async (e) => {
        const show = e.target.closest("[data-show]");
        if (show) {
          shown = Number(show.dataset.show);
          renderStrip();
          preview().catch(errorToast);
        }
        const del = e.target.closest("[data-del]");
        if (del) {
          const bg = backgrounds.find((b) => b.id === del.dataset.del);
          if (!bg || !confirm(`„${bg.label}“ löschen?`)) return;
          try {
            await store.removeCustomBackground(bg.id);
            backgrounds = backgrounds.filter((b) => b !== bg);
            if (selected === bg) {
              selected = backgrounds.find((b) => b.key === "concrete");
              preview().catch(errorToast);
            }
            renderSwatches();
          } catch (err) {
            errorToast(err);
          }
        }
      });

      async function finish(mode, button) {
        button.disabled = true;
        const out = [];
        try {
          for (let i = 0; i < cuts.length; i++) {
            button.textContent = many ? `Foto ${i + 1} von ${cuts.length} …` : "Wird erstellt …";
            out.push(await compressImage(await compose(cuts[i], selected)));
          }
          close({ blobs: out, mode });
        } catch (err) {
          errorToast(err);
          button.disabled = false;
        }
      }
      $("[data-replace]").addEventListener("click", (e) => finish("replace", e.currentTarget));
      const add = $("[data-add]");
      if (add) add.addEventListener("click", (e) => finish("add", e.currentTarget));
    },
  });
}
