/** Listing Studio: Fotos rein, fertiges Vinted-Listing raus. */
import { html, mount, $, $$ } from "../../js/lib/html.js";
import { icon } from "../../js/lib/icons.js";
import * as router from "../../js/router.js";
import { errorToast } from "../../js/lib/ui.js";
import * as store from "./store.js";
import { startFromFiles } from "./actions.js";

import { loginView } from "./views/login.js";
import { homeView } from "./views/home.js";
import { editorView } from "./views/editor.js";
import { vintedView } from "./views/vinted.js";
import { settingsView } from "./views/settings.js";

async function logout() {
  await store.signOut();
  boot();
}

/** „Neu“ öffnet direkt die Fotoauswahl (ein Tipp statt zwei). */
const newButton = (cls, inner) => html`<label class="${cls}" data-new>
  <input type="file" accept="image/*" multiple hidden />
  ${inner}
</label>`;

function renderShell(app) {
  mount(
    app,
    html`<div class="shell shell--studio">
      <aside class="sidebar" aria-label="Hauptnavigation">
        <div class="brand">
          <span class="brand__mark">L</span>
          <span class="brand__name">Listing Studio</span>
        </div>
        <nav class="sidebar__nav">
          ${newButton("nav-link nav-link--primary", html`${icon("camera")}<span>Neues Listing</span>`)}
          <a class="nav-link" href="#/" data-nav="/">${icon("box")}<span>Meine Listings</span></a>
          <a class="nav-link" href="#/settings" data-nav="/settings">${icon("settings")}<span>Einstellungen</span></a>
        </nav>
        ${store.state.mode === "local"
          ? html`<div class="sidebar__foot"><span class="badge badge--warn">Lokaler Modus</span></div>`
          : ""}
      </aside>

      <div class="main">
        <main id="view" class="view" tabindex="-1"></main>
      </div>

      <nav class="tabbar tabbar--3" aria-label="Navigation">
        <a class="tab" href="#/" data-nav="/">
          <span class="tab__icon">${icon("box")}</span><span class="tab__label">Listings</span>
        </a>
        ${newButton("tab tab--primary", html`<span class="tab__icon">${icon("camera")}</span><span class="tab__label">Neu</span>`)}
        <a class="tab" href="#/settings" data-nav="/settings">
          <span class="tab__icon">${icon("settings")}</span><span class="tab__label">Einstellungen</span>
        </a>
      </nav>
    </div>`
  );

  $$("[data-new]", app).forEach((label) => {
    const input = label.querySelector("input");
    input.addEventListener("change", async () => {
      const files = [...input.files];
      input.value = "";
      await startFromFiles(files);
    });
  });
}

document.addEventListener("route", (e) => {
  const path = e.detail.path;
  $$("[data-nav]").forEach((a) => {
    const nav = a.dataset.nav;
    const active = nav === "/" ? path === "/" || path.startsWith("/l/") : path.startsWith(nav);
    a.classList.toggle("is-active", active);
    if (active) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
});

function registerRoutes() {
  router.route("/", homeView);
  router.route("/l/:id", editorView);
  router.route("/l/:id/vinted", vintedView);
  router.route("/settings", (root) => settingsView(root, { onLogout: logout }));
  router.fallback(homeView);
}

/* Startbildschirm: ca. 5 Sekunden, Antippen überspringt ihn. */
const SPLASH_MS = 5000;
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
  } finally {
    hideSplash();
  }
}

registerRoutes();
boot();
