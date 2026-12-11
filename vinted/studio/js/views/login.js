/** Anmeldung – derselbe Login wie bei Vinted Desk. */
import { html, mount, $ } from "../../../js/lib/html.js";
import { busy, errorToast } from "../../../js/lib/ui.js";
import * as store from "../store.js";

export function loginView(app, { onSuccess }) {
  mount(
    app,
    html`<div class="login">
      <div class="login__card">
        <div class="brand brand--lg">
          <span class="brand__mark">L</span>
          <span class="brand__name">Listing Studio</span>
        </div>
        <h1 class="login__title">Anmelden</h1>
        <p class="muted">Mit demselben Login wie bei Vinted Desk.</p>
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
        </form>
      </div>
    </div>`
  );

  const form = $("#login-form", app);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    busy(form.querySelector("button"), async () => {
      try {
        await store.signIn({ email: fd.get("email"), password: fd.get("password") });
        onSuccess();
      } catch (err) {
        errorToast(/invalid/i.test(err.message) ? new Error("E-Mail oder Passwort ist falsch.") : err);
      }
    });
  });
}
