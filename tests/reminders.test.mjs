// Tests für Erinnerungen, "Schon geteilt" und Trendradar-Auswertungen.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  partnerBalance, staleItems, awaitingShipment, reducedPrice,
  statsByPlatform, statsByType, monthlySeries, avgDaysToSell,
} from "../js/lib/calc.js";

const DAY = 86400000;
const now = new Date("2026-06-15T12:00:00Z").getTime();

test("'Schon geteilt' zählt nicht zum offenen Ausgleich", () => {
  const r = partnerBalance({
    purchases: [{ paid_by: "split", total_price: 250 }, { paid_by: "a", total_price: 20 }],
    items: [{ status: "sold", received_by: "split", sale_price: 100, extra_costs: 0 }],
  });
  assert.equal(r.debtor, "b");
  assert.equal(r.amount, 10);
});

test("Ladenhüter nach 30 Tagen, Preisprüfung setzt die Uhr zurück", () => {
  const items = [
    { id: 1, status: "online", listed_at: new Date(now - 40 * DAY).toISOString() },
    { id: 2, status: "online", listed_at: new Date(now - 10 * DAY).toISOString() },
    { id: 3, status: "online", listed_at: new Date(now - 60 * DAY).toISOString(), price_checked_at: new Date(now - 5 * DAY).toISOString() },
    { id: 4, status: "sold", listed_at: new Date(now - 90 * DAY).toISOString() },
  ];
  assert.deepEqual(staleItems(items, 30, now).map((i) => i.id), [1]);
});

test("Versand-Erinnerung und Preissenkung", () => {
  const items = [
    { id: 1, status: "sold", sold_at: "2026-06-02" },
    { id: 2, status: "sold", sold_at: "2026-06-01", shipped_at: "2026-06-02" },
    { id: 3, status: "sold", sold_at: "2026-05-30" },
  ];
  assert.deepEqual(awaitingShipment(items).map((i) => i.id), [3, 1]);
  assert.equal(reducedPrice(45), 41);
  assert.equal(reducedPrice(1), 1);
});

test("Trendradar: Plattformen, Kategorien, Monate", () => {
  const items = [
    { status: "sold", platform: "eBay", product_type: "jeans", sale_price: 50, cost: 10, sold_at: "2026-06-03", listed_at: "2026-05-24T12:00:00Z" },
    { status: "sold", product_type: "jeans", sale_price: 40, cost: 10, sold_at: "2026-05-10" },
    { status: "sold", product_type: "pullover", sale_price: 30, cost: 10, sold_at: "2026-05-11" },
    { status: "online", product_type: "jeans", price: 99 },
  ];
  const p = statsByPlatform(items);
  assert.deepEqual(p.map((x) => [x.key, x.avgPrice]), [["eBay", 50], ["Vinted", 35]]);
  assert.deepEqual(statsByType(items)[0], { key: "jeans", count: 2, revenue: 90, profit: 70, avgPrice: 45, avgProfit: 35 });
  const m = monthlySeries(items, 3, new Date(2026, 5, 20));
  assert.deepEqual(m.map((x) => x.key), ["2026-04", "2026-05", "2026-06"]);
  assert.equal(m[1].count, 2);
  assert.equal(avgDaysToSell(items), 10);
});
