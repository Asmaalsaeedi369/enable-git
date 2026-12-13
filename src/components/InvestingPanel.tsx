"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useI18n, type Lang } from "@/lib/i18n";
import { fractionStep, minorToInput, toMinor } from "@/lib/currency";
import {
  fetchInvestments,
  insertInvestment,
  removeInvestment,
  updateInvestmentValue,
  type Investment,
} from "@/lib/db";
import { BOOKS, IDEAS, VIDEOS } from "@/lib/content";
import { todayISO } from "@/lib/budget";

const KINDS = ["stock", "etf", "fund", "bond", "gold", "realestate", "crypto", "savings", "business", "other"] as const;
type Kind = (typeof KINDS)[number];

function messageOf(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return "Something went wrong.";
}

/** Only http(s) links are allowed, so the asset link can't be a javascript: URL. */
function isSafeLink(url: string): boolean {
  return /^https?:\/\/\S+$/i.test(url);
}

export function InvestingPanel({ currency, money }: { currency: string; money: (minor: number) => string }) {
  const { t, lang } = useI18n();
  const [items, setItems] = useState<Investment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchInvestments(currency)
      .then((rows) => active && setItems(rows))
      .catch((e) => active && setError(messageOf(e)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [currency]);

  // Only show holdings in the selected currency (items from another currency may still be in state).
  const shown = useMemo(() => items.filter((i) => i.currency === currency), [items, currency]);

  const totals = useMemo(() => {
    const invested = shown.reduce((s, i) => s + i.invested, 0);
    const value = shown.reduce((s, i) => s + i.current, 0);
    return { invested, value, gain: value - invested };
  }, [shown]);

  async function run(action: () => Promise<void>) {
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(messageOf(e));
    }
  }

  function addItem(item: Omit<Investment, "id">) {
    return run(async () => {
      const saved = await insertInvestment(item);
      setItems((prev) => [saved, ...prev]);
    });
  }

  function updateValue(id: string, current: number) {
    return run(async () => {
      await updateInvestmentValue(id, current);
      setItems((prev) => prev.map((i) => (i.id === id ? { ...i, current } : i)));
    });
  }

  function removeItem(id: string) {
    return run(async () => {
      await removeInvestment(id);
      setItems((prev) => prev.filter((i) => i.id !== id));
    });
  }

  const videos = VIDEOS[lang as Lang] ?? VIDEOS.en;

  return (
    <div className="space-y-8">
      <header className="text-center">
        <p className="text-xs uppercase tracking-[0.35em] text-[#8a6f6a]">{t("invTitle")}</p>
        <h2 className="mt-2 font-serif text-3xl text-[#2e3150] sm:text-4xl">{t("invTitle")}</h2>
        <p className="mt-2 text-sm text-[#6f5f5c]">{t("invTagline")}</p>
      </header>

      {error && (
        <div className="rounded-xl border border-[#e8b4a9] bg-[#fdf1ee] px-4 py-3 text-center text-sm text-[#b4574d]">{error}</div>
      )}

      {/* Portfolio totals */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Tile label={t("invTotalInvested")} value={money(totals.invested)} accent="#9ba0c8" />
        <Tile label={t("invTotalValue")} value={money(totals.value)} accent="#a9b8a6" />
        <Tile
          label={t("invTotalGain")}
          value={`${totals.gain >= 0 ? "+" : "−"}${money(Math.abs(totals.gain))}`}
          accent={totals.gain >= 0 ? "#a9b8a6" : "#d98f83"}
        />
      </section>

      {/* Holdings */}
      <Card title={t("invHoldingsTitle")}>
        {loading ? (
          <p className="py-6 text-center text-sm text-[#8a6f6a]">{t("loadingData")}</p>
        ) : shown.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#8a6f6a]">{t("invEmpty")}</p>
        ) : (
          <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {shown.map((i) => (
              <HoldingCard
                key={i.id}
                item={i}
                money={money}
                currency={currency}
                onUpdate={(v) => updateValue(i.id, v)}
                onRemove={() => removeItem(i.id)}
              />
            ))}
          </ul>
        )}
      </Card>

      {/* Add */}
      <AddInvestment currency={currency} onAdd={addItem} />

      {/* Ideas */}
      <section className="space-y-3">
        <h3 className="text-center text-xs uppercase tracking-[0.25em] text-[#8a6f6a]">{t("invIdeasTitle")}</h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {IDEAS.map((idea) => (
            <article key={idea.id} className="flex flex-col rounded-2xl border border-[#f1e3df] bg-white/90 p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <h4 className="font-serif text-lg text-[#2e3150]">{idea.title[lang as Lang] ?? idea.title.en}</h4>
                <RiskBadge risk={idea.risk} />
              </div>
              <p className="mt-2 flex-1 text-sm text-[#6f5f5c]">{idea.summary[lang as Lang] ?? idea.summary.en}</p>
              <a
                href={idea.learn}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 self-start text-sm font-medium text-[#7e85b5] underline underline-offset-4 hover:text-[#2e3150]"
              >
                {t("learnMore")} ↗
              </a>
            </article>
          ))}
        </div>
      </section>

      {/* Videos */}
      <Card title={t("videosTitle")}>
        <p className="mb-4 text-center text-xs text-[#8a6f6a]">{t("videosHint")}</p>
        <ul className="space-y-3">
          {videos.map((v) => (
            <li key={v.url}>
              <a
                href={v.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start gap-4 rounded-xl border border-[#f1e3df] bg-white p-4 transition hover:border-[#9ba0c8] hover:shadow-sm"
              >
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#fbe4df] text-[#b4574d]">▶</span>
                <span className="min-w-0">
                  <span className="block font-medium text-[#2e3150]">{v.title}</span>
                  <span className="block text-sm text-[#6f5f5c]">{v.note[lang as Lang] ?? v.note.en}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </Card>

      {/* Books */}
      <Card title={t("booksTitle")}>
        <p className="mb-4 text-center text-xs text-[#8a6f6a]">{t("booksHint")}</p>
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {BOOKS.map((b) => (
            <li key={b.title}>
              <a
                href={`https://openlibrary.org/search?q=${encodeURIComponent(b.title)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="block h-full rounded-xl border border-[#f1e3df] bg-white p-4 transition hover:border-[#9ba0c8] hover:shadow-sm"
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="font-serif text-lg text-[#2e3150]">{b.title}</span>
                  <span className="shrink-0 text-xs text-[#8a6f6a]">{b.year}</span>
                </span>
                <span className="block text-sm text-[#6f5f5c]">{t("bookBy")} {b.author}</span>
                <span className="mt-2 block text-sm text-[#4d3f3c]">{b.summary[lang as Lang] ?? b.summary.en}</span>
                <span className="mt-2 block text-xs font-medium text-[#7e85b5]">{t("readOnline")} ↗</span>
              </a>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function Tile({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#f1e3df] bg-white/90 p-5 shadow-sm">
      <span className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: accent }} />
      <p className="text-xs uppercase tracking-[0.2em] text-[#8a6f6a]">{label}</p>
      <p className="mt-2 font-serif text-2xl text-[#2e3150]">{value}</p>
    </div>
  );
}

function RiskBadge({ risk }: { risk: "low" | "medium" | "high" }) {
  const { t } = useI18n();
  const color = risk === "low" ? "bg-[#e3efe8] text-[#4f7a63]" : risk === "medium" ? "bg-[#f5ecdc] text-[#8a6a2f]" : "bg-[#fbe4df] text-[#b4574d]";
  return (
    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] ${color}`}>
      {t("invRisk")}: {t(`risk_${risk}`)}
    </span>
  );
}

function HoldingCard({
  item,
  money,
  currency,
  onUpdate,
  onRemove,
}: {
  item: Investment;
  money: (minor: number) => string;
  currency: string;
  onUpdate: (current: number) => Promise<void>;
  onRemove: () => Promise<void>;
}) {
  const { t } = useI18n();
  const [value, setValue] = useState(minorToInput(item.current, currency));
  const gain = item.current - item.invested;
  const gainPct = item.invested > 0 ? (gain / item.invested) * 100 : 0;
  const progress = item.target > 0 ? Math.min(100, Math.round((item.current / item.target) * 100)) : null;
  const kindLabel = t(`kind_${(KINDS as readonly string[]).includes(item.kind) ? item.kind : "other"}` as "kind_other");

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-[#f1e3df] bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-serif text-lg text-[#2e3150]">{item.name}</p>
          <p className="text-xs text-[#8a6f6a]">
            {kindLabel} · {item.startedOn}
          </p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${gain >= 0 ? "bg-[#e3efe8] text-[#4f7a63]" : "bg-[#fbe4df] text-[#b4574d]"}`}>
          {gain >= 0 ? "+" : ""}
          {gainPct.toFixed(1)}%
        </span>
      </div>

      <dl className="grid grid-cols-3 gap-2 text-center text-xs">
        <div>
          <dt className="text-[#8a6f6a]">{t("invInvested")}</dt>
          <dd className="font-semibold text-[#2e3150]">{money(item.invested)}</dd>
        </div>
        <div>
          <dt className="text-[#8a6f6a]">{t("invValue")}</dt>
          <dd className="font-semibold text-[#2e3150]">{money(item.current)}</dd>
        </div>
        <div>
          <dt className="text-[#8a6f6a]">{t("invGain")}</dt>
          <dd className={`font-semibold ${gain >= 0 ? "text-[#5c7f6b]" : "text-[#b4574d]"}`}>
            {gain >= 0 ? "+" : "−"}
            {money(Math.abs(gain))}
          </dd>
        </div>
      </dl>

      <div>
        <div className="mb-1 flex justify-between text-xs text-[#6f5f5c]">
          <span>{t("invProgress")}</span>
          <span>{progress === null ? t("noLimit") : `${progress}% · ${t("invTarget")} ${money(item.target)}`}</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-[#f7ece9]">
          <div className="h-full rounded-full bg-[#9ba0c8] transition-all" style={{ width: `${progress ?? 0}%` }} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="number"
          step={fractionStep(currency)}
          min="0"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="w-32 rounded-lg border border-[#ebcfc8] bg-white px-2 py-1.5 text-sm outline-none focus:border-[#9ba0c8]"
          aria-label={t("invCurrentAmt")}
        />
        <button
          onClick={() => onUpdate(toMinor(value, currency))}
          className="rounded-full bg-[#fbeeeb] px-3 py-1.5 text-xs text-[#2e3150] hover:bg-[#f7ddd6]"
        >
          {t("invUpdate")}
        </button>
        <div className="ms-auto flex items-center gap-2">
          {isSafeLink(item.link) && (
            <a
              href={item.link}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full bg-[#2e3150] px-3 py-1.5 text-xs text-white hover:bg-[#434870]"
            >
              {t("invOpen")} ↗
            </a>
          )}
          <button onClick={onRemove} className="rounded-full px-2.5 py-1.5 text-xs text-[#8a6f6a] hover:bg-[#fbe4df] hover:text-[#b4574d]">
            {t("invDelete")}
          </button>
        </div>
      </div>
    </li>
  );
}

function AddInvestment({
  currency,
  onAdd,
}: {
  currency: string;
  onAdd: (item: Omit<Investment, "id">) => Promise<void>;
}) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<Kind>("etf");
  const [invested, setInvested] = useState("");
  const [current, setCurrent] = useState("");
  const [target, setTarget] = useState("");
  const [link, setLink] = useState("");
  const [startedOn, setStartedOn] = useState(todayISO);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const input =
    "w-full rounded-lg border border-[#ebcfc8] bg-white px-3 py-2 text-sm text-[#2e3150] outline-none focus:border-[#9ba0c8] focus:ring-2 focus:ring-[#c7cbe6]";

  async function submit(e: FormEvent) {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return setError(t("invNeedName"));
    const linkText = link.trim();
    if (linkText && !isSafeLink(linkText)) return setError(t("invBadLink"));
    const investedMinor = toMinor(invested, currency);
    const currentMinor = current.trim() === "" ? investedMinor : toMinor(current, currency);
    setError(null);
    setBusy(true);
    try {
      await onAdd({
        name: cleanName,
        kind,
        currency,
        invested: investedMinor,
        current: currentMinor,
        target: toMinor(target, currency),
        link: linkText,
        startedOn,
      });
      setName("");
      setInvested("");
      setCurrent("");
      setTarget("");
      setLink("");
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title={t("invAddTitle")}>
      <form onSubmit={submit} className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <label className="space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a]">
          {t("invName")}
          <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className={`${input} normal-case tracking-normal`} />
        </label>
        <label className="space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a]">
          {t("invKind")}
          <select value={kind} onChange={(e) => setKind(e.target.value as Kind)} className={`${input} normal-case tracking-normal`}>
            {KINDS.map((k) => (
              <option key={k} value={k}>{t(`kind_${k}` as "kind_other")}</option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a]">
          {t("invInvestedAmt")} ({currency})
          <input type="number" min="0" step={fractionStep(currency)} value={invested} onChange={(e) => setInvested(e.target.value)} className={`${input} normal-case tracking-normal`} />
        </label>
        <label className="space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a]">
          {t("invCurrentAmt")} ({currency})
          <input type="number" min="0" step={fractionStep(currency)} value={current} onChange={(e) => setCurrent(e.target.value)} className={`${input} normal-case tracking-normal`} />
        </label>
        <label className="space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a]">
          {t("invTargetAmt")} ({currency})
          <input type="number" min="0" step={fractionStep(currency)} value={target} onChange={(e) => setTarget(e.target.value)} className={`${input} normal-case tracking-normal`} />
        </label>
        <label className="space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a]">
          {t("invStarted")}
          <input type="date" value={startedOn} onChange={(e) => setStartedOn(e.target.value)} className={`${input} normal-case tracking-normal`} />
        </label>
        <label className="space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a] md:col-span-2">
          {t("invLink")}
          <input
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder={t("invLinkHint")}
            dir="ltr"
            className={`${input} normal-case tracking-normal`}
          />
        </label>
        {error && <p className="text-sm text-[#b4574d] md:col-span-2">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="rounded-full bg-[#2e3150] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#434870] disabled:opacity-60 md:col-span-2"
        >
          {t("invSave")}
        </button>
      </form>
    </Card>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-[#f1e3df] bg-white/90 shadow-[0_1px_2px_rgba(46,49,80,0.05),0_8px_24px_-12px_rgba(46,49,80,0.12)]">
      <h3 className="bg-[#9ba0c8] px-5 py-3 text-center text-xs font-medium uppercase tracking-[0.25em] text-white">{title}</h3>
      <div className="p-5">{children}</div>
    </section>
  );
}
