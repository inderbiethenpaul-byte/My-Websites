/** Einstiegspunkt: Anmeldung prüfen, App-Rahmen aufbauen, Routen registrieren. */
import { html, mount, $, $$ } from "./lib/html.js";
import { icon } from "./lib/icons.js";
import * as store from "./data/store.js";
import * as router from "./router.js";
import { errorToast } from "./lib/ui.js";

import { loginView } from "./views/login.js";
import { dashboardView } from "./views/dashboard.js";
import { itemsView } from "./views/items.js";
import { itemView } from "./views/item.js";
import { newListingView } from "./views/new-listing.js";
import { publishView } from "./views/publish.js";
import { purchasesView, purchaseView, newPurchaseView } from "./views/purchases.js";
import { salesView } from "./views/sales.js";
import { balanceView } from "./views/balance.js";
import { settingsView } from "./views/settings.js";
import { moreView } from "./views/more.js";
import { analyticsView } from "./views/analytics.js";

const NAV = [
  { path: "/", label: "Übersicht", icon: "dashboard" },
  { path: "/items", label: "Lager & Listings", short: "Lager", icon: "box" },
  { path: "/new", label: "Neues Listing", short: "Neu", icon: "plus", primary: true },
  { path: "/purchases", label: "Einkäufe", icon: "bag" },
  { path: "/sales", label: "Verkäufe", icon: "tag" },
  { path: "/balance", label: "Ausgleich", icon: "scale" },
  { path: "/analytics", label: "Trendradar", icon: "chart" },
  { path: "/settings", label: "Einstellungen", icon: "settings" },
];

const MOBILE_NAV = ["/", "/items", "/new", "/purchases", "/more"];

function isActive(navPath, path) {
  if (navPath === "/") return path === "/";
  return path === navPath || path.startsWith(navPath + "/");
}

function renderShell(app) {
  const s = store.state;
  const name = store.partnerName(store.me());
  mount(
    app,
    html`<div class="shell">
      <aside class="sidebar" aria-label="Hauptnavigation">
        <div class="brand">
          <span class="brand__mark">V</span>
          <span class="brand__name">Vinted Desk</span>
        </div>
        <nav class="sidebar__nav">
          ${NAV.map(
            (n) => html`<a class="nav-link ${n.primary ? "nav-link--primary" : ""}" href="#${n.path}" data-nav="${n.path}">
              ${icon(n.icon)}<span>${n.label}</span>
            </a>`
          )}
        </nav>
        <div class="sidebar__foot">
          ${s.mode === "local" ? html`<span class="badge badge--warn">Lokaler Modus</span>` : ""}
          <div class="user-chip">
            <span class="avatar">${name.slice(0, 1)}</span>
            <span class="user-chip__name">${name}</span>
            <button class="icon-btn" data-logout title="Abmelden" aria-label="Abmelden">${icon("logout")}</button>
          </div>
        </div>
      </aside>

      <div class="main">
        ${s.mode === "local"
          ? html`<div class="local-banner">
              ${icon("sparkle")}
              <span><strong>Lokaler Modus:</strong> Daten bleiben nur in diesem Browser. Für Login und Sync zwischen Geräten Supabase verbinden (siehe Einstellungen).</span>
            </div>`
          : ""}
        <main id="view" class="view" tabindex="-1"></main>
      </div>

      <nav class="tabbar" aria-label="Navigation">
        ${MOBILE_NAV.map((p) => {
          const n = NAV.find((x) => x.path === p) || { path: "/more", label: "Mehr", icon: "more" };
          return html`<a class="tab ${n.primary ? "tab--primary" : ""}" href="#${n.path}" data-nav="${n.path}">
            <span class="tab__icon">${icon(n.icon)}</span>
            <span class="tab__label">${n.short || n.label}</span>
          </a>`;
        })}
      </nav>
    </div>`
  );

  $("[data-logout]", app).addEventListener("click", async () => {
    await store.signOut();
    boot();
  });

}

// Aktiven Menüpunkt markieren (einmalig registriert)
document.addEventListener("route", (e) => {
  const path = e.detail.path;
  $$("[data-nav]").forEach((a) => {
    let active = isActive(a.dataset.nav, path);
    if (a.dataset.nav === "/more") {
      active = ["/more", "/sales", "/balance", "/analytics", "/settings"].some((p) => isActive(p, path));
    }
    a.classList.toggle("is-active", active);
    if (active) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
});

function registerRoutes() {
  router.route("/", dashboardView);
  router.route("/items", itemsView);
  router.route("/items/:id", itemView);
  router.route("/items/:id/vinted", publishView);
  router.route("/new", newListingView);
  router.route("/purchases", purchasesView);
  router.route("/purchases/new", newPurchaseView);
  router.route("/purchases/:id", purchaseView);
  router.route("/sales", salesView);
  router.route("/balance", balanceView);
  router.route("/analytics", analyticsView);
  router.route("/settings", settingsView);
  router.route("/more", moreView);
  router.fallback(dashboardView);
}

/**
 * Startbildschirm: läuft ca. 6 Sekunden (Logo, Name, Ladebalken).
 * Antippen überspringt ihn; bei "Bewegung reduzieren" verschwindet er sofort.
 */
const SPLASH_MS = 6000;
function closeSplash() {
  const el = document.getElementById("splash");
  if (!el || el.classList.contains("is-out")) return;
  el.classList.add("is-out");
  setTimeout(() => el.remove(), 700);
}
(() => {
  const el = document.getElementById("splash");
  if (el) el.addEventListener("click", closeSplash);
})();
function hideSplash() {
  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  setTimeout(closeSplash, reduced ? 0 : Math.max(0, SPLASH_MS - performance.now()));
}

async function boot() {
  const app = $("#app");
  try {
    await bootInner(app);
  } finally {
    hideSplash();
  }
}

async function bootInner(app) {
  try {
    const session = await store.init();
    if (!session) {
      loginView(app, { onSuccess: boot });
      return;
    }
    renderShell(app);
    await router.start($("#view"));
  } catch (err) {
    errorToast(err);
    mount(
      app,
      html`<div class="boot-error">
        <h1>Die App konnte nicht starten</h1>
        <p class="muted">${err.message || String(err)}</p>
        <button class="btn btn--primary" onclick="location.reload()">Neu laden</button>
      </div>`
    );
  }
}

registerRoutes();
boot();
