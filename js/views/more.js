/** „Mehr“-Seite für die Handy-Navigation. */
import { html, mount, $ } from "../lib/html.js";
import { icon } from "../lib/icons.js";
import * as store from "../data/store.js";
import { pageHeader } from "./components.js";

export function moreView(root) {
  const links = [
    ["#/sales", "tag", "Verkäufe", "Gewinn pro Artikel und Monat"],
    ["#/balance", "scale", "Ausgleich", "Wer schuldet wem wie viel"],
    ["#/analytics", "chart", "Trendradar", "Statistiken, Top-Marken & Kategorien"],
    ["#/purchases", "bag", "Einkäufe", "Alle Einkäufe und Bundles"],
    ["#/settings", "settings", "Einstellungen", "Vorlagen, Preisliste, Export"],
  ];
  const standalone =
    (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;
  mount(
    root,
    html`${pageHeader({ title: "Mehr" })}
      ${standalone
        ? ""
        : html`<section class="panel install-card">
            <img src="img/icon-192.png" alt="" width="56" height="56" />
            <div>
              <h2 class="panel__title">Als App installieren</h2>
              <p class="muted small" style="margin:4px 0 0">
                iPhone/iPad: In Safari unten auf <strong>Teilen</strong> tippen → <strong>Zum Home-Bildschirm</strong>.
                Dann öffnet sich Vinted Desk wie eine echte App – im Vollbild, mit eigenem Icon.
              </p>
            </div>
          </section>`}
      <div class="list">
        ${links.map(
          ([href, ic, title, sub]) => html`<a class="list-row" href="${href}">
            <span class="list-row__icon">${icon(ic)}</span>
            <div class="list-row__main">
              <div class="list-row__title">${title}</div>
              <div class="muted small">${sub}</div>
            </div>
            ${icon("arrowRight", "muted")}
          </a>`
        )}
        <button class="list-row" data-logout-more>
          <span class="list-row__icon">${icon("logout")}</span>
          <div class="list-row__main">
            <div class="list-row__title">Abmelden</div>
            <div class="muted small">Angemeldet als ${store.partnerName(store.me())}</div>
          </div>
        </button>
      </div>`
  );
  $("[data-logout-more]", root).addEventListener("click", () => {
    document.querySelector("[data-logout]").click();
  });
}
