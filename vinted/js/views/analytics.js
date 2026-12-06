/**
 * Trendradar: Auswertungen aus euren eigenen Verkäufen.
 * Diagramme sind reines HTML/CSS (keine Bibliothek). Jede Zahl steht zusätzlich
 * als Text im Diagramm, Details gibt es beim Antippen/Überfahren.
 */
import { html, mount } from "../lib/html.js";
import { icon } from "../lib/icons.js";
import { money, monthLabel } from "../lib/format.js";
import {
  salesSummary, monthlySeries, avgDaysToSell, statsByPlatform, statsByType, statsByBrand,
  statsBySource, stockValue,
} from "../lib/calc.js";
import * as store from "../data/store.js";
import { pageHeader, emptyState } from "./components.js";

// Geprüfte Kategorie-Farben (feste Reihenfolge, nie neu verteilt)
const SERIES = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17"];
const MAX_PARTS = 6;

const shortMonth = (key) => {
  const [y, m] = key.split("-").map(Number);
  return new Intl.DateTimeFormat("de-DE", { month: "short" }).format(new Date(y, m - 1, 1));
};

/** Gewinn pro Monat – Säulen mit Nulllinie (Verluste zeigen nach unten). */
function monthChart(series) {
  const max = Math.max(0, ...series.map((m) => m.profit));
  const min = Math.min(0, ...series.map((m) => m.profit));
  const range = max - min || 1;
  const zero = (max / range) * 100; // Abstand der Nulllinie von oben in %
  const best = series.reduce((b, m) => (m.profit > b.profit ? m : b), series[0]);
  return html`<div class="colchart" role="img" aria-label="Gewinn pro Monat der letzten 12 Monate">
    <div class="colchart__plot">
      <div class="colchart__zero" style="top:${zero}%"></div>
      ${series.map((m) => {
        const h = (Math.abs(m.profit) / range) * 100;
        const top = m.profit >= 0 ? zero - h : zero;
        const tip = `${monthLabel(m.key)}\nGewinn: ${money(m.profit)}\nUmsatz: ${money(m.revenue)}\nVerkäufe: ${m.count}`;
        return html`<div class="colchart__col" data-tip="${tip}" tabindex="0">
          ${m.profit !== 0
            ? html`<div class="colchart__bar ${m.profit < 0 ? "is-neg" : ""}" style="top:${top}%;height:${Math.max(h, 0.8)}%"></div>`
            : ""}
          ${m === best && m.profit > 0
            ? html`<span class="colchart__label" style="top:calc(${top}% - 20px)">${money(m.profit)}</span>`
            : ""}
        </div>`;
      })}
    </div>
    <div class="colchart__axis">${series.map((m) => html`<span>${shortMonth(m.key)}</span>`)}</div>
  </div>`;
}

/** Ein Ganzes aufgeteilt (≤ 6 Teile): hoher Segment-Balken + Legende mit Werten. */
function segmentedBar(parts, valueLabel) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  return html`<div class="segbar" role="img" aria-label="Anteile">
      ${parts.map(
        (p, i) => html`<div class="segbar__seg" style="flex:${p.value};background:${SERIES[i]}"
          data-tip="${p.label}\n${valueLabel(p)} · ${Math.round((p.value / total) * 100)} %" tabindex="0">
          ${p.value / total >= 0.12 ? html`<span>${Math.round((p.value / total) * 100)} %</span>` : ""}
        </div>`
      )}
    </div>
    <ul class="legend">
      ${parts.map(
        (p, i) => html`<li>
          <span class="legend__swatch" style="background:${SERIES[i]}"></span>
          <span class="legend__name">${p.label}</span>
          <span class="legend__value">${valueLabel(p)}</span>
        </li>`
      )}
    </ul>`;
}

/** Rangliste als waagerechte Balken, ein Farbton, größter zuerst. */
function rankedBars(rows, { value, label, sub = () => "" }) {
  const max = Math.max(...rows.map((r) => Math.abs(value(r))), 1);
  return html`<ul class="ranked">
    ${rows.map(
      (r) => html`<li class="ranked__row" data-tip="${label(r)}\n${sub(r)}" tabindex="0">
        <div class="ranked__text">
          <span class="ranked__name">${label(r)}</span>
          <span class="ranked__value">${money(value(r))}</span>
        </div>
        <div class="ranked__track">
          <div class="ranked__bar ${value(r) < 0 ? "is-neg" : ""}" style="width:${(Math.abs(value(r)) / max) * 100}%"></div>
        </div>
        ${sub(r) ? html`<div class="ranked__sub muted small">${sub(r)}</div>` : ""}
      </li>`
    )}
  </ul>`;
}

function foldParts(rows, labelFn) {
  const sorted = [...rows].sort((a, b) => b.count - a.count);
  const head = sorted.slice(0, MAX_PARTS - 1);
  const tail = sorted.slice(MAX_PARTS - 1);
  const parts = head.map((r) => ({ label: labelFn(r.key), value: r.count, row: r }));
  if (tail.length === 1) parts.push({ label: labelFn(tail[0].key), value: tail[0].count, row: tail[0] });
  else if (tail.length > 1) parts.push({ label: "Andere", value: tail.reduce((s, r) => s + r.count, 0) });
  return parts;
}

/** Ein Tooltip für die ganze Seite (Maus, Finger, Tastatur). */
function bindTooltips(root) {
  const tip = document.createElement("div");
  tip.className = "chart-tip";
  tip.setAttribute("role", "tooltip");
  root.append(tip);
  const show = (el, x, y) => {
    tip.textContent = el.dataset.tip;
    tip.classList.add("is-on");
    const r = tip.getBoundingClientRect();
    const left = Math.min(window.innerWidth - r.width - 8, Math.max(8, x - r.width / 2));
    const top = y - r.height - 12 < 8 ? y + 16 : y - r.height - 12;
    tip.style.transform = `translate(${left}px, ${top}px)`;
  };
  const hide = () => tip.classList.remove("is-on");
  root.querySelectorAll("[data-tip]").forEach((el) => {
    el.addEventListener("pointermove", (e) => show(el, e.clientX, e.clientY));
    el.addEventListener("pointerdown", (e) => show(el, e.clientX, e.clientY));
    el.addEventListener("pointerleave", hide);
    el.addEventListener("focus", () => {
      const r = el.getBoundingClientRect();
      show(el, r.left + r.width / 2, r.top);
    });
    el.addEventListener("blur", hide);
  });
  window.addEventListener("scroll", hide, { passive: true });
  return () => {
    window.removeEventListener("scroll", hide);
    tip.remove();
  };
}

export function analyticsView(root) {
  const s = store.state;
  const types = new Map(s.settings.productTypes.map((t) => [t.key, t.label]));
  const total = salesSummary(s.items);
  const stock = stockValue(s.items);

  if (!total.count) {
    mount(
      root,
      html`${pageHeader({ title: "Trendradar", subtitle: "Was sich bei euch am besten verkauft." })}
        ${emptyState({
          iconName: "chart",
          title: "Noch keine Verkäufe",
          text: "Sobald ihr Artikel als verkauft markiert, erscheinen hier eure Statistiken.",
        })}`
    );
    return;
  }

  const months = monthlySeries(s.items, 12);
  const days = avgDaysToSell(s.items);
  const byType = statsByType(s.items);
  const byPlatform = statsByPlatform(s.items);
  const byBrand = statsByBrand(s.items).slice(0, 8);
  const bySource = statsBySource(s.items, s.purchases).slice(0, 6);
  const typeParts = foldParts(byType, (k) => types.get(k) || "Ohne Produktart");
  const sellRate = Math.round((total.count / (total.count + stock.count)) * 100);

  mount(
    root,
    html`${pageHeader({
        title: "Trendradar",
        subtitle: "Eure eigenen Verkaufszahlen – was läuft, was sich lohnt.",
      })}

      <section class="stats-row stats-row--4">
        <div class="stat">
          <span class="stat__value">${money(total.revenue / total.count)}</span>
          <span class="stat__label">Ø Verkaufspreis</span>
        </div>
        <div class="stat">
          <span class="stat__value">${money(total.profit / total.count)}</span>
          <span class="stat__label">Ø Gewinn pro Artikel</span>
        </div>
        <div class="stat">
          <span class="stat__value">${days === null ? "–" : `${days} Tage`}</span>
          <span class="stat__label">Ø bis zum Verkauf</span>
        </div>
        <div class="stat">
          <span class="stat__value">${sellRate} %</span>
          <span class="stat__label">Verkaufsquote</span>
        </div>
      </section>

      <section class="panel">
        <div class="panel__head">
          <h2 class="panel__title">Gewinn pro Monat</h2>
          <span class="muted small">letzte 12 Monate · gesamt ${money(total.profit)}</span>
        </div>
        ${monthChart(months)}
      </section>

      <div class="analytics-grid">
        <section class="panel">
          <div class="panel__head">
            <h2 class="panel__title">Top-Kategorien</h2>
            <span class="muted small">verkaufte Artikel</span>
          </div>
          ${segmentedBar(typeParts, (p) => `${p.value} verkauft${p.row ? ` · Ø ${money(p.row.avgPrice)}` : ""}`)}
        </section>

        <section class="panel">
          <div class="panel__head">
            <h2 class="panel__title">Ø Verkaufspreis nach Plattform</h2>
          </div>
          ${rankedBars(byPlatform, {
            value: (r) => r.avgPrice,
            label: (r) => r.key,
            sub: (r) => `${r.count} ${r.count === 1 ? "Verkauf" : "Verkäufe"} · Gewinn ${money(r.profit)}`,
          })}
        </section>

        <section class="panel">
          <div class="panel__head">
            <h2 class="panel__title">Top-Marken nach Gewinn</h2>
          </div>
          ${byBrand.length
            ? rankedBars(byBrand, {
                value: (r) => r.profit,
                label: (r) => r.key,
                sub: (r) => `${r.count}× verkauft · Ø ${money(r.avgPrice)}`,
              })
            : html`<p class="muted">Noch keine Marken eingetragen.</p>`}
        </section>

        <section class="panel">
          <div class="panel__head">
            <h2 class="panel__title">Lohnendste Einkaufsquellen</h2>
          </div>
          ${bySource.length
            ? rankedBars(bySource, {
                value: (r) => r.profit,
                label: (r) => r.key,
                sub: (r) => `${r.count}× verkauft · Ø Gewinn ${money(r.avgProfit)}`,
              })
            : html`<p class="muted">Tragt beim Einkauf ein, wo ihr gekauft habt – dann seht ihr hier, was sich lohnt.</p>`}
        </section>
      </div>

      <p class="muted small analytics-note">
        ${icon("sparkle")} Alle Zahlen stammen aus euren eigenen Verkäufen. Marktdaten anderer Plattformen werden nicht abgerufen.
      </p>`
  );

  return bindTooltips(root);
}

