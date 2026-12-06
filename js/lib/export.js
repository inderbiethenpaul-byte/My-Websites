/** Export als CSV (öffnet sich in Excel und Numbers). */
import { today } from "./format.js";
import { itemProfit } from "./calc.js";

function csvCell(value) {
  if (value === null || value === undefined) return "";
  let text = typeof value === "number" ? String(value).replace(".", ",") : String(value);
  // Schutz vor Formel-Ausführung beim Öffnen in Tabellenprogrammen
  if (/^[=+\-@]/.test(text) && typeof value !== "number") text = "'" + text;
  return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function download(filename, rows) {
  const csv = "﻿" + rows.map((r) => r.map(csvCell).join(";")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function exportItems(state, name) {
  const purchases = new Map(state.purchases.map((p) => [p.id, p]));
  const types = new Map(state.settings.productTypes.map((t) => [t.key, t.label]));
  const header = [
    "Nr", "Status", "Produktart", "Marke", "Größe", "Farbe", "Titel",
    "Einkaufspreis", "Gekauft am", "Gekauft bei", "Bezahlt von",
    "Angebotspreis", "Online seit", "Verkauft am", "Verkaufspreis",
    "Sonstige Kosten", "Gewinn", "Geld erhalten",
  ];
  const statusLabel = { stock: "Im Lager", draft: "Entwurf", online: "Online", sold: "Verkauft" };
  const rows = [...state.items]
    .sort((a, b) => a.number - b.number)
    .map((it) => {
      const p = purchases.get(it.purchase_id) || {};
      return [
        it.number, statusLabel[it.status] || it.status, types.get(it.product_type) || "",
        it.brand, it.size, it.color, it.title,
        Number(it.cost), p.purchased_at || "", p.source || "", p.paid_by ? name(p.paid_by) : "",
        it.price !== null && it.price !== undefined ? Number(it.price) : "",
        it.listed_at ? String(it.listed_at).slice(0, 10) : "", it.sold_at || "",
        it.sale_price !== null && it.sale_price !== undefined ? Number(it.sale_price) : "",
        Number(it.extra_costs) || "", itemProfit(it) ?? "", it.received_by ? name(it.received_by) : "",
      ];
    });
  download(`artikel-${today()}.csv`, [header, ...rows]);
}

export function exportPurchases(state, name) {
  const header = ["Datum", "Gekauft bei", "Gesamtpreis", "Bezahlt von", "Anzahl Artikel", "Notiz"];
  const rows = state.purchases.map((p) => [
    p.purchased_at, p.source, Number(p.total_price), name(p.paid_by),
    state.items.filter((i) => i.purchase_id === p.id).length, p.notes,
  ]);
  download(`einkaeufe-${today()}.csv`, [header, ...rows]);
}

export function exportSettlements(state, name) {
  const header = ["Datum", "Von", "An", "Betrag", "Notiz"];
  const rows = state.settlements.map((s) => [
    s.settled_at, name(s.from_partner), name(s.to_partner), Number(s.amount), s.note,
  ]);
  download(`ausgleich-${today()}.csv`, [header, ...rows]);
}
