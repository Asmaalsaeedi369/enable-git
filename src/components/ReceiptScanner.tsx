"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { useI18n } from "@/lib/i18n";
import { todayISO, type Transaction } from "@/lib/budget";
import { CURRENCIES, toMinor } from "@/lib/currency";
import { uploadReceipt } from "@/lib/media";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";

/** Converts any picked image to a JPEG no wider than 1600px (the AI reader takes JPEG only). */
async function toJpegDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}

type ScanReply = {
  amount: number | null;
  date: string | null;
  merchant: string;
  category: string;
  currency: string | null;
  barcode: string;
  error?: string;
};

type Bi = { en: string; ar: string };

const UI = {
  title: { en: "Scan a receipt", ar: "امسح الإيصال" },
  subtitle: {
    en: "Take a photo of a receipt. AI reads the amount, date and category. Check them, then save.",
    ar: "صوّر الإيصال. الذكاء الاصطناعي يقرأ المبلغ والتاريخ والفئة. راجعها ثم احفظ.",
  },
  take: { en: "Take or choose a photo", ar: "التقط صورة أو اختر ملفًا" },
  reading: { en: "Reading receipt…", ar: "جارٍ قراءة الإيصال…" },
  signIn: { en: "Sign in to scan receipts.", ar: "سجّل الدخول لمسح الإيصالات." },
  aiFailed: {
    en: "The reader could not read this photo. Enter the details below yourself.",
    ar: "تعذّرت قراءة الصورة. أدخل التفاصيل أدناه بنفسك.",
  },
  noAmount: { en: "We couldn't find the amount. Type it in below.", ar: "لم نجد المبلغ. اكتبه أدناه." },
  amount: { en: "Amount", ar: "المبلغ" },
  barcode: { en: "Barcode on receipt", ar: "الباركود على الإيصال" },
  currency: { en: "Currency", ar: "العملة" },
  currencyMismatch: {
    en: "This receipt is not in your budget currency. Check the amount and currency before saving.",
    ar: "هذا الإيصال ليس بعملة ميزانيتك. راجع المبلغ والعملة قبل الحفظ.",
  },
  date: { en: "Date", ar: "التاريخ" },
  category: { en: "Category", ar: "الفئة" },
  note: { en: "Shop or note", ar: "المتجر أو ملاحظة" },
  keep: { en: "Keep the receipt photo (public link)", ar: "احفظ صورة الإيصال (رابط عام)" },
  save: { en: "Save as expense", ar: "احفظ كمصروف" },
  saving: { en: "Saving…", ar: "جارٍ الحفظ…" },
  discard: { en: "Discard", ar: "تجاهل" },
  saved: { en: "Saved as an expense.", ar: "تم حفظه كمصروف." },
  enterAmount: { en: "Enter an amount greater than zero.", ar: "أدخل مبلغًا أكبر من صفر." },
} satisfies Record<string, Bi>;

type Draft = { amount: string; date: string; category: string; note: string; currency: string; barcode: string };

const messageOf = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

export function ReceiptScanner({
  currency,
  categories,
  catLabel,
  onSave,
}: {
  currency: string;
  categories: string[];
  catLabel: (c: string) => string;
  onSave: (tx: Omit<Transaction, "id">) => Promise<void>;
}) {
  const { lang } = useI18n();
  const L = (b: Bi) => (lang === "ar" ? b.ar : b.en);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [keepPhoto, setKeepPhoto] = useState(true);
  const [busy, setBusy] = useState(false);
  const [noAmount, setNoAmount] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  function reset() {
    if (preview) URL.revokeObjectURL(preview);
    setFile(null);
    setPreview(null);
    setDraft(null);
    setNoAmount(false);
    setError(null);
  }

  async function onPick(e: ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    e.target.value = "";
    if (!picked) return;
    if (preview) URL.revokeObjectURL(preview);
    setFile(picked);
    setPreview(URL.createObjectURL(picked));
    setDraft(null);
    setDone(false);
    setError(null);
    setNoAmount(false);
    // Prefill an empty form first, so the user can type even if the reader fails.
    setDraft({ amount: "", date: todayISO(), category: categories[categories.length - 1], note: "", currency, barcode: "" });
    setBusy(true);
    try {
      if (!supabaseConfigured) throw new Error("not-configured");
      const { data } = await getSupabase().auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error("not-signed-in");

      const image = await toJpegDataUrl(picked);
      const res = await fetch("/api/scan-receipt", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ image, categories }),
      });
      const reply = (await res.json()) as ScanReply;
      if (!res.ok) throw new Error(reply.error ?? "scan-failed");

      setNoAmount(reply.amount === null);
      setDraft({
        amount: reply.amount !== null ? String(reply.amount) : "",
        date: reply.date ?? todayISO(),
        category: categories.includes(reply.category) ? reply.category : categories[categories.length - 1],
        note: reply.merchant,
        barcode: reply.barcode ?? "",
        currency: reply.currency && CURRENCIES.some((c) => c.code === reply.currency) ? reply.currency : currency,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      setError(msg === "not-signed-in" ? L(UI.signIn) : L(UI.aiFailed));
      console.error(err);
    } finally {
      setBusy(false);
    }
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!draft) return;
    const minor = toMinor(draft.amount, draft.currency);
    if (minor <= 0) {
      setError(L(UI.enterAmount));
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const receiptUrl = keepPhoto && file ? await uploadReceipt(file) : null;
      await onSave({
        type: "expense",
        amount: minor,
        currency: draft.currency,
        category: draft.category,
        note: draft.note.trim(),
        date: draft.date,
        receiptUrl,
        receiptBarcode: draft.barcode.trim() || null,
      });
      setDone(true);
      reset();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  const input =
    "w-full rounded-lg border border-[#ebcfc8] bg-white px-3 py-2 text-sm text-[#2e3150] outline-none transition focus:border-[#9ba0c8] focus:ring-2 focus:ring-[#c7cbe6]";

  return (
    <section className="overflow-hidden rounded-2xl border border-[#f1e3df] bg-white/90 shadow-[0_1px_2px_rgba(46,49,80,0.05),0_8px_24px_-12px_rgba(46,49,80,0.12)]">
      <h2 className="bg-[#9ba0c8] px-5 py-3 text-center text-xs font-medium uppercase tracking-[0.25em] text-white">{L(UI.title)}</h2>
      <div className="space-y-5 p-5">
        <p className="text-center text-xs text-[#8a6f6a]">{L(UI.subtitle)}</p>

        <div className="flex justify-center">
          <label
            className={`cursor-pointer rounded-full bg-[#2e3150] px-6 py-2.5 text-sm font-medium text-white transition hover:bg-[#434870] ${
              busy ? "pointer-events-none opacity-60" : ""
            }`}
          >
            {L(UI.take)}
            <input type="file" accept="image/*" capture="environment" disabled={busy} onChange={onPick} className="sr-only" />
          </label>
        </div>

        {busy && (
          <div className="flex flex-col items-center gap-2 py-2" role="status" aria-live="polite">
            <span className="animate-bounce text-4xl" aria-hidden="true">
              🤔
            </span>
            <p className="text-sm text-[#6f5f5c]">{L(UI.reading)}</p>
          </div>
        )}

        {done && <p className="text-center text-sm text-[#5c7f6b]">{L(UI.saved)}</p>}
        {error && <p className="text-center text-sm text-[#b4574d]">{error}</p>}

        {draft && preview && (
          <form onSubmit={save} className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="" className="max-h-80 w-full rounded-xl border border-[#f1e3df] object-contain bg-[#fdf7f6]" />
            <div className="space-y-3">
              {noAmount && <p className="text-xs text-[#b4574d]">{L(UI.noAmount)}</p>}
              <label className="block space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a]">
                {L(UI.amount)}
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  value={draft.amount}
                  onChange={(e) => setDraft({ ...draft, amount: e.target.value })}
                  className={`${input} normal-case tracking-normal`}
                />
              </label>
              <label className="block space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a]">
                {L(UI.currency)}
                <select value={draft.currency} onChange={(e) => setDraft({ ...draft, currency: e.target.value })} className={`${input} normal-case tracking-normal`}>
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} · {c.name}
                    </option>
                  ))}
                </select>
              </label>
              {draft.currency !== currency && <p className="text-xs text-[#b4574d]">{L(UI.currencyMismatch)}</p>}
              <label className="block space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a]">
                {L(UI.date)}
                <input type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} className={`${input} normal-case tracking-normal`} />
              </label>
              <label className="block space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a]">
                {L(UI.category)}
                <select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} className={`${input} normal-case tracking-normal`}>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {catLabel(c)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a]">
                {L(UI.barcode)}
                <input value={draft.barcode} maxLength={64} onChange={(e) => setDraft({ ...draft, barcode: e.target.value })} className={`${input} normal-case tracking-normal`} />
              </label>
              <label className="block space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a]">
                {L(UI.note)}
                <input value={draft.note} maxLength={120} onChange={(e) => setDraft({ ...draft, note: e.target.value })} className={`${input} normal-case tracking-normal`} />
              </label>
              <label className="flex items-center gap-2 text-xs text-[#6f5f5c]">
                <input type="checkbox" checked={keepPhoto} onChange={(e) => setKeepPhoto(e.target.checked)} />
                {L(UI.keep)}
              </label>
              <div className="flex gap-2 pt-1">
                <button type="submit" disabled={busy} className="flex-1 rounded-full bg-[#2e3150] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#434870] disabled:opacity-60">
                  {busy ? L(UI.saving) : L(UI.save)}
                </button>
                <button type="button" onClick={reset} disabled={busy} className="rounded-full border border-[#ebcfc8] px-4 py-2.5 text-sm text-[#6f5f5c] hover:bg-white">
                  {L(UI.discard)}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
