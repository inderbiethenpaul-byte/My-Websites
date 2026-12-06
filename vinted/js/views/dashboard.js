/** Übersicht: Gewinn, Lagerwert, offener Ausgleich, Kennzahlen, Aktivitäten. */
import { html, mount } from "../lib/html.js";
import { icon } from "../lib/icons.js";
import { money, monthLabel, today, relativeTime } from "../lib/format.js";
import { salesSummary, stockValue, partnerBalance } from "../lib/calc.js";
import * as store from "../data/store.js";
import { pageHeader, itemCard, hydratePhotos, emptyState } from "./components.js";

export function dashboardView(root) {
  const s = store.state;
  const month = today().slice(0, 7);
  const thisMonth = salesSummary(s.items, month);
  const total = salesSummary(s.items);
  const stock = stockValue(s.items);
  const balance = partnerBalance(s);
  const counts = {
    stock: s.items.filter((i) => i.status === "stock").length,
    draft: s.items.filter((i) => i.status === "draft").length,
    online: s.items.filter((i) => i.status === "online").length,
    sold: s.items.filter((i) => i.status === "sold").length,
  };
  const recent = s.items.filter((i) => i.status !== "sold").slice(0, 6);
  const hour = new Date().getHours();
  const greeting = hour < 11 ? "Guten Morgen" : hour < 18 ? "Hallo" : "Guten Abend";

  mount(
    root,
    html`${pageHeader({
        title: `${greeting}, ${store.partnerName(store.me())}`,
        subtitle: "Hier ist euer aktueller Stand.",
        actions: html`<a class="btn btn--primary" href="#/new">${icon("plus")} Neues Listing</a>`,
      })}

      <section class="kpis">
        <article class="kpi kpi--hero">
          <div class="kpi__head">${icon("trend")} Gewinn ${monthLabel(month)}</div>
          <div class="kpi__value ${thisMonth.profit < 0 ? "neg" : ""}">${money(thisMonth.profit)}</div>
          <div class="kpi__foot">
            <span>pro Person <strong>${money(thisMonth.profitPerPerson)}</strong></span>
            <span class="muted">Gesamt ${money(total.profit)} · je ${money(total.profitPerPerson)}</span>
          </div>
        </article>

        <article class="kpi">
          <div class="kpi__head">${icon("box")} Lagerwert</div>
          <div class="kpi__value">${money(stock.value)}</div>
          <div class="kpi__foot muted">${stock.count} ${stock.count === 1 ? "Artikel" : "Artikel"} noch nicht verkauft</div>
        </article>

        <a class="kpi kpi--link" href="#/balance">
          <div class="kpi__head">${icon("scale")} Offener Ausgleich</div>
          ${balance.debtor
            ? html`<div class="kpi__value">${money(balance.amount)}</div>
                <div class="kpi__foot">
                  <span><strong>${store.partnerName(balance.debtor)}</strong> zahlt an <strong>${store.partnerName(balance.creditor)}</strong></span>
                </div>`
            : html`<div class="kpi__value pos">Ausgeglichen</div>
                <div class="kpi__foot muted">Niemand schuldet etwas</div>`}
        </a>
      </section>

      <section class="stats-row">
        ${[
          ["Im Lager", counts.stock, "#/items?status=stock"],
          ["Entwürfe", counts.draft, "#/items?status=draft"],
          ["Online", counts.online, "#/items?status=online"],
          ["Verkauft", counts.sold, "#/sales"],
        ].map(
          ([label, n, href]) => html`<a class="stat" href="${href}">
            <span class="stat__value">${n}</span>
            <span class="stat__label">${label}</span>
          </a>`
        )}
        <div class="stat">
          <span class="stat__value">${money(total.revenue)}</span>
          <span class="stat__label">Umsatz gesamt</span>
        </div>
      </section>

      <div class="dash-grid">
        <section class="panel">
          <div class="panel__head">
            <h2 class="panel__title">Zuletzt hinzugefügt</h2>
            <a class="link" href="#/items">Alle ansehen</a>
          </div>
          ${recent.length
            ? html`<div class="item-grid item-grid--compact">${recent.map(itemCard)}</div>`
            : emptyState({
                title: "Noch keine Artikel",
                text: "Leg deinen ersten Artikel an – mit Fotos, Einkaufspreis und Beschreibung.",
                action: html`<a class="btn btn--primary" href="#/new">${icon("plus")} Neues Listing</a>`,
              })}
        </section>

        <section class="panel">
          <div class="panel__head"><h2 class="panel__title">Neueste Aktivitäten</h2></div>
          ${s.activity.length
            ? html`<ul class="activity">
                ${s.activity.slice(0, 8).map(
                  (a) => html`<li class="activity__item">
                    <span class="avatar avatar--sm">${store.partnerName(a.actor).slice(0, 1)}</span>
                    <div>
                      <div><strong>${store.partnerName(a.actor)}</strong> ${a.text}</div>
                      <div class="muted small">${relativeTime(a.created_at)}</div>
                    </div>
                  </li>`
                )}
              </ul>`
            : html`<p class="muted">Noch keine Aktivitäten.</p>`}
        </section>
      </div>`
  );
  hydratePhotos(root);
}
