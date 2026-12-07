/** Übersicht: Gewinn, Lagerwert, offener Ausgleich, Kennzahlen, Aktivitäten. */
import { html, mount } from "../lib/html.js";
import { icon } from "../lib/icons.js";
import { money, monthLabel, today, relativeTime, date, itemNumber } from "../lib/format.js";
import {
  salesSummary, stockValue, partnerBalance, awaitingShipment, staleItems, daysOnline,
} from "../lib/calc.js";
import * as store from "../data/store.js";
import { render } from "../router.js";
import { errorToast, toast } from "../lib/ui.js";
import { pageHeader, itemCard, hydratePhotos, emptyState, photoImg } from "./components.js";
import { countUp } from "../lib/fx.js";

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
  const toShip = awaitingShipment(s.items);
  const stale = staleItems(s.items, Number(s.settings.staleDays) || 30);
  // Monatsziel und Duell (wer hat diesen Monat über sein Konto verkauft)
  const goal = Math.max(1, Number(s.settings.monthlyGoal) || 300);
  const goalPct = Math.max(0, Math.min(100, Math.round((thisMonth.profit / goal) * 100)));
  const ring = 2 * Math.PI * 40;
  const soldThisMonth = s.items.filter((i) => i.status === "sold" && String(i.sold_at || "").startsWith(month));
  const duel = ["a", "b"].map((p) => ({
    p,
    n: soldThisMonth.filter((i) => (i.vinted_account || "a") === p).length,
  }));
  const duelMax = Math.max(1, ...duel.map((x) => x.n));
  const leader = duel[0].n === duel[1].n ? null : duel[0].n > duel[1].n ? duel[0] : duel[1];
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
          <div class="kpi__head">${icon("trend")} Gewinn gesamt</div>
          <div class="kpi__value ${total.profit < 0 ? "neg" : ""}" data-countup="${total.profit}">${money(total.profit)}</div>
          <div class="kpi__foot">
            <span>pro Person <strong>${money(total.profitPerPerson)}</strong> · ${total.count} ${total.count === 1 ? "Verkauf" : "Verkäufe"}</span>
            <span class="muted">${monthLabel(month)}: ${money(thisMonth.profit)}</span>
          </div>
        </article>

        <article class="kpi">
          <div class="kpi__head">${icon("box")} Lagerwert</div>
          <div class="kpi__value" data-countup="${stock.value}">${money(stock.value)}</div>
          <div class="kpi__foot muted">${stock.count} ${stock.count === 1 ? "Artikel" : "Artikel"} noch nicht verkauft</div>
        </article>

        <a class="kpi kpi--link" href="#/balance">
          <div class="kpi__head">${icon("scale")} Offener Ausgleich</div>
          ${balance.debtor
            ? html`<div class="kpi__value" data-countup="${balance.amount}">${money(balance.amount)}</div>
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
            <span class="stat__value" data-countup="${n}" data-format="int">${n}</span>
            <span class="stat__label">${label}</span>
          </a>`
        )}
        <div class="stat">
          <span class="stat__value" data-countup="${total.revenue}">${money(total.revenue)}</span>
          <span class="stat__label">Umsatz gesamt</span>
        </div>
      </section>

      <section class="fun-grid">
        <a class="panel kpi--link goal-panel" href="#/settings" aria-label="Monatsziel – in den Einstellungen ändern">
          <h2 class="panel__title">Monatsziel ${monthLabel(month)}</h2>
          <div class="goal">
            <svg class="goal__ring" width="104" height="104" viewBox="0 0 104 104" role="img" aria-label="${goalPct} Prozent vom Monatsziel">
              <defs>
                <linearGradient id="goal-grad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stop-color="#5b8dff" />
                  <stop offset="1" stop-color="#b07dff" />
                </linearGradient>
              </defs>
              <circle cx="52" cy="52" r="40" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="11" />
              <circle cx="52" cy="52" r="40" fill="none" stroke="url(#goal-grad)" stroke-width="11" stroke-linecap="round" stroke-opacity="${goalPct ? 1 : 0}"
                stroke-dasharray="0 ${ring}" data-ring="${(goalPct / 100) * ring} ${ring}" transform="rotate(-90 52 52)" />
            </svg>
            <div>
              <div class="goal__pct">${goalPct} %</div>
              <div class="muted small">${money(Math.max(0, thisMonth.profit))} von ${money(goal)} Gewinn</div>
              <div class="small">${goalPct >= 100 ? "Ziel geschafft! 🎉" : `Noch ${money(goal - Math.max(0, thisMonth.profit))}`}</div>
            </div>
          </div>
        </a>
        <section class="panel">
          <h2 class="panel__title">${store.partnerName("a")} vs. ${store.partnerName("b")}</h2>
          <p class="muted small" style="margin:0 0 var(--s-3)">Verkäufe diesen Monat nach Vinted-Konto</p>
          ${duel.map(
            (x) => html`<div class="duel__row">
              <strong>${store.partnerName(x.p)}</strong>
              <div class="duel__track"><div class="duel__fill ${x.p === "b" ? "duel__fill--b" : ""}" style="width:${Math.round((x.n / duelMax) * 100)}%"></div></div>
              <strong>${x.n}</strong>
            </div>`
          )}
          <div class="duel__leader">${leader
            ? html`👑 <strong>${store.partnerName(leader.p)}</strong> liegt vorne`
            : soldThisMonth.length ? "Gleichstand – wer legt nach?" : "Noch kein Verkauf diesen Monat."}</div>
        </section>
      </section>

      ${toShip.length || stale.length
        ? html`<section class="panel reminders">
            <div class="panel__head">
              <h2 class="panel__title">${icon("bell")} Erinnerungen</h2>
              <span class="badge badge--warn">${toShip.length + stale.length}</span>
            </div>
            <ul class="reminder-list">
              ${toShip.map(
                (it) => html`<li class="reminder">
                  <a class="reminder__item" href="#/items/${it.id}">
                    ${photoImg(it.photos && it.photos[0], "", "thumb")}
                    <span>
                      <strong>${store.itemLabel(it)}</strong> ${itemNumber(it.number)}
                      <span class="muted small">Verkauft am ${date(it.sold_at)} – noch versenden</span>
                    </span>
                  </a>
                  <button class="btn btn--secondary btn--sm" data-ship="${it.id}">${icon("check")} Versendet</button>
                </li>`
              )}
              ${stale.map(
                (it) => html`<li class="reminder">
                  <a class="reminder__item" href="#/items/${it.id}">
                    ${photoImg(it.photos && it.photos[0], "", "thumb")}
                    <span>
                      <strong>${store.itemLabel(it)}</strong> ${itemNumber(it.number)}
                      <span class="muted small">Seit ${daysOnline(it)} Tagen online, nicht verkauft – Preis prüfen?</span>
                    </span>
                  </a>
                  <a class="btn btn--ghost btn--sm" href="#/items/${it.id}">Ansehen ${icon("arrowRight")}</a>
                </li>`
              )}
            </ul>
          </section>`
        : ""}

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
  countUp(root);
  const ringEl = root.querySelector("[data-ring]");
  if (ringEl) requestAnimationFrame(() => requestAnimationFrame(() => ringEl.setAttribute("stroke-dasharray", ringEl.dataset.ring)));

  root.querySelectorAll("[data-ship]").forEach((b) =>
    b.addEventListener("click", async () => {
      try {
        await store.markShipped(b.dataset.ship);
        toast("Als versendet markiert", "success");
        render();
      } catch (err) {
        errorToast(err);
      }
    })
  );
}
