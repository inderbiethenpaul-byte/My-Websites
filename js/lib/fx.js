/**
 * Kleine Effekte für den Wow-Moment: hochzählende Zahlen, Konfetti und ein
 * kurzer "Ka-Ching"-Ton. Alles ohne Bibliotheken; bei "Bewegung reduzieren"
 * werden Animationen übersprungen.
 */
import { money } from "./format.js";

const reduced = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Zählt alle Elemente mit data-countup="<zahl>" von 0 hoch. data-format="money"|"int" */
export function countUp(root, duration = 1100) {
  const els = [...root.querySelectorAll("[data-countup]")];
  if (!els.length || reduced()) return;
  const fmt = (el, v) => (el.dataset.format === "int" ? String(Math.round(v)) : money(v));
  const targets = els.map((el) => Number(el.dataset.countup) || 0);
  const start = performance.now();
  els.forEach((el) => (el.textContent = fmt(el, 0)));
  function frame(now) {
    const t = Math.min(1, (now - start) / duration);
    const e = 1 - Math.pow(1 - t, 3);
    els.forEach((el, i) => (el.textContent = fmt(el, t === 1 ? targets[i] : targets[i] * e)));
    if (t < 1 && els[0].isConnected) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

/** Konfetti-Regen über die ganze Seite (ca. 2,5 Sekunden). */
export function confetti() {
  if (reduced()) return;
  const canvas = document.createElement("canvas");
  canvas.className = "confetti";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  const dpr = window.devicePixelRatio || 1;
  const w = (canvas.width = innerWidth * dpr);
  const h = (canvas.height = innerHeight * dpr);
  const colors = ["#5b8dff", "#8a3dff", "#00d1c1", "#ffffff", "#ffc65c", "#ff7bc0"];
  const parts = Array.from({ length: 160 }, () => ({
    x: w / 2 + (Math.random() - 0.5) * w * 0.3,
    y: h * 0.35,
    vx: (Math.random() - 0.5) * 22 * dpr,
    vy: (-Math.random() * 18 - 6) * dpr,
    size: (Math.random() * 7 + 5) * dpr,
    rot: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.3,
    color: colors[(Math.random() * colors.length) | 0],
  }));
  const start = performance.now();
  function frame(now) {
    const t = now - start;
    ctx.clearRect(0, 0, w, h);
    for (const p of parts) {
      p.vy += 0.55 * dpr;
      p.vx *= 0.985;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t / 2600);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    }
    if (t < 2600) requestAnimationFrame(frame);
    else canvas.remove();
  }
  requestAnimationFrame(frame);
}

/** Kurzer, leiser Zwei-Ton-"Ka-Ching". Schlägt still fehl, wenn Audio nicht geht. */
export function chime() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ac = new AC();
    [[988, 0], [1319, 0.09]].forEach(([freq, at]) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = "triangle";
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, ac.currentTime + at);
      g.gain.exponentialRampToValueAtTime(0.12, ac.currentTime + at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + at + 0.45);
      o.connect(g).connect(ac.destination);
      o.start(ac.currentTime + at);
      o.stop(ac.currentTime + at + 0.5);
    });
    setTimeout(() => ac.close(), 1200);
  } catch {
    /* kein Ton – egal */
  }
}

/** Verkaufs-Feier: Konfetti + Ton (wenn erlaubt). */
export function celebrate({ sound = true } = {}) {
  confetti();
  if (sound) chime();
}
