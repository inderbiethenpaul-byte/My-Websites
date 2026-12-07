/**
 * Hintergrund entfernen – läuft komplett im Browser (KI-Modell von img.ly).
 * Die Bibliothek (~0,7 MB) wird erst beim ersten Benutzen geladen, das Modell
 * (~45 MB) beim ersten Freistellen; danach kommt beides aus dem Browser-Cache.
 */
let libPromise = null;
const loadLib = () => (libPromise ||= import("../../vendor/bg-removal.js"));

/** Liefert ein PNG mit transparentem Hintergrund. onProgress(text, anteil 0..1) */
export async function cutout(blob, onProgress = () => {}) {
  onProgress("Werkzeug wird geladen …", 0);
  const { removeBackground } = await loadLib();
  const seen = new Map();
  return removeBackground(blob, {
    model: "small",
    output: { format: "image/png", quality: 0.9 },
    progress(key, current, total) {
      if (!String(key).startsWith("fetch")) return;
      seen.set(key, [current, total]);
      let c = 0;
      let t = 0;
      for (const [a, b] of seen.values()) {
        c += a;
        t += b;
      }
      const pct = t ? c / t : 0;
      onProgress(pct < 0.999 ? "KI-Modell wird geladen (nur beim ersten Mal) …" : "Hintergrund wird entfernt …", pct);
    },
  });
}

/* ------------------------------------------------------------------------ */
/* Hintergründe                                                             */
/* ------------------------------------------------------------------------ */

/** Eingebaute Hintergründe. kind: color | studio | concrete */
export const BACKGROUNDS = [
  { key: "concrete", label: "Beton", kind: "concrete", base: [176, 174, 169] },
  { key: "concrete-dark", label: "Beton dunkel", kind: "concrete", base: [112, 111, 108] },
  { key: "studio", label: "Studio", kind: "studio" },
  { key: "white", label: "Weiß", kind: "color", color: "#ffffff" },
  { key: "grey", label: "Hellgrau", kind: "color", color: "#eceef1" },
  { key: "cream", label: "Creme", kind: "color", color: "#f4eee4" },
];

// Zufallszahlen mit festem Startwert → Beton sieht bei allen Fotos gleich aus
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const textureCache = new Map();

/** Erzeugt eine fotorealistische Beton-Textur (einmal pro Variante, dann Cache). */
function concreteTexture([r, g, b], size = 1024) {
  const key = `${r},${g},${b}`;
  if (textureCache.has(key)) return textureCache.get(key);
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  const rand = rng(r * 31 + g * 7 + b);
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, size, size);
  // Große, weiche Flecken (Wolkigkeit von gegossenem Beton)
  for (let i = 0; i < 260; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 30 + rand() * 180;
    const light = rand() < 0.5;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, rad);
    const a = 0.025 + rand() * 0.05;
    grad.addColorStop(0, light ? `rgba(255,255,255,${a})` : `rgba(40,38,35,${a})`);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // Feines Korn
  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * 22;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
  // Kleine Poren und Sprenkel
  for (let i = 0; i < 2600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 0.4 + rand() * 1.6;
    ctx.fillStyle = rand() < 0.7 ? `rgba(30,28,26,${0.15 + rand() * 0.3})` : `rgba(255,255,255,${0.1 + rand() * 0.2})`;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ein paar feine Haarrisse
  ctx.strokeStyle = "rgba(35,33,30,0.18)";
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 5; i++) {
    let x = rand() * size;
    let y = rand() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 14; k++) {
      x += (rand() - 0.5) * 40;
      y += (rand() - 0.2) * 30;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  textureCache.set(key, c);
  return c;
}

/** Bild so zeichnen, dass es die Fläche ganz ausfüllt (wie CSS object-fit: cover). */
function drawCover(ctx, src, w, h) {
  const sw = src.width;
  const sh = src.height;
  const scale = Math.max(w / sw, h / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  ctx.drawImage(src, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

async function paintBackground(ctx, w, h, bg) {
  if (bg.kind === "image") {
    const bmp = await createImageBitmap(bg.blob);
    drawCover(ctx, bmp, w, h);
    bmp.close && bmp.close();
  } else if (bg.kind === "concrete") {
    drawCover(ctx, concreteTexture(bg.base), w, h);
    // leichte Vignette wie bei echtem Licht
    const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,0,0.18)");
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);
  } else if (bg.kind === "studio") {
    const g = ctx.createRadialGradient(w / 2, h * 0.42, Math.min(w, h) * 0.1, w / 2, h / 2, Math.max(w, h) * 0.75);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(1, "#dfe3ea");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.fillStyle = bg.color || "#ffffff";
    ctx.fillRect(0, 0, w, h);
  }
}

/** Kleines Vorschaubild eines Hintergrunds (für die Auswahl-Kacheln). */
export async function backgroundThumb(bg, size = 96) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  await paintBackground(c.getContext("2d"), size, size, bg);
  return c.toDataURL("image/jpeg", 0.8);
}

/** Legt das freigestellte Bild mit weichem Schatten auf den gewählten Hintergrund. */
export async function compose(cutoutBlob, bg) {
  const bmp = await createImageBitmap(cutoutBlob);
  const canvas = document.createElement("canvas");
  canvas.width = bmp.width;
  canvas.height = bmp.height;
  const ctx = canvas.getContext("2d");
  await paintBackground(ctx, canvas.width, canvas.height, bg);
  const dark = bg.kind === "concrete" || bg.kind === "image";
  ctx.save();
  ctx.shadowColor = dark ? "rgba(0, 0, 0, 0.38)" : "rgba(20, 30, 50, 0.22)";
  ctx.shadowBlur = Math.round(Math.max(canvas.width, canvas.height) * 0.025);
  ctx.shadowOffsetY = Math.round(canvas.height * 0.012);
  ctx.drawImage(bmp, 0, 0);
  ctx.restore();
  bmp.close && bmp.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Bild konnte nicht erstellt werden."))), "image/jpeg", 0.9)
  );
}
