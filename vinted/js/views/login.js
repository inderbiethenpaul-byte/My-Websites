/** Anmeldung (Supabase) bzw. Auswahl der Person im lokalen Modus. */
import { html, mount, $ } from "../lib/html.js";
import { icon } from "../lib/icons.js";
import * as store from "../data/store.js";
import { busy, errorToast } from "../lib/ui.js";
import { DEFAULT_SETTINGS } from "../lib/defaults.js";

export function loginView(app, { onSuccess }) {
  const local = store.state.mode === "local";
  const names = DEFAULT_SETTINGS.partners;

  mount(
    app,
    html`<div class="login">
      <div class="login__card">
        <div class="brand brand--lg">
          <span class="brand__mark">V</span>
          <span class="brand__name">Vinted Desk</span>
        </div>
        ${local
          ? html`<h1 class="login__title">Wer bist du?</h1>
              <p class="muted">
                Die App läuft im <strong>lokalen Modus</strong>: Alles wird nur in diesem Browser
                gespeichert. Sobald Supabase verbunden ist, meldet ihr euch hier mit E-Mail und
                Passwort an.
              </p>
              <div class="login__choices">
                ${["a", "b"].map(
                  (k) => html`<button class="choice" data-partner="${k}">
                    <span class="avatar avatar--lg">${names[k].slice(0, 1)}</span>
                    <span>${names[k]}</span>
                    ${icon("arrowRight")}
                  </button>`
                )}
              </div>`
          : html`<h1 class="login__title">Anmelden</h1>
              <p class="muted">Nur für ${names.a} und ${names.b}.</p>
              <form class="form" id="login-form">
                <label class="field">
                  <span class="field__label">E-Mail</span>
                  <input class="input" type="email" name="email" autocomplete="username" required />
                </label>
                <label class="field">
                  <span class="field__label">Passwort</span>
                  <input class="input" type="password" name="password" autocomplete="current-password" required />
                </label>
                <button class="btn btn--primary btn--block" type="submit">Anmelden</button>
              </form>`}
      </div>
    </div>`
  );

  if (local) {
    app.querySelectorAll("[data-partner]").forEach((b) =>
      b.addEventListener("click", () =>
        busy(b, async () => {
          try {
            await store.signIn({ partner: b.dataset.partner });
            onSuccess();
          } catch (err) {
            errorToast(err);
          }
        })
      )
    );
  } else {
    const form = $("#login-form", app);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      busy(form.querySelector("button"), async () => {
        try {
          await store.signIn({ email: fd.get("email"), password: fd.get("password") });
          onSuccess();
        } catch (err) {
          errorToast(
            /invalid/i.test(err.message) ? new Error("E-Mail oder Passwort ist falsch.") : err
          );
        }
      });
    });
  }
}
