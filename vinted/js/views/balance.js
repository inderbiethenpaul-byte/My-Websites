/** Ausgleich zwischen den beiden Partnern (50/50). */
import { html, mount, $ } from "../lib/html.js";
import { icon } from "../lib/icons.js";
import { money, date, today, parseAmount, amountInput } from "../lib/format.js";
import { partnerBalance } from "../lib/calc.js";
import * as store from "../data/store.js";
import { render } from "../router.js";
import { busy, confirmDialog, errorToast, openDialog, toast } from "../lib/ui.js";
import { pageHeader, segmented } from "./components.js";

export function balanceView(root) {
  const s = store.state;
  const b = partnerBalance(s);
  const name = store.partnerName;

  mount(
    root,
    html`${pageHeader({
        title: "Ausgleich",
        subtitle: "Damit am Ende alles genau 50/50 aufgeht.",
      })}

      <section class="balance-hero ${b.debtor ? "" : "is-even"}">
        ${b.debtor
          ? html`<div class="balance-hero__people">
                <span class="avatar avatar--lg">${name(b.debtor).slice(0, 1)}</span>
                <span class="balance-hero__arrow">${icon("arrowRight")}</span>
                <span class="avatar avatar--lg">${name(b.creditor).slice(0, 1)}</span>
              </div>
              <div class="balance-hero__amount">${money(b.amount)}</div>
              <p><strong>${name(b.debtor)}</strong> schuldet <strong>${name(b.creditor)}</strong> diesen Betrag.</p>
              <button class="btn btn--primary" data-settle>${icon("check")} Ausgleich eintragen</button>`
          : html`<div class="balance-hero__amount pos">Ausgeglichen</div>
              <p class="muted">Gerade schuldet niemand dem anderen etwas.</p>`}
      </section>

      <div class="grid-2 balance-grid">
        <section class="panel">
          <h2 class="panel__title">So kommt der Stand zustande</h2>
          <table class="table table--plain">
            <thead><tr><th></th><th class="num">${name("a")}</th><th class="num">${name("b")}</th></tr></thead>
            <tbody>
              <tr><td>Einkäufe bezahlt</td><td class="num">${money(b.paid.a)}</td><td class="num">${money(b.paid.b)}</td></tr>
              <tr><td>Verkaufserlöse erhalten</td><td class="num">${money(b.received.a)}</td><td class="num">${money(b.received.b)}</td></tr>
            </tbody>
          </table>
          <p class="muted small">
            Wer mehr eingekauft hat, bekommt die Hälfte der Differenz zurück. Wer Verkaufserlöse
            bekommen hat, gibt die Hälfte davon ab. Eingetragene Ausgleichszahlungen werden verrechnet.
          </p>
        </section>

        <section class="panel">
          <div class="panel__head">
            <h2 class="panel__title">Bisherige Ausgleiche</h2>
            <button class="btn btn--secondary btn--sm" data-settle-free>${icon("plus")} Eintragen</button>
          </div>
          ${s.settlements.length
            ? html`<ul class="list-plain">
                ${s.settlements.map(
                  (x) => html`<li class="settle-row">
                    <div>
                      <strong>${name(x.from_partner)}</strong> → ${name(x.to_partner)}
                      <div class="muted small">${date(x.settled_at)}${x.note ? ` · ${x.note}` : ""}</div>
                    </div>
                    <div class="settle-row__end">
                      <strong>${money(x.amount)}</strong>
                      <button class="icon-btn icon-btn--sm" data-delete-settlement="${x.id}" aria-label="Löschen">${icon("trash")}</button>
                    </div>
                  </li>`
                )}
              </ul>`
            : html`<p class="muted">Noch keine Ausgleichszahlungen.</p>`}
        </section>
      </div>`
  );

  const openSettle = (prefill) =>
    openDialog({
      title: "Ausgleich eintragen",
      content: html`<form class="form" id="settle-form" novalidate>
        <div class="field">
          <span class="field__label">Wer hat gezahlt?</span>
          ${segmented("from_partner", prefill.from || store.me())}
        </div>
        <div class="grid-2">
          <label class="field">
            <span class="field__label">Betrag (€)</span>
            <input class="input input--money" name="amount" inputmode="decimal" value="${amountInput(prefill.amount)}" />
          </label>
          <label class="field">
            <span class="field__label">Datum</span>
            <input class="input" type="date" name="settled_at" value="${today()}" />
          </label>
        </div>
        <label class="field">
          <span class="field__label">Notiz (optional)</span>
          <input class="input" name="note" placeholder="z. B. bar gegeben, PayPal" autocomplete="off" />
        </label>
        <div class="dialog__actions">
          <button type="button" class="btn btn--ghost" data-action="close">Abbrechen</button>
          <button type="submit" class="btn btn--primary">Speichern</button>
        </div>
      </form>`,
      onMount(el, close) {
        const form = $("#settle-form", el);
        form.addEventListener("submit", (e) => {
          e.preventDefault();
          busy(form.querySelector("[type=submit]"), async () => {
            try {
              const amount = parseAmount(form.elements.amount.value);
              if (!amount || amount <= 0) throw new Error("Bitte einen Betrag eingeben.");
              const from = form.elements.from_partner.value;
              await store.addSettlement({
                from_partner: from,
                to_partner: store.otherPartner(from),
                amount,
                settled_at: form.elements.settled_at.value,
                note: form.elements.note.value.trim(),
              });
              toast("Ausgleich gespeichert", "success");
              close(true);
            } catch (err) {
              errorToast(err);
            }
          });
        });
      },
    }).then((ok) => ok && render());

  const settleBtn = $("[data-settle]", root);
  if (settleBtn) settleBtn.addEventListener("click", () => openSettle({ from: b.debtor, amount: b.amount }));
  $("[data-settle-free]", root).addEventListener("click", () => openSettle({}));

  root.querySelectorAll("[data-delete-settlement]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      const ok = await confirmDialog({
        title: "Ausgleich löschen?",
        message: "Der Eintrag wird entfernt und der offene Betrag neu berechnet.",
        confirmLabel: "Löschen",
        danger: true,
      });
      if (!ok) return;
      try {
        await store.deleteSettlement(btn.dataset.deleteSettlement);
        render();
      } catch (err) {
        errorToast(err);
      }
    })
  );
}
