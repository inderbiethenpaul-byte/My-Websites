/** Verkäufe: alle verkauften Artikel mit Einkaufs-/Verkaufspreis und Gewinn. */
import { html, mount, $ } from "../lib/html.js";
import { money, date, monthKey, monthLabel, itemNumber } from "../lib/format.js";
import { itemProfit, salesSummary } from "../lib/calc.js";
import * as store from "../data/store.js";
import { icon } from "../lib/icons.js";
import { shareProfitXlsx, copyProfitTable } from "../lib/export.js";
import { pageHeader, emptyState, photoImg, hydratePhotos } from "./components.js";

export function salesView(root) {
  const sold = store.state.items
    .filter((i) => i.status === "sold")
    .sort((a, b) => String(b.sold_at).localeCompare(String(a.sold_at)));
  const months = [...new Set(sold.map((i) => monthKey(i.sold_at)).filter(Boolean))];
  let month = "";

  mount(
    root,
    html`${pageHeader({ title: "Verkäufe", subtitle: "Was ihr verkauft habt – und was hängen geblieben ist.",
      actions: sold.length
        ? html`<button class="btn btn--secondary btn--sm" data-export="copy">${icon("copy")} Kopieren</button>
            <button class="btn btn--primary btn--sm" data-export="xlsx">${icon("file")} Excel</button>`
        : "",
    })}
      ${sold.length
        ? html`<div class="toolbar">
              <div class="chips">
                <button class="chip is-active" data-month="">Gesamt</button>
                ${months.map((m) => html`<button class="chip" data-month="${m}">${monthLabel(m)}</button>`)}
              </div>
            </div>
            <div id="sales-summary"></div>
            <div id="sales-list"></div>`
        : emptyState({
            iconName: "tag",
            title: "Noch keine Verkäufe",
            text: "Sobald ihr einen Artikel als verkauft markiert, taucht er hier mit Gewinn auf.",
          })}`
  );
  if (!sold.length) return;

  function renderList() {
    root.querySelectorAll("[data-month]").forEach((b) => b.classList.toggle("is-active", b.dataset.month === month));
    const list = month ? sold.filter((i) => monthKey(i.sold_at) === month) : sold;
    const sum = salesSummary(list);
    const cost = list.reduce((s, i) => s + Number(i.cost || 0), 0);

    mount(
      $("#sales-summary", root),
      html`<div class="summary-strip">
        <div><span class="muted small">Verkäufe</span><strong>${sum.count}</strong></div>
        <div><span class="muted small">Umsatz</span><strong>${money(sum.revenue)}</strong></div>
        <div><span class="muted small">Einkauf</span><strong>${money(cost)}</strong></div>
        <div><span class="muted small">Gewinn</span><strong class="${sum.profit >= 0 ? "pos" : "neg"}">${money(sum.profit)}</strong></div>
        <div><span class="muted small">pro Person</span><strong>${money(sum.profitPerPerson)}</strong></div>
      </div>`
    );

    mount(
      $("#sales-list", root),
      html`<div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Artikel</th>
              <th>Verkauft</th>
              <th class="num">Einkauf</th>
              <th class="num">Verkauf</th>
              <th class="num">Gewinn</th>
              <th>Geld bei</th>
            </tr>
          </thead>
          <tbody>
            ${list.map((it) => {
              const profit = itemProfit(it);
              return html`<tr data-href="#/items/${it.id}">
                <td>
                  <a class="table-item" href="#/items/${it.id}">
                    ${photoImg(it.photos && it.photos[0], "", "thumb")}
                    <span><span class="muted small">${itemNumber(it.number)}</span><br />${store.itemLabel(it)}</span>
                  </a>
                </td>
                <td>${date(it.sold_at)}</td>
                <td class="num">${money(it.cost)}</td>
                <td class="num">${money(it.sale_price)}</td>
                <td class="num ${profit >= 0 ? "pos" : "neg"}"><strong>${money(profit)}</strong></td>
                <td>${store.partnerName(it.received_by)}</td>
              </tr>`;
            })}
          </tbody>
        </table>
      </div>`
    );
    hydratePhotos(root);
  }

  root.querySelectorAll("[data-month]").forEach((b) =>
    b.addEventListener("click", () => {
      month = b.dataset.month;
      renderList();
    })
  );
  renderList();
  root.querySelectorAll("[data-export]").forEach((b) =>
    b.addEventListener("click", () =>
      (b.dataset.export === "copy" ? copyProfitTable : shareProfitXlsx)(store.state, store.itemLabel)
    )
  );
}
