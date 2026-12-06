/**
 * „Für Vinted vorbereiten“: alles zum Übertragen in die Vinted-App.
 * Es wird NICHTS automatisch veröffentlicht – ihr fügt die Daten selbst bei
 * Vinted ein und bestätigt danach hier, dass der Artikel online ist.
 */
import { html, mount, $ } from "../lib/html.js";
import { icon } from "../lib/icons.js";
import { amountInput, itemNumber } from "../lib/format.js";
import { findType } from "../lib/template.js";
import * as store from "../data/store.js";
import { navigate } from "../router.js";
import { busy, copyText, errorToast, toast } from "../lib/ui.js";
import { pageHeader, hydratePhotos, emptyState } from "./components.js";

const VINTED_NEW_ITEM_URL = "https://www.vinted.de/items/new";

async function loadPhotoFiles(item) {
  const blobs = await Promise.all(item.photos.map((p) => store.photoBlob(p)));
  return blobs.map(
    (b, i) => new File([b], `artikel-${item.number}-${i + 1}.jpg`, { type: "image/jpeg" })
  );
}

/**
 * Die Dateien werden vorab geladen, damit das Teilen-Menü direkt beim
 * Antippen öffnet (Safari erlaubt es nur unmittelbar nach einer Berührung).
 */
async function savePhotos(files) {
  // iPhone/iPad: Teilen-Menü → „Bilder sichern“ legt alle Fotos in die Galerie
  if (navigator.canShare && navigator.canShare({ files })) {
    try {
      await navigator.share({ files });
      return;
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }
  }
  for (const file of files) {
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  toast(`${files.length} Fotos heruntergeladen`, "success");
}

export function publishView(root, { id }) {
  const item = store.getItem(id);
  if (!item) {
    mount(root, emptyState({ title: "Artikel nicht gefunden" }));
    return;
  }
  const type = findType(store.state.settings, item.product_type);

  const fields = [
    ["Titel", item.title],
    ["Beschreibung", item.description, true],
    ["Kategorie", type ? type.label : ""],
    ["Marke", item.brand],
    ["Größe", item.size],
    ["Zustand", item.condition],
    ["Farbe", item.color],
    ["Preis", item.price !== null && item.price !== undefined ? amountInput(item.price) : ""],
  ];
  const missing = fields.filter(([, v]) => !v).map(([l]) => l);
  const steps = [
    "Fotos in Vinted hochladen",
    "Titel einfügen",
    "Beschreibung einfügen",
    "Kategorie wählen",
    "Marke, Größe, Zustand & Farbe wählen",
    "Preis einfügen",
    "Auf Vinted hochladen",
  ];

  mount(
    root,
    html`${pageHeader({
        back: `#/items/${item.id}`,
        title: "Für Vinted vorbereiten",
        subtitle: `${itemNumber(item.number)} · ${store.itemLabel(item)} – alles antippen zum Kopieren, dann in Vinted einfügen.`,
      })}

      ${missing.length
        ? html`<div class="notice notice--warn">
            Noch leer: <strong>${missing.join(", ")}</strong>.
            <a class="link" href="#/items/${item.id}">Jetzt ergänzen</a>
          </div>`
        : ""}

      <div class="publish-layout">
        <div>
          <section class="panel">
            <div class="panel__head">
              <h2 class="panel__title">1 · Fotos</h2>
              ${item.photos && item.photos.length
                ? html`<button class="btn btn--secondary btn--sm" data-save-photos>${icon("download")} Alle Fotos sichern</button>`
                : ""}
            </div>
            ${item.photos && item.photos.length
              ? html`<div class="publish-photos">
                  ${item.photos.map((p, i) => html`<img data-photo="${p}" alt="Foto ${i + 1}" />`)}
                </div>
                <p class="muted small">Auf dem iPhone: „Alle Fotos sichern“ → „Bilder sichern“. Danach in Vinted aus der Galerie auswählen.</p>`
              : html`<p class="muted">Noch keine Fotos. <a class="link" href="#/items/${item.id}">Fotos hinzufügen</a></p>`}
          </section>

          <section class="panel">
            <h2 class="panel__title">2 · Angaben kopieren</h2>
            <div class="copy-list">
              ${fields.map(
                ([label, value, long], i) => html`<button class="copy-row ${long ? "copy-row--long" : ""}" data-copy="${i}" ${value ? "" : "disabled"}>
                  <span class="copy-row__label">${label}</span>
                  <span class="copy-row__value">${value || "—"}</span>
                  <span class="copy-row__icon">${icon("copy")}</span>
                </button>`
              )}
            </div>
          </section>
        </div>

        <div>
          <section class="panel sticky">
            <h2 class="panel__title">3 · Auf Vinted einstellen</h2>
            <a class="btn btn--secondary btn--block" href="${VINTED_NEW_ITEM_URL}" target="_blank" rel="noopener">
              Vinted öffnen ${icon("arrowRight")}
            </a>
            <ul class="checklist">
              ${steps.map(
                (s, i) => html`<li><label><input type="checkbox" data-step="${i}" /> <span>${s}</span></label></li>`
              )}
            </ul>
            <p class="muted small">Konto: <strong>${store.partnerName(item.vinted_account)}</strong></p>
            ${item.status === "online" || item.status === "sold"
              ? html`<div class="notice notice--ok">${icon("check")} Dieser Artikel ist bereits als online markiert.</div>`
              : html`<button class="btn btn--primary btn--block" data-online>${icon("check")} Ist auf Vinted online</button>
                  <p class="muted small center">Erst drücken, wenn ihr den Artikel bei Vinted veröffentlicht habt.</p>`}
          </section>
        </div>
      </div>`
  );

  hydratePhotos(root);

  root.querySelectorAll("[data-copy]").forEach((b) =>
    b.addEventListener("click", () => {
      const [label, value] = fields[Number(b.dataset.copy)];
      copyText(value, label);
      b.classList.add("is-copied");
    })
  );

  const savePhotosBtn = $("[data-save-photos]", root);
  if (savePhotosBtn) {
    let files = null;
    savePhotosBtn.disabled = true;
    loadPhotoFiles(item)
      .then((f) => {
        files = f;
        savePhotosBtn.disabled = false;
      })
      .catch(errorToast);
    savePhotosBtn.addEventListener("click", () => {
      if (files) savePhotos(files).catch(errorToast);
    });
  }

  const onlineBtn = $("[data-online]", root);
  if (onlineBtn) {
    onlineBtn.addEventListener("click", () =>
      busy(onlineBtn, async () => {
        try {
          await store.markOnline(item.id);
          toast("Als online markiert", "success");
          navigate(`/items/${item.id}`, { replace: true });
        } catch (err) {
          errorToast(err);
        }
      })
    );
  }
}
