// Tests für Berechnungen und Vorlagen. Ausführen mit:  node --test vinted/tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  splitEvenly, itemProfit, salesSummary, stockValue, partnerBalance, suggestPrice,
} from "../js/lib/calc.js";
import { buildTitle, buildDescription } from "../js/lib/template.js";
import { DEFAULT_SETTINGS, withDefaults } from "../js/lib/defaults.js";

test("Bundle-Preis wird centgenau verteilt", () => {
  assert.deepEqual(splitEvenly(60, 5), [12, 12, 12, 12, 12]);
  assert.deepEqual(splitEvenly(10, 3), [3.34, 3.33, 3.33]);
  const parts = splitEvenly(99.99, 7);
  assert.equal(Math.round(parts.reduce((a, b) => a + b, 0) * 100), 9999);
});

test("Gewinn pro Artikel", () => {
  assert.equal(itemProfit({ status: "sold", sale_price: 42, cost: 15, extra_costs: 0 }), 27);
  assert.equal(itemProfit({ status: "sold", sale_price: 10.1, cost: 10.2, extra_costs: 0 }), -0.1);
  assert.equal(itemProfit({ status: "online", sale_price: null, cost: 5 }), null);
});

test("Monatsauswertung und Lagerwert", () => {
  const items = [
    { status: "sold", sold_at: "2026-12-01", sale_price: 40, cost: 10, extra_costs: 0 },
    { status: "sold", sold_at: "2026-11-15", sale_price: 25, cost: 12, extra_costs: 1 },
    { status: "online", cost: 8 },
    { status: "stock", cost: 7.5 },
  ];
  assert.deepEqual(salesSummary(items, "2026-12"), { count: 1, revenue: 40, profit: 30, profitPerPerson: 15 });
  assert.equal(salesSummary(items).profit, 42);
  assert.deepEqual(stockValue(items), { count: 2, value: 15.5 });
});

test("Ausgleich: Freund-Beispiel 40 € Verkauf → 20/20", () => {
  // Hector (b) verkauft einen Artikel für 40 €, den Paul (a) für 0 € hatte
  const r = partnerBalance({
    purchases: [],
    items: [{ status: "sold", sale_price: 40, received_by: "b", extra_costs: 0 }],
    settlements: [],
  });
  assert.equal(r.debtor, "b");
  assert.equal(r.creditor, "a");
  assert.equal(r.amount, 20);
});

test("Ausgleich: Einkauf bezahlt, Verkauf erhalten, Zahlung verrechnet", () => {
  const purchases = [{ total_price: 60, paid_by: "a" }];
  const items = [{ status: "sold", sale_price: 40, received_by: "a", extra_costs: 0 }];
  let r = partnerBalance({ purchases, items, settlements: [] });
  // Paul: 60 bezahlt, 40 bekommen → netto 20 eingesetzt; Hector: 0 → Hector schuldet 10
  assert.equal(r.debtor, "b");
  assert.equal(r.amount, 10);

  r = partnerBalance({
    purchases,
    items,
    settlements: [{ from_partner: "b", to_partner: "a", amount: 10 }],
  });
  assert.equal(r.debtor, null);
  assert.equal(r.amount, 0);
});

test("Ausgleich: Paul hat das Geld, Hector hat eingekauft", () => {
  const r = partnerBalance({
    purchases: [{ total_price: 30, paid_by: "b" }],
    items: [{ status: "sold", sale_price: 50, received_by: "a", extra_costs: 0 }],
    settlements: [],
  });
  // Gewinn 20 → je 10. Hector hat 30 bezahlt, bekommt 30 + 10 = 40 von Paul
  assert.equal(r.debtor, "a");
  assert.equal(r.amount, 40);
});

test("Preisvorschlag: Preisliste, dann eigener Durchschnitt", () => {
  const priceList = DEFAULT_SETTINGS.priceList;
  assert.equal(suggestPrice({ brand: "G-Star Raw", productType: "jeans" }, { priceList, items: [] }).price, 42);
  assert.equal(suggestPrice({ brand: "Polo Ralph Lauren", productType: "pullover" }, { priceList, items: [] }).price, 50);
  assert.equal(suggestPrice({ brand: "Unbekannt", productType: "jeans" }, { priceList, items: [] }), null);

  const items = [
    { status: "sold", brand: "G-Star", product_type: "jeans", sale_price: 38 },
    { status: "sold", brand: "g-star raw", product_type: "jeans", sale_price: 46 },
  ];
  const s = suggestPrice({ brand: "G-Star", productType: "jeans" }, { priceList, items });
  assert.equal(s.price, 42);
  assert.match(s.reason, /2 eigenen Verkäufen/);
});

test("Titel und Beschreibung aus der Vorlage", () => {
  const settings = withDefaults({});
  const item = {
    product_type: "pullover", brand: "Ralph Lauren", size: "M", color: "Navy",
    cut: "Gerade", length: "siehe Bildern", condition: "sehr gut",
  };
  assert.equal(buildTitle(item, settings), "Ralph Lauren Pullover Gerade Navy Gr. M");
  const d = buildDescription(item, settings);
  assert.match(d, /^Marke: Ralph Lauren/);
  assert.match(d, /- der Pullover wurde gut behandelt/);
  assert.match(d, /#pullover/);
  assert.doesNotMatch(d, /#jeans/);
  assert.doesNotMatch(d, /\{\w+\}/);

  assert.equal(buildTitle({ ...item, size: "" }, settings), "Ralph Lauren Pullover Gerade Navy");
  assert.equal(
    buildTitle({ ...item, product_type: "jeans", brand: "Nudie Jeans" }, settings),
    "Nudie Jeans Gerade Navy Gr. M"
  );
});
