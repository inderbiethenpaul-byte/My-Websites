/**
 * KI-Erkennung mit automatischen Wiederholungen, wenn Googles KI ausgelastet ist.
 * Wird von Vinted Desk und Listing Studio gemeinsam benutzt.
 */
import { toAiImage } from "./images.js";

const isBusyError = (err) =>
  /high demand|overloaded|unavailable|try again later|503|500|502|504|resource has been exhausted/i.test(
    String((err && err.message) || err)
  );

/**
 * analyze: ({ images, types }) => Promise<result> (die Edge Function).
 * Gibt ein bereinigtes Ergebnis zurück (nur bekannte Produktarten).
 */
export async function analyzeImages(analyze, blobs, productTypes, { onRetry } = {}) {
  if (!blobs.length) throw new Error("Bitte zuerst Fotos hinzufügen.");
  const images = [];
  for (const b of blobs.slice(0, 4)) images.push(await toAiImage(b));
  const types = productTypes.map((t) => ({ key: t.key, label: t.label }));
  const waits = [3, 8, 15];
  let result;
  for (let attempt = 0; ; attempt++) {
    try {
      result = await analyze({ images, types });
      break;
    } catch (err) {
      if (!isBusyError(err) || attempt >= waits.length) {
        if (isBusyError(err)) {
          throw new Error("Googles KI ist gerade überlastet. Versuch es in ein paar Minuten nochmal – deine Fotos bleiben drin.");
        }
        throw err;
      }
      if (onRetry) onRetry(attempt + 1, waits[attempt]);
      await new Promise((r) => setTimeout(r, waits[attempt] * 1000));
    }
  }
  const known = new Set(types.map((t) => t.key));
  return {
    product_type: known.has(result.product_type) ? result.product_type : "",
    brand: String(result.brand || "").trim(),
    color: String(result.color || "").trim(),
    size: String(result.size || "").trim(),
    confidence: result.confidence || "",
    notes: String(result.notes || "").trim(),
  };
}
