// Reads the amount, date and likely category from OCR text of a receipt.
// Pure text logic (no imports) so it can be tested on its own.
// Category names must match EXPENSE_CATEGORIES in budget.ts.

export type ReceiptGuess = {
  amount: number | null; // in currency units, e.g. 12.5
  date: string | null; // ISO yyyy-mm-dd
  category: string; // one of the expense categories
  merchantLine: string; // first meaningful line, shown as the note suggestion
};

const TOTAL_WORDS =
  /(grand\s*total|total\s*due|amount\s*due|total|balance\s*due|المجموع\s*الكلي|الإجمالي|الاجمالي|المجموع|المبلغ\s*المستحق|المستحق|الصافي|المبلغ)/i;

// Keyword → category. Order matters: first match wins.
const CATEGORY_RULES: { re: RegExp; category: string }[] = [
  { re: /(fuel|petrol|gasoline|diesel|gas\s*station|وقود|بنزين|محطة\s*وقود|محطة)/i, category: "Fuel" },
  { re: /(pharmac|clinic|hospital|medic|صيدلي|دواء|أدوية|عيادة|مستشفى|مستوصف)/i, category: "Health" },
  { re: /(restaurant|cafe|coffee|burger|pizza|bakery|food\s*court|مطعم|كافيه|كافي|قهوة|مخبز|بيتزا|برغر)/i, category: "Dining out" },
  { re: /(supermarket|grocer|hypermarket|hyper\s*market|mart\b|بقالة|سوبرماركت|سوبر\s*ماركت|هايبر|جمعية|تعاونية)/i, category: "Groceries" },
  { re: /(taxi|uber|careem|bus\b|metro|parking|تاكسي|كريم|أوبر|موقف|مواقف)/i, category: "Transport" },
  { re: /(telecom|mobile\s*top|internet|zain|ooredoo|stc\b|turkcell|اتصالات|انترنت|إنترنت|زين|أوريدو)/i, category: "Phone & internet" },
  { re: /(electric|water\s*bill|utility|كهرباء|ماء|مياه)/i, category: "Utilities" },
  { re: /(hotel|flight|airline|airways|travel|فندق|طيران|سفر|رحلة)/i, category: "Travel" },
  { re: /(cinema|movie|game|concert|سينما|ترفيه|ألعاب)/i, category: "Entertainment" },
  { re: /(school|univers|course|book\s*store|tuition|مدرسة|جامعة|دورة|تعليم|مكتبة)/i, category: "Education" },
  { re: /(cloth|fashion|apparel|shoe|boutique|ملابس|أزياء|احذية|أحذية|عباية)/i, category: "Clothing" },
  { re: /(insurance|تأمين)/i, category: "Insurance" },
  { re: /(subscription|netflix|spotify|icloud|youtube\s*premium|اشتراك)/i, category: "Subscriptions" },
  { re: /(mall|store|shop|retail|boutique|متجر|مول|تسوق)/i, category: "Shopping" },
];

/** Converts Arabic-Indic and Persian digits to western digits. */
function normaliseDigits(text: string): string {
  return text
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/** Reads a number like "1,234.500", "12,50", "12.5" into a float. */
function parseNumber(raw: string): number | null {
  let s = raw.replace(/\s/g, "");
  if (!/\d/.test(s)) return null;
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma !== -1 && lastDot !== -1) {
    // Whichever separator comes last is the decimal point.
    if (lastComma > lastDot) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(/,/g, "");
  } else if (lastComma !== -1) {
    // "12,50" is a decimal comma; "1,234" is a thousands separator.
    const after = s.length - lastComma - 1;
    s = after === 3 ? s.replace(/,/g, "") : s.replace(",", ".");
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Finds the amount: the number on a "total" line, otherwise the largest decimal figure. */
export function findAmount(text: string): number | null {
  const lines = text.split(/\n/).map((l) => normaliseDigits(l));
  const numberPattern = /\d[\d\s.,]*\d|\d/g;

  // 1. Prefer the last "total"-style line that has a number on it.
  for (let i = lines.length - 1; i >= 0; i--) {
    if (!TOTAL_WORDS.test(lines[i])) continue;
    const matches = lines[i].match(numberPattern) ?? [];
    const values = matches.map(parseNumber).filter((v): v is number => v !== null && v > 0);
    if (values.length) return values[values.length - 1];
  }

  // 2. Otherwise, the largest number that has a decimal part (most receipts show cents this way).
  let best: number | null = null;
  for (const line of lines) {
    for (const m of line.match(/\d+[.,]\d{1,3}\b/g) ?? []) {
      const v = parseNumber(m);
      if (v !== null && v > 0 && (best === null || v > best)) best = v;
    }
  }
  return best;
}

/** Finds a date and returns it as yyyy-mm-dd, or null. */
export function findDate(text: string): string | null {
  const s = normaliseDigits(text);
  const iso = s.match(/\b(20\d{2}|19\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (iso) return toIso(+iso[1], +iso[2], +iso[3]);
  const dmy = s.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/);
  if (dmy) {
    const year = dmy[3].length === 2 ? 2000 + +dmy[3] : +dmy[3];
    // Day-first is the usual format for receipts in this region.
    return toIso(year, +dmy[2], +dmy[1]);
  }
  return null;
}

function toIso(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function guessCategory(text: string): string {
  for (const rule of CATEGORY_RULES) if (rule.re.test(text)) return rule.category;
  return "Other";
}

/** First line that has letters and is not just a total or a date: usually the shop name. */
function findMerchant(text: string): string {
  for (const raw of text.split(/\n/)) {
    const line = raw.trim();
    if (line.length < 3 || line.length > 60) continue;
    if (TOTAL_WORDS.test(line)) continue;
    if (!/[A-Za-z؀-ۿ]{3,}/.test(line)) continue;
    if (/\d{2}[-/.]\d{2}/.test(line)) continue;
    return line;
  }
  return "";
}

export function parseReceipt(text: string): ReceiptGuess {
  return {
    amount: findAmount(text),
    date: findDate(text),
    category: guessCategory(text),
    merchantLine: findMerchant(text),
  };
}
