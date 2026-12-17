import { createClient } from "@supabase/supabase-js";

// Reads a receipt photo with a vision model (via OpenRouter) and returns the amount, date, merchant and category.
// The key lives only on the server (OPENROUTER_API_KEY). Only signed-in users can call it.

const DEFAULT_MODEL = "anthropic/claude-haiku-5.5";
const MAX_IMAGE_CHARS = 2_000_000; // about 1.5 MB of base64 JPEG
const MAX_CATEGORIES = 40;

type ScanResult = {
  amount: number | null;
  date: string | null;
  merchant: string;
  category: string;
  currency: string | null;
  barcode: string;
};

function json(body: unknown, status = 200) {
  return Response.json(body, { status });
}

function buildPrompt(categories: string[]) {
  return [
    "This is a photo of a receipt or bill. Read it and reply with JSON only, no other text.",
    "Fields:",
    '- "amount": the final total the customer paid, as a number (e.g. 12.500). Not the subtotal, tax or change. Use null if you cannot read it. Do not guess.',
    '- "date": the receipt date as YYYY-MM-DD, or null.',
    '- "merchant": the shop or company name, or null.',
    '- "barcode": the barcode number printed on the receipt (the digits under the bars), or an empty string if there is none.',
    '- "currency": the currency code printed on the receipt, such as USD, KWD or EUR. A $ sign alone means USD. Use null if you cannot tell.',
    `- "category": exactly one of these: ${categories.join(", ")}.`,
    "The receipt may be in Arabic or English. Arabic-Indic digits (٠-٩) are valid numbers.",
    'Reply like: {"amount": 12.5, "date": "2026-03-12", "merchant": "Fresh Mart", "category": "Groceries", "currency": "KWD"}',
  ].join("\n");
}

/** Pulls the first JSON object out of the model's reply and checks each field. */
function parseResult(text: string, categories: string[]): ScanResult | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1) return null;
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }

  const amount =
    typeof raw.amount === "number" && Number.isFinite(raw.amount) && raw.amount > 0 && raw.amount < 1e9
      ? Math.round(raw.amount * 1000) / 1000
      : null;
  const date =
    typeof raw.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.date) && !Number.isNaN(Date.parse(raw.date))
      ? raw.date
      : null;
  const merchant = typeof raw.merchant === "string" ? raw.merchant.trim().slice(0, 120) : "";
  const category =
    typeof raw.category === "string" && categories.includes(raw.category)
      ? raw.category
      : categories[categories.length - 1];

  const currency = typeof raw.currency === "string" && /^[A-Z]{3}$/.test(raw.currency) ? raw.currency : null;
  const barcode = typeof raw.barcode === "string" ? raw.barcode.replace(/[^0-9A-Za-z-]/g, "").slice(0, 64) : "";
  return { amount, date, merchant, category, currency, barcode };
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  const model = process.env.OPENROUTER_MODEL || DEFAULT_MODEL;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!apiKey || !url || !anonKey) {
    return json({ error: "The receipt reader is not set up yet." }, 503);
  }

  // Only signed-in users may use the key.
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!token) return json({ error: "Please sign in first." }, 401);
  const { data: auth } = await createClient(url, anonKey, { auth: { persistSession: false } }).auth.getUser(token);
  if (!auth.user) return json({ error: "Please sign in first." }, 401);

  let body: { image?: unknown; categories?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid request." }, 400);
  }

  const image = typeof body.image === "string" ? body.image : "";
  const prefix = "data:image/jpeg;base64,";
  if (!image.startsWith(prefix) || image.length > MAX_IMAGE_CHARS) {
    return json({ error: "Send a JPEG photo under 1.5 MB." }, 400);
  }
  const categories = Array.isArray(body.categories)
    ? body.categories.filter((c): c is string => typeof c === "string").slice(0, MAX_CATEGORIES)
    : [];
  if (categories.length === 0) return json({ error: "No categories given." }, 400);

  let reply: Response;
  try {
    reply = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
        "http-referer": "https://budget-tracker-asma.vercel.app",
        "x-title": "Budget Tracker",
      },
      body: JSON.stringify({
        model,
        max_tokens: 300,
        messages: [
          {
            role: "user",
            content: [
              { type: "image_url", image_url: { url: image } },
              { type: "text", text: buildPrompt(categories) },
            ],
          },
        ],
      }),
    });
  } catch {
    return json({ error: "Could not reach the reader. Try again." }, 502);
  }

  if (!reply.ok) {
    return json({ error: "The reader could not read this photo. Enter the details yourself." }, 502);
  }

  const payload = (await reply.json()) as { choices?: { message?: { content?: string } }[] };
  const text = payload.choices?.[0]?.message?.content ?? "";
  const result = parseResult(text, categories);
  if (!result) return json({ error: "The reader could not read this photo. Enter the details yourself." }, 502);

  return json(result);
}
