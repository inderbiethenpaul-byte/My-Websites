/** Dialog „Als verkauft markieren“ – Preis ist vorausgefüllt, Gewinn wird live angezeigt. */
import { html, mount, $ } from "../lib/html.js";
import { money, parseAmount, amountInput, today } from "../lib/format.js";
import * as store from "../data/store.js";
import { openDialog, busy, errorToast, toast } from "../lib/ui.js";
import { segmented } from "./components.js";
import { PLATFORMS } from "../lib/defaults.js";
import { celebrate } from "../lib/fx.js";

export function soldDialog(item) {
  return openDialog({
    title: `Verkauft: ${store.itemLabel(item)}`,
    content: html`<form class="form" id="sold-form" novalidate>
      <div class="grid-2">
        <label class="field">
          <span class="field__label">Verkaufspreis (€)</span>
          <input class="input input--money" name="sale_price" inputmode="decimal" value="${amountInput(item.price)}" required />
        </label>
        <label class="field">
          <span class="field__label">Verkauft am</span>
          <input class="input" type="date" name="sold_at" value="${today()}" />
        </label>
      </div>
      <div class="field">
        <span class="field__label">Wer hat das Geld bekommen?</span>
        ${segmented("received_by", item.vinted_account || store.state.settings.defaultAccount, { split: true })}
      </div>
      <label class="field">
        <span class="field__label">Verkauft über</span>
        <select class="input" name="platform">
          ${PLATFORMS.map((p) => html`<option ${p === "Vinted" ? "selected" : ""}>${p}</option>`)}
        </select>
      </label>
      <label class="field">
        <span class="field__label">Sonstige Kosten (€, optional)</span>
        <input class="input input--money" name="extra_costs" inputmode="decimal" placeholder="0,00" />
      </label>
      <div class="profit-preview" data-profit></div>
      <div class="dialog__actions">
        <button type="button" class="btn btn--ghost" data-action="close">Abbrechen</button>
        <button type="submit" class="btn btn--primary">Verkauf speichern</button>
      </div>
    </form>`,
    onMount(el, close) {
      const form = $("#sold-form", el);
      const update = () => {
        const price = parseAmount(form.elements.sale_price.value);
        const extra = parseAmount(form.elements.extra_costs.value) || 0;
        const box = $("[data-profit]", form);
        if (price === null) return mount(box, "");
        const profit = price - Number(item.cost || 0) - extra;
        mount(
          box,
          html`<span>Gewinn</span>
            <strong class="${profit >= 0 ? "pos" : "neg"}">${money(profit)}</strong>
            <span class="muted">→ ${money(profit / 2)} pro Person</span>`
        );
      };
      form.addEventListener("input", update);
      update();
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        busy(form.querySelector("[type=submit]"), async () => {
          try {
            const sale_price = parseAmount(form.elements.sale_price.value);
            if (sale_price === null) throw new Error("Bitte den Verkaufspreis eingeben.");
            const row = await store.markSold(item.id, {
              sale_price,
              sold_at: form.elements.sold_at.value,
              received_by: form.elements.received_by.value,
              extra_costs: parseAmount(form.elements.extra_costs.value) || 0,
              platform: form.elements.platform.value,
            });
            toast("Verkauf gespeichert 🎉", "success");
            celebrate({ sound: store.state.settings.sound !== false });
            close(row);
          } catch (err) {
            errorToast(err);
          }
        });
      });
    },
  });
}
