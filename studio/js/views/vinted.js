/**
 * „Für Vinted kopieren“: Fotos sichern, Angaben antippen zum Kopieren.
 * Es wird NICHTS automatisch veröffentlicht – du stellst den Artikel selbst
 * in der Vinted-App ein und bestätigst danach hier, dass er online ist.
 */
import { html, mount, $ } from "../../../js/lib/html.js";
import { icon } from "../../../js/lib/icons.js";
import { amountInput } from "../../../js/lib/format.js";
import { findType } from "../../../js/lib/template.js";
import { navigate } from "../../../js/router.js";
import { copyText, errorToast, toast } from "../../../js/lib/ui.js";
import { pageHeader, emptyState } from "../../../js/views/components.js";
import * as store from "../store.js";

const VINTED_NEW_ITEM_URL = "https://www.vinted.de/items/new";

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

export async function vintedView(root, { id }) {
  const listing = await store.getListing(id);
  if (!listing) {
    mount(root, emptyState({ title: "Listing nicht gefunden", action: html`<a class="btn btn--primary" href="#/">Zur Übersicht</a>` }));
    return;
  }
  const type = findType(store.state.settings, listing.product_type);
  const fields = [
    ["Titel", listing.title],
    ["Beschreibung", listing.description, true],
    ["Kategorie", type ? type.label : ""],
    ["Marke", listing.brand],
    ["Größe", listing.size],
    ["Zustand", listing.condition],
    ["Farbe", listing.color],
    ["Preis", listing.price !== null && listing.price !== undefined ? amountInput(listing.price) : ""],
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
  const urls = listing.photos.map((b) => URL.createObjectURL(b));
  const stamp = String(listing.title || "listing").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 30) || "listing";
  // Dateien vorab bereitstellen: Safari öffnet das Teilen-Menü nur direkt nach dem Antippen
  const files = listing.photos.map((b, i) => new File([b], `${stamp}-${i + 1}.jpg`, { type: "image/jpeg" }));

  mount(
    root,
    html`${pageHeader({
        back: `#/l/${listing.id}`,
        title: "Für Vinted kopieren",
        subtitle: "Alles antippen zum Kopieren, dann in der Vinted-App einfügen.",
      })}

      ${missing.length
        ? html`<div class="notice notice--warn">
            <span>Noch leer: <strong>${missing.join(", ")}</strong> – <a class="link" href="#/l/${listing.id}">jetzt ergänzen</a></span>
          </div>`
        : ""}

      <div class="publish-layout">
        <div>
          <section class="panel">
            <div class="panel__head">
              <h2 class="panel__title">1 · Fotos</h2>
              ${files.length
                ? html`<button class="btn btn--secondary btn--sm" data-save-photos>${icon("download")} Alle Fotos sichern</button>`
                : ""}
            </div>
            ${files.length
              ? html`<div class="publish-photos">
                  ${urls.map((u, i) => html`<img src="${u}" alt="Foto ${i + 1}" />`)}
                </div>
                <p class="muted small">Auf dem iPhone: „Alle Fotos sichern“ → „${files.length > 1 ? "Bilder" : "Bild"} sichern“. Danach in Vinted aus der Galerie auswählen.</p>`
              : html`<p class="muted">Noch keine Fotos. <a class="link" href="#/l/${listing.id}">Fotos hinzufügen</a></p>`}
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
              ${steps.map((s, i) => html`<li><label><input type="checkbox" data-step="${i}" /> <span>${s}</span></label></li>`)}
            </ul>
            ${listing.status === "online"
              ? html`<div class="notice notice--ok">${icon("check")} Ist als online markiert.</div>`
              : html`<button class="btn btn--primary btn--block" data-online>${icon("check")} Ist auf Vinted online</button>
                  <p class="muted small center">Erst tippen, wenn du den Artikel bei Vinted veröffentlicht hast.</p>`}
          </section>
        </div>
      </div>`
  );

  root.querySelectorAll("[data-copy]").forEach((b) =>
    b.addEventListener("click", () => {
      const [label, value] = fields[Number(b.dataset.copy)];
      copyText(value, label);
      b.classList.add("is-copied");
    })
  );

  const saveBtn = $("[data-save-photos]", root);
  if (saveBtn) saveBtn.addEventListener("click", () => savePhotos(files).catch(errorToast));

  const onlineBtn = $("[data-online]", root);
  if (onlineBtn) {
    onlineBtn.addEventListener("click", async () => {
      try {
        await store.saveListing({ ...listing, status: "online", online_at: new Date().toISOString() });
        toast("Als online markiert", "success");
        navigate("/", { replace: true });
      } catch (err) {
        errorToast(err);
      }
    });
  }

  return () => urls.forEach((u) => URL.revokeObjectURL(u));
}
