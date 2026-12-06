/**
 * Alle Geld-Berechnungen an einer Stelle, ohne Abhängigkeit vom Browser,
 * damit sie sich einfach testen lassen.
 *
 * Partner heißen intern "a" und "b" (Namen stehen in den Einstellungen).
 */

const cents = (v) => Math.round((Number(v) || 0) * 100);
const euros = (c) => c / 100;

export function itemProfit(item) {
  if (item.status !== "sold" || item.sale_price === null || item.sale_price === undefined) {
    return null;
  }
  return euros(cents(item.sale_price) - cents(item.cost) - cents(item.extra_costs));
}

/** Teilt einen Gesamtpreis centgenau auf n Teile auf (Rest geht an die ersten Teile). */
export function splitEvenly(total, n) {
  if (n <= 0) return [];
  const t = cents(total);
  const base = Math.floor(t / n);
  const rest = t - base * n;
  return Array.from({ length: n }, (_, i) => euros(base + (i < rest ? 1 : 0)));
}

export function sumCosts(items) {
  return euros(items.reduce((s, it) => s + cents(it.cost), 0));
}

/** Gewinn, Umsatz usw. für eine Liste von Artikeln (optional nur ein Monat "YYYY-MM"). */
export function salesSummary(items, month = null) {
  const sold = items.filter(
    (it) => it.status === "sold" && (!month || String(it.sold_at || "").startsWith(month))
  );
  let revenue = 0;
  let profit = 0;
  for (const it of sold) {
    revenue += cents(it.sale_price);
    profit += cents(it.sale_price) - cents(it.cost) - cents(it.extra_costs);
  }
  return {
    count: sold.length,
    revenue: euros(revenue),
    profit: euros(profit),
    profitPerPerson: euros(Math.round(profit / 2)),
  };
}

/** Einkaufswert aller noch nicht verkauften Artikel. */
export function stockValue(items) {
  const unsold = items.filter((it) => it.status !== "sold");
  return { count: unsold.length, value: sumCosts(unsold) };
}

/**
 * Offener Ausgleich zwischen a und b.
 *
 * Idee: Am Ende sollen beide gleich viel Geld eingesetzt bzw. erhalten haben.
 *   Netto-Einsatz eines Partners = bezahlte Einkäufe − erhaltene Verkaufserlöse
 *   Fairer Anteil = Hälfte des gemeinsamen Netto-Einsatzes
 *   Ausgleichszahlungen verschieben den Stand.
 *
 * Ergebnis: positives "balanceA" = b schuldet a diesen Betrag,
 *           negatives "balanceA" = a schuldet b den Betrag.
 */
export function partnerBalance({ purchases = [], items = [], settlements = [] }) {
  const paid = { a: 0, b: 0 };
  const received = { a: 0, b: 0 };

  for (const p of purchases) {
    if (paid[p.paid_by] !== undefined) paid[p.paid_by] += cents(p.total_price);
  }
  for (const it of items) {
    if (it.status === "sold" && received[it.received_by] !== undefined) {
      received[it.received_by] += cents(it.sale_price) - cents(it.extra_costs);
    }
  }

  const netA = paid.a - received.a;
  const netB = paid.b - received.b;
  let balanceA = (netA - netB) / 2;

  for (const s of settlements) {
    const amount = cents(s.amount);
    if (s.from_partner === "b" && s.to_partner === "a") balanceA -= amount;
    if (s.from_partner === "a" && s.to_partner === "b") balanceA += amount;
  }

  balanceA = Math.round(balanceA);
  return {
    paid: { a: euros(paid.a), b: euros(paid.b) },
    received: { a: euros(received.a), b: euros(received.b) },
    balanceA: euros(balanceA),
    debtor: balanceA > 0 ? "b" : balanceA < 0 ? "a" : null,
    creditor: balanceA > 0 ? "a" : balanceA < 0 ? "b" : null,
    amount: euros(Math.abs(balanceA)),
  };
}

const normalizeBrand = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9äöüß]/g, "");

function brandMatches(itemBrand, listBrand) {
  const a = normalizeBrand(itemBrand);
  const b = normalizeBrand(listBrand);
  return a !== "" && b !== "" && (a.includes(b) || b.includes(a));
}

/**
 * Preisvorschlag für einen Artikel.
 * 1. Durchschnitt eigener Verkäufe gleicher Marke + Art (ab 2 Verkäufen)
 * 2. Eintrag aus der Preisliste
 * 3. Durchschnitt eigener Verkäufe gleicher Art
 */
export function suggestPrice({ brand, productType }, { priceList = [], items = [] }) {
  const sold = items.filter((it) => it.status === "sold" && Number(it.sale_price) > 0);
  const avg = (list) =>
    Math.round(list.reduce((s, it) => s + Number(it.sale_price), 0) / list.length);

  const sameBrandType = sold.filter(
    (it) => it.product_type === productType && brandMatches(it.brand, brand)
  );
  if (sameBrandType.length >= 2) {
    return {
      price: avg(sameBrandType),
      reason: `Durchschnitt aus ${sameBrandType.length} eigenen Verkäufen`,
    };
  }

  const listed =
    priceList.find((p) => p.type === productType && brandMatches(brand, p.brand)) ||
    priceList.find((p) => !p.type && brandMatches(brand, p.brand));
  if (listed) {
    return { price: Number(listed.price), reason: "Aus eurer Preisliste" };
  }

  const sameType = sold.filter((it) => it.product_type === productType);
  if (sameType.length >= 2) {
    return {
      price: avg(sameType),
      reason: `Durchschnitt aus ${sameType.length} Verkäufen dieser Produktart`,
    };
  }
  return null;
}
