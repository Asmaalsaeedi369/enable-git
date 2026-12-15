"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import { useI18n, type Lang } from "@/lib/i18n";
import { formatBytes } from "@/lib/format";
import { listMedia, MAX_BYTES, removeMedia, uploadMedia, type MediaItem } from "@/lib/media";

type Bi = { en: string; ar: string };

const UI = {
  title: { en: "Photos & videos", ar: "الصور والفيديو" },
  subtitle: {
    en: "Keep receipts, photos and short videos in your private storage. Only you can see them.",
    ar: "احتفظ بالإيصالات والصور والفيديوهات القصيرة في تخزينك الخاص. أنت وحدك من يراها.",
  },
  upload: { en: "Upload photos or videos", ar: "ارفع صورًا أو فيديو" },
  uploading: { en: "Uploading…", ar: "جارٍ الرفع…" },
  limit: { en: "Up to 50 MB per file.", ar: "حتى 50 ميغابايت للملف." },
  empty: { en: "Nothing uploaded yet.", ar: "لم ترفع شيئًا بعد." },
  loading: { en: "Loading…", ar: "جارٍ التحميل…" },
  delete: { en: "Delete", ar: "حذف" },
  confirmDelete: { en: "Delete this file? This cannot be undone.", ar: "حذف هذا الملف؟ لا يمكن التراجع." },
  unsupported: { en: "Could not open this file.", ar: "تعذّر فتح هذا الملف." },
} satisfies Record<string, Bi>;

const messageOf = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

export function MediaPanel() {
  const { lang } = useI18n();
  const L = (b: Bi) => (lang === "ar" ? b.ar : b.en);
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    listMedia()
      .then((rows) => active && setItems(rows))
      .catch((e) => active && setError(messageOf(e)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [reloadKey]);

  async function onPick(e: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (picked.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      for (const file of picked) {
        if (file.size > MAX_BYTES) throw new Error(`${file.name}: File is larger than 50 MB.`);
        await uploadMedia(file);
      }
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove(item: MediaItem) {
    if (!window.confirm(L(UI.confirmDelete))) return;
    setError(null);
    try {
      await removeMedia(item.path);
      setItems((prev) => prev.filter((i) => i.path !== item.path));
    } catch (err) {
      setError(messageOf(err));
    }
  }

  return (
    <div className="space-y-8">
      <section className="space-y-2 text-center">
        <h2 className="font-serif text-4xl text-[#2e3150]">{L(UI.title)}</h2>
        <p className="mx-auto max-w-2xl text-sm text-[#6f5f5c]">{L(UI.subtitle)}</p>
      </section>

      <div className="flex flex-col items-center gap-2">
        <label
          className={`cursor-pointer rounded-full bg-[#2e3150] px-6 py-2.5 text-sm font-medium text-white transition hover:bg-[#434870] ${
            busy ? "pointer-events-none opacity-60" : ""
          }`}
        >
          {busy ? L(UI.uploading) : L(UI.upload)}
          <input
            type="file"
            accept="image/*,video/*"
            multiple
            disabled={busy}
            onChange={onPick}
            className="sr-only"
          />
        </label>
        <p className="text-xs text-[#8a6f6a]">{L(UI.limit)}</p>
      </div>

      {error && <p className="text-center text-sm text-[#b4574d]">{error}</p>}

      {loading ? (
        <p className="text-center text-sm text-[#8a6f6a]">{L(UI.loading)}</p>
      ) : items.length === 0 ? (
        <p className="text-center text-sm text-[#8a6f6a]">{L(UI.empty)}</p>
      ) : (
        <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <li key={item.path} className="overflow-hidden rounded-2xl border border-[#f1e3df] bg-white/90 shadow-sm">
              <div className="aspect-video w-full bg-[#f7ece9]">
                {item.url && item.mime.startsWith("video/") ? (
                  <video src={item.url} controls preload="metadata" className="h-full w-full object-cover" />
                ) : item.url && item.mime.startsWith("image/") ? (
                  // Signed URLs are temporary, so the Next.js image optimiser is not used.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.url} alt={item.name} className="h-full w-full object-cover" />
                ) : (
                  <p className="flex h-full items-center justify-center text-xs text-[#8a6f6a]">{L(UI.unsupported)}</p>
                )}
              </div>
              <div className="flex items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#2e3150]" title={item.name}>
                    {item.name.replace(/^\d+-/, "")}
                  </p>
                  <p className="text-xs text-[#8a6f6a]">
                    {formatBytes(item.size)} · {new Date(item.createdAt).toLocaleDateString(lang as Lang)}
                  </p>
                </div>
                <button
                  onClick={() => remove(item)}
                  className="shrink-0 rounded-full px-2.5 py-1 text-xs text-[#8a6f6a] transition hover:bg-[#fbe4df] hover:text-[#b4574d]"
                >
                  {L(UI.delete)}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
