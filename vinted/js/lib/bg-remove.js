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

export const BACKGROUNDS = [
  { key: "white", label: "Weiß" },
  { key: "grey", label: "Hellgrau" },
  { key: "studio", label: "Studio" },
  { key: "cream", label: "Creme" },
];

function paintBackground(ctx, w, h, key) {
  if (key === "studio") {
    const g = ctx.createRadialGradient(w / 2, h * 0.42, Math.min(w, h) * 0.1, w / 2, h / 2, Math.max(w, h) * 0.75);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(1, "#dfe3ea");
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = { white: "#ffffff", grey: "#eef0f3", cream: "#f6f1e8" }[key] || "#ffffff";
  }
  ctx.fillRect(0, 0, w, h);
}

/** Legt das freigestellte Bild mit weichem Schatten auf den gewählten Hintergrund. */
export async function compose(cutoutBlob, key) {
  const bmp = await createImageBitmap(cutoutBlob);
  const canvas = document.createElement("canvas");
  canvas.width = bmp.width;
  canvas.height = bmp.height;
  const ctx = canvas.getContext("2d");
  paintBackground(ctx, canvas.width, canvas.height, key);
  ctx.save();
  ctx.shadowColor = "rgba(20, 30, 50, 0.22)";
  ctx.shadowBlur = Math.round(Math.max(canvas.width, canvas.height) * 0.025);
  ctx.shadowOffsetY = Math.round(canvas.height * 0.012);
  ctx.drawImage(bmp, 0, 0);
  ctx.restore();
  bmp.close && bmp.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Bild konnte nicht erstellt werden."))), "image/jpeg", 0.9)
  );
}
