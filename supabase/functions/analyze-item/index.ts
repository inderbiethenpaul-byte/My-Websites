// Typen für den Supabase-Editor (verhindert rote Markierungen bei "Deno")
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

// Supabase Edge Function "analyze-item"
//
// Erkennt anhand von Fotos Produktart, Marke, Farbe und Größe eines
// Kleidungsstücks mit Google Gemini. Der Gemini-Schlüssel liegt nur hier auf
// dem Server (Secret GEMINI_API_KEY) und ist nie im Browser sichtbar.
//
// Nur eingeloggte Mitglieder (Tabelle "members") dürfen die Funktion nutzen.
//
// Secrets (Supabase → Edge Functions → Secrets):
//   GEMINI_API_KEY   – Pflicht, aus Google AI Studio
//   GEMINI_MODEL     – optional, Standard: gemini-flash-latest
//   GEMINI_FALLBACK_MODELS – optional, Ersatzmodelle bei Überlastung (Komma-getrennt),
//                      Standard: gemini-flash-lite-latest

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const MAX_IMAGES = 4;
const MAX_IMAGE_CHARS = 2_000_000; // ~1,5 MB pro Bild (Base64)

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

async function isMember(req: Request): Promise<boolean> {
  const url = Deno.env.get("SUPABASE_URL");
  const apikey = req.headers.get("apikey") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const auth = req.headers.get("Authorization") ?? "";
  if (!url || !auth) return false;
  const res = await fetch(`${url}/rest/v1/rpc/is_member`, {
    method: "POST",
    headers: { apikey, Authorization: auth, "Content-Type": "application/json" },
    body: "{}",
  });
  if (!res.ok) return false;
  return (await res.json()) === true;
}

type ProductType = { key: string; label: string };

function buildPrompt(types: ProductType[]) {
  const list = types.map((t) => `- "${t.key}" = ${t.label}`).join("\n");
  return `Du hilfst beim Erstellen von Vinted-Listings für gebrauchte Kleidung.
Analysiere die Fotos EINES Kleidungsstücks (Vorderseite, Rückseite, Etiketten).

Gib zurück:
- product_type: genau einer dieser Schlüssel:
${list}
  Wenn nichts passt: "unbekannt".
- brand: Marke, nur wenn auf Etikett/Logo erkennbar oder eindeutig. Sonst "".
  Schreibweise wie die Marke selbst (z. B. "G-Star Raw", "Polo Ralph Lauren", "Nudie Jeans", "Uniqlo").
- color: Hauptfarbe auf Deutsch, kurz (z. B. "Blau", "Dunkelblau", "Schwarz", "Beige").
- size: Größe nur, wenn auf einem Etikett lesbar (z. B. "M", "L", "W32 L32", "EU 48"). Sonst "".
- confidence: "hoch", "mittel" oder "niedrig" – wie sicher du bei Marke und Größe bist.
- notes: kurzer deutscher Hinweis, falls etwas unsicher ist oder auffällt (z. B. Flecken). Sonst "".

Erfinde nichts. Lieber leer lassen als raten.`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Nur POST erlaubt." }, 405);

  try {
    if (!(await isMember(req))) return json({ error: "Kein Zugriff." }, 403);

    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) {
      return json({ error: "GEMINI_API_KEY fehlt (Supabase → Edge Functions → Secrets)." }, 500);
    }
    const primary = Deno.env.get("GEMINI_MODEL") || "gemini-flash-latest";
    // Ersatzmodelle, falls das Hauptmodell überlastet ist (eigenes Kontingent je Modell)
    const fallbacks = (Deno.env.get("GEMINI_FALLBACK_MODELS") || "gemini-flash-lite-latest")
      .split(",").map((m) => m.trim()).filter((m) => m && m !== primary);
    const models = [primary, ...fallbacks];

    const body = await req.json();
    const images: string[] = Array.isArray(body.images) ? body.images.slice(0, MAX_IMAGES) : [];
    const types: ProductType[] = Array.isArray(body.types) ? body.types.slice(0, 30) : [];
    if (!images.length) return json({ error: "Keine Fotos übergeben." }, 400);
    if (images.some((i) => typeof i !== "string" || i.length > MAX_IMAGE_CHARS)) {
      return json({ error: "Ein Foto ist zu groß." }, 400);
    }

    const keys = [...types.map((t) => String(t.key)), "unbekannt"];
    const payload = JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [
            { text: buildPrompt(types) },
            ...images.map((data) => ({ inline_data: { mime_type: "image/jpeg", data } })),
          ],
        },
      ],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            product_type: { type: "STRING", enum: keys },
            brand: { type: "STRING" },
            color: { type: "STRING" },
            size: { type: "STRING" },
            confidence: { type: "STRING", enum: ["hoch", "mittel", "niedrig"] },
            notes: { type: "STRING" },
          },
          required: ["product_type", "brand", "color", "size", "confidence", "notes"],
        },
      },
    });

    // Überlastet (503/500) → kurz warten und nochmal; dann nächstes Modell. 429/404 → direkt nächstes Modell.
    let data: any = null;
    let model = primary;
    let lastStatus = 0;
    let lastMsg = "";
    outer: for (const m of models) {
      for (let attempt = 0; attempt < 2; attempt++) {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`,
          { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey }, body: payload },
        );
        const body = await res.json().catch(() => ({}));
        if (res.ok) {
          data = body;
          model = m;
          break outer;
        }
        lastStatus = res.status;
        lastMsg = body?.error?.message || `Gemini-Fehler ${res.status}`;
        const busy = res.status === 503 || res.status === 500 || res.status === 504;
        if (busy && attempt === 0) {
          await new Promise((r) => setTimeout(r, 2000));
          continue;
        }
        if (busy || res.status === 429 || res.status === 404) continue outer;
        return json({ error: lastMsg }, 502);
      }
    }
    if (!data) {
      const hint = lastStatus === 404
        ? ` – Modell nicht gefunden. Secret GEMINI_MODEL auf ein aktuelles Modell setzen.`
        : lastStatus === 429
        ? " – Tageslimit des kostenlosen Kontingents erreicht. Später erneut versuchen."
        : "";
      return json({ error: lastMsg + hint }, 502);
    }

    const text = data?.candidates?.[0]?.content?.parts?.find((p: { text?: string }) => p.text)?.text;
    if (!text) return json({ error: "Die KI hat keine Antwort geliefert." }, 502);
    const result = JSON.parse(text);
    if (result.product_type === "unbekannt") result.product_type = "";
    return json({ result, model });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : String(err) }, 500);
  }
});
