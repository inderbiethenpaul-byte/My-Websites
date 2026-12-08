/**
 * Gewinn-Tabelle: Artikel · Einkauf · Verkauf · Gewinn, unten der Gesamtgewinn.
 * Als echte Excel-Datei (.xlsx) oder zum Einfügen in Excel (Zwischenablage).
 */
import { today } from "./format.js";
import { toast } from "./ui.js";

const cents = (v) => Math.round((Number(v) || 0) * 100);
const HEADER = ["Artikel", "Einkauf", "Verkauf", "Gewinn"];

/** Verkaufte Artikel als Zeilen. Einkauf enthält sonstige Kosten, damit Verkauf − Einkauf = Gewinn. */
export function profitRows(state, label) {
  const sold = state.items
    .filter((it) => it.status === "sold" && it.sale_price !== null && it.sale_price !== undefined)
    .sort((a, b) => String(a.sold_at || "").localeCompare(String(b.sold_at || "")) || a.number - b.number);
  const rows = sold.map((it) => {
    const buy = cents(it.cost) + cents(it.extra_costs);
    const sell = cents(it.sale_price);
    return { name: `#${String(it.number).padStart(3, "0")} ${label(it)}`, buy, sell, profit: sell - buy };
  });
  const total = rows.reduce((sum, r) => sum + r.profit, 0);
  return { rows, total };
}

/* ---------- Zwischenablage (fügt sich in Excel sauber in Zellen ein) ---------- */

const de = (c) => (c / 100).toFixed(2).replace(".", ",");
const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);

export async function copyProfitTable(state, label) {
  const { rows, total } = profitRows(state, label);
  const lines = [HEADER, ...rows.map((r) => [r.name, de(r.buy), de(r.sell), de(r.profit)]), [], ["Gesamtgewinn", "", "", de(total)]];
  const text = lines.map((l) => l.map((v) => String(v).replace(/[\t\n]/g, " ")).join("\t")).join("\n");
  const td = (v, num) => `<td${num ? ' style="mso-number-format:\'0.00 €\';text-align:right"' : ""}>${esc(v)}</td>`;
  const htmlTable =
    `<table><tr>${HEADER.map((h) => `<th>${h}</th>`).join("")}</tr>` +
    rows.map((r) => `<tr>${td(r.name)}${td(de(r.buy), 1)}${td(de(r.sell), 1)}${td(de(r.profit), 1)}</tr>`).join("") +
    `<tr></tr><tr><td><b>Gesamtgewinn</b></td><td></td><td></td>${td(de(total), 1).replace(/>([^<]*)<\/td>$/, "><b>$1</b></td>")}</tr></table>`;
  try {
    await navigator.clipboard.write([
      new ClipboardItem({
        "text/plain": new Blob([text], { type: "text/plain" }),
        "text/html": new Blob([htmlTable], { type: "text/html" }),
      }),
    ]);
  } catch {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.append(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
  }
  toast("Tabelle kopiert – in Excel einfügen", "success");
}

/* ---------- Excel-Datei (.xlsx) ---------- */

const xmlEsc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
const num = (c) => (c / 100).toFixed(2);

function sheetXml(rows, total) {
  const cellStr = (ref, v, s = 0) => `<c r="${ref}" t="inlineStr"${s ? ` s="${s}"` : ""}><is><t>${xmlEsc(v)}</t></is></c>`;
  const cellNum = (ref, v, s = 1) => `<c r="${ref}" s="${s}"><v>${num(v)}</v></c>`;
  const out = [];
  out.push(`<row r="1">${HEADER.map((h, i) => cellStr("ABCD"[i] + 1, h, 2)).join("")}</row>`);
  rows.forEach((r, i) => {
    const n = i + 2;
    out.push(
      `<row r="${n}">${cellStr("A" + n, r.name)}${cellNum("B" + n, r.buy)}${cellNum("C" + n, r.sell)}` +
        `<c r="D${n}" s="1"><f>C${n}-B${n}</f><v>${num(r.profit)}</v></c></row>`
    );
  });
  const last = rows.length + 1;
  const t = rows.length + 3;
  const sum = rows.length ? `<f>SUM(D2:D${last})</f>` : "";
  out.push(`<row r="${t}">${cellStr("A" + t, "Gesamtgewinn", 3)}<c r="D${t}" s="4">${sum}<v>${num(total)}</v></c></row>`);
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<cols><col min="1" max="1" width="38" customWidth="1"/><col min="2" max="4" width="13" customWidth="1"/></cols>` +
    `<sheetData>${out.join("")}</sheetData></worksheet>`
  );
}

const STYLES =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
  `<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00\\ &quot;€&quot;"/></numFmts>` +
  `<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>` +
  `<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>` +
  `<fill><patternFill patternType="solid"><fgColor rgb="FFE8EEFF"/></patternFill></fill></fills>` +
  `<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top style="thin"/><bottom/><diagonal/></border></borders>` +
  `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
  `<cellXfs count="5">` +
  `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
  `<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
  `<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>` +
  `<xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"/>` +
  `<xf numFmtId="164" fontId="1" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/>` +
  `</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

function xlsxFiles(sheet) {
  const x = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`;
  return {
    "[Content_Types].xml":
      x + `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>` +
      `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
      `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
      `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
      `</Types>`,
    "_rels/.rels":
      x + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
      `</Relationships>`,
    "xl/workbook.xml":
      x + `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
      `<sheets><sheet name="Gewinn" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels":
      x + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
      `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
      `</Relationships>`,
    "xl/styles.xml": STYLES,
    "xl/worksheets/sheet1.xml": sheet,
  };
}

/* Minimaler ZIP-Packer (ohne Kompression) – reicht für eine kleine Tabelle. */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(bytes) {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function zip(files) {
  const enc = new TextEncoder();
  const parts = [];
  const central = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const nameBytes = enc.encode(name);
    const data = enc.encode(content);
    const crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(8, 0, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, nameBytes.length, true);
    parts.push(local.buffer, nameBytes, data);
    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true);
    cen.setUint16(4, 20, true);
    cen.setUint16(6, 20, true);
    cen.setUint32(16, crc, true);
    cen.setUint32(20, data.length, true);
    cen.setUint32(24, data.length, true);
    cen.setUint16(28, nameBytes.length, true);
    cen.setUint32(42, offset, true);
    central.push(cen.buffer, nameBytes);
    offset += 30 + nameBytes.length + data.length;
  }
  const size = central.reduce((s, p) => s + p.byteLength, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, Object.keys(files).length, true);
  end.setUint16(10, Object.keys(files).length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end.buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

export function profitXlsx(state, label) {
  const { rows, total } = profitRows(state, label);
  return zip(xlsxFiles(sheetXml(rows, total)));
}

/** Öffnet auf iPhone/iPad das Teilen-Menü (dort „Excel“ wählen), sonst Download. */
export async function shareProfitXlsx(state, label) {
  const blob = profitXlsx(state, label);
  const filename = `gewinn-${today()}.xlsx`;
  const file = new File([blob], filename, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
