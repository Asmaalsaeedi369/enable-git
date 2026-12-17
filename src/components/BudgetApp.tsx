"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, OTHER, Transaction, TxType, currentMonth, monthKey, todayISO } from "@/lib/budget";
import { CURRENCIES, DEFAULT_CURRENCY, fractionStep, formatMoney, minorFactor, minorToInput, toMinor } from "@/lib/currency";
import {
  addCustomCategory,
  fetchBudgets,
  fetchCustomCategories,
  fetchTransactions,
  insertTransaction,
  removeAllData,
  removeTransaction,
  saveBudget,
} from "@/lib/db";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { passwordChecks, PASSWORD_RULES, passwordIsValid } from "@/lib/password";
import { LangProvider, LangSwitch, useI18n, type Lang } from "@/lib/i18n";
import { CATEGORY_AR, QUOTES } from "@/lib/content";
import { Calendar, type DayTotals } from "@/components/Calendar";
import { InvestingPanel } from "@/components/InvestingPanel";
import { LearnPanel } from "@/components/LearnPanel";
import { MediaPanel } from "@/components/MediaPanel";
import { ReceiptScanner } from "@/components/ReceiptScanner";
import { uploadReceipt, RECEIPT_MAX_BYTES } from "@/lib/media";

// Palette inspired by a soft blush / dusty periwinkle budget template.
const CHART_COLORS = ["#9ba0c8", "#e8b4a9", "#c7cbe6", "#d98f83", "#7e85b5", "#f1d3cb", "#a9b8a6", "#d8cde8"];

const subscribeNoop = () => () => {};
const pad = (n: number) => String(n).padStart(2, "0");

function messageOf(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return "Something went wrong.";
}

/** Categories shown in a dropdown: built-ins, then the user's custom ones, with "Other" last. */
function withCustom(builtIn: readonly string[], custom: string[]): string[] {
  const base = builtIn.filter((c) => c !== OTHER);
  const extra = custom.filter((c) => !base.some((b) => b.toLowerCase() === c.toLowerCase()));
  return [...base, ...extra, OTHER];
}

// Entry point: only renders in the browser (no server-side Date or localStorage).
export default function BudgetApp() {
  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
  if (!mounted) return <div className="p-16 text-center font-serif text-lg text-[#8a6f6a]">…</div>;
  return (
    <LangProvider>
      <Root />
    </LangProvider>
  );
}

function Root() {
  const { t, dir } = useI18n();
  return (
    <div dir={dir} className="min-h-screen">
      {!supabaseConfigured ? <SetupNotice /> : <AuthGate loading={t("loading")} />}
    </div>
  );
}

function SetupNotice() {
  const { t } = useI18n();
  return (
    <div className="mx-auto max-w-xl p-10 text-center">
      <h1 className="font-serif text-3xl text-[#2e3150]">{t("connectTitle")}</h1>
      <p className="mt-4 text-sm text-[#6f5f5c]">{t("connectBody")}</p>
      <div className="mt-4 flex justify-center">
        <LangSwitch />
      </div>
    </div>
  );
}

// 3–20 letters (any language), numbers or underscores.
const USERNAME_RE = /^[\p{L}\p{N}_]{3,20}$/u;

/** The name shown in the app: the chosen username, else the provider name, else the email prefix. */
function displayName(user: User): string {
  const m = (user.user_metadata ?? {}) as Record<string, unknown>;
  const raw = m.username ?? m.full_name ?? m.name ?? (user.email ? user.email.split("@")[0] : "");
  return String(raw || "friend");
}

function AuthGate({ loading }: { loading: string }) {
  // undefined = still checking, null = signed out, Session = signed in.
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  // True after the person opens a password-reset link: they must choose a new password first.
  const [recovering, setRecovering] = useState(false);

  useEffect(() => {
    const sb = getSupabase();
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((event, s) => {
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
      setSession(s);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) return <div className="p-16 text-center font-serif text-lg text-[#8a6f6a]">{loading}</div>;
  if (recovering && session) return <NewPasswordForm onDone={() => setRecovering(false)} />;
  if (session === null) return <AuthForm />;
  return <Dashboard name={displayName(session.user)} />;
}

const AUTH_INPUT =
  "w-full rounded-lg border border-[#ebcfc8] bg-white px-3 py-2.5 text-sm text-[#2e3150] outline-none focus:border-[#9ba0c8] focus:ring-2 focus:ring-[#c7cbe6]";

function PasswordChecklist({ password }: { password: string }) {
  const { t } = useI18n();
  const checks = passwordChecks(password);
  return (
    <ul className="space-y-1 rounded-lg bg-[#fdf7f6] p-3 text-xs" aria-label={t("passwordRules")}>
      {PASSWORD_RULES.map((rule) => {
        const ok = checks[rule.key];
        return (
          <li key={rule.key} className={ok ? "text-[#5c7f6b]" : "text-[#8a6f6a]"}>
            {ok ? "✓" : "•"} {t(`rule_${rule.key}` as "rule_length")}
          </li>
        );
      })}
    </ul>
  );
}

function AuthForm() {
  const { t } = useI18n();
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const signupBlocked = mode === "signup" && !passwordIsValid(password);

  function switchMode(next: "signin" | "signup" | "forgot") {
    setMode(next);
    setError(null);
    setInfo(null);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (mode === "forgot") {
      setBusy(true);
      try {
        const { error } = await getSupabase().auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/`,
        });
        if (error) throw error;
        setInfo(t("resetSent"));
      } catch (err) {
        setError(messageOf(err));
      } finally {
        setBusy(false);
      }
      return;
    }

    if (mode === "signup" && !USERNAME_RE.test(username.trim())) {
      setError(t("usernameInvalid"));
      return;
    }
    if (signupBlocked) {
      setError(t("passwordNotMet"));
      return;
    }
    setBusy(true);
    const sb = getSupabase();
    try {
      if (mode === "signin") {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { data, error } = await sb.auth.signUp({
          email,
          password,
          options: { data: { username: username.trim() } },
        });
        if (error) throw error;
        if (!data.session) setInfo(t("confirmEmail"));
      }
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  const buttonText = mode === "forgot" ? t("sendReset") : mode === "signin" ? t("signIn") : t("createAccount");

  return (
    <div className="mx-auto flex min-h-screen max-w-md items-center px-4 py-10">
      <div className="w-full space-y-6 rounded-3xl border border-[#f1e3df] bg-white/90 p-8 shadow-[0_8px_24px_-12px_rgba(46,49,80,0.15)]">
        <div className="text-center">
          <p className="text-xs uppercase tracking-[0.35em] text-[#8a6f6a]">{t("appEyebrow")}</p>
          <h1 className="mt-2 font-serif text-4xl text-[#2e3150]">{t("appTitle")}</h1>
        </div>
        <div className="flex justify-center">
          <LangSwitch />
        </div>

        {mode !== "forgot" && (
          <div className="grid grid-cols-2 gap-1.5 rounded-full bg-[#fbeeeb] p-1">
            {(["signin", "signup"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => switchMode(m)}
                className={`rounded-full px-3 py-1.5 text-sm transition ${mode === m ? "bg-[#2e3150] text-white shadow" : "text-[#6f5f5c]"}`}
              >
                {m === "signin" ? t("signIn") : t("createAccount")}
              </button>
            ))}
          </div>
        )}

        {mode === "forgot" && <p className="text-center text-sm text-[#6f5f5c]">{t("forgotIntro")}</p>}

        <form onSubmit={submit} className="space-y-4">
          {mode === "signup" && (
            <label className="block space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a]">
              {t("username")}
              <input
                required
                maxLength={20}
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className={`${AUTH_INPUT} normal-case tracking-normal`}
              />
              <span className="block text-[11px] normal-case tracking-normal text-[#b0a09c]">{t("usernameHint")}</span>
            </label>
          )}
          <label className="block space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a]">
            {t("email")}
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={`${AUTH_INPUT} normal-case tracking-normal`}
            />
          </label>
          {mode !== "forgot" && (
            <label className="block space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a]">
              {t("password")}
              <input
                type="password"
                required
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${AUTH_INPUT} normal-case tracking-normal`}
              />
            </label>
          )}
          {mode === "signin" && (
            <div className="text-end">
              <button type="button" onClick={() => switchMode("forgot")} className="text-xs text-[#6f5f5c] underline underline-offset-4">
                {t("forgotPassword")}
              </button>
            </div>
          )}
          {mode === "signup" && <PasswordChecklist password={password} />}

          {error && <p className="text-sm text-[#b4574d]">{error}</p>}
          {info && <p className="text-sm text-[#5c7f6b]">{info}</p>}
          <button
            type="submit"
            disabled={busy || signupBlocked}
            className="w-full rounded-full bg-[#2e3150] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#434870] disabled:opacity-50"
          >
            {busy ? t("pleaseWait") : buttonText}
          </button>
        </form>

        {mode === "forgot" && (
          <div className="text-center">
            <button type="button" onClick={() => switchMode("signin")} className="text-xs text-[#6f5f5c] underline underline-offset-4">
              {t("backToSignIn")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// Shown after the person opens the link in their password-reset email.
function NewPasswordForm({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const blocked = !passwordIsValid(password);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (blocked) {
      setError(t("passwordNotMet"));
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const { error } = await getSupabase().auth.updateUser({ password });
      if (error) throw error;
      onDone();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md items-center px-4 py-10">
      <div className="w-full space-y-6 rounded-3xl border border-[#f1e3df] bg-white/90 p-8 shadow-[0_8px_24px_-12px_rgba(46,49,80,0.15)]">
        <div className="text-center">
          <p className="text-xs uppercase tracking-[0.35em] text-[#8a6f6a]">{t("appEyebrow")}</p>
          <h1 className="mt-2 font-serif text-3xl text-[#2e3150]">{t("setNewPassword")}</h1>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <label className="block space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a]">
            {t("password")}
            <input
              type="password"
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`${AUTH_INPUT} normal-case tracking-normal`}
            />
          </label>
          <PasswordChecklist password={password} />
          {error && <p className="text-sm text-[#b4574d]">{error}</p>}
          <button
            type="submit"
            disabled={busy || blocked}
            className="w-full rounded-full bg-[#2e3150] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#434870] disabled:opacity-50"
          >
            {busy ? t("pleaseWait") : t("saveNewPassword")}
          </button>
        </form>
      </div>
    </div>
  );
}

/* ---------- Quote ---------- */

// Each quote stays for a random time between 10 and 30 seconds, then the next one appears.
const QUOTE_MIN_MS = 10_000;
const QUOTE_MAX_MS = 30_000;

function randomQuoteIndex(exclude?: number): number {
  let i = Math.floor(Math.random() * QUOTES.length);
  if (exclude !== undefined && QUOTES.length > 1) {
    while (i === exclude) i = Math.floor(Math.random() * QUOTES.length);
  }
  return i;
}

function QuoteCard() {
  const { t, lang } = useI18n();
  // trail: quotes shown so far. pos: the one on screen. Back moves pos; going past the end adds a new quote.
  const [state, setState] = useState(() => ({ trail: [randomQuoteIndex()], pos: 0 }));
  const current = state.trail[state.pos];
  const q = QUOTES[current];

  const advance = useCallback(() => {
    const candidate = randomQuoteIndex(current);
    setState((s) =>
      s.pos < s.trail.length - 1
        ? { ...s, pos: s.pos + 1 }
        : { trail: [...s.trail, candidate], pos: s.pos + 1 },
    );
  }, [current]);

  const back = () => setState((s) => ({ ...s, pos: Math.max(0, s.pos - 1) }));

  // Restart the timer whenever the quote on screen changes (including manual moves).
  useEffect(() => {
    const delay = QUOTE_MIN_MS + Math.random() * (QUOTE_MAX_MS - QUOTE_MIN_MS);
    const id = window.setTimeout(advance, delay);
    return () => window.clearTimeout(id);
  }, [state.pos, advance]);

  const arrow =
    "flex h-9 w-9 items-center justify-center rounded-full border border-[#ebcfc8] bg-white/80 text-lg leading-none text-[#6f5f5c] transition hover:bg-white disabled:opacity-40";

  return (
    <section className="relative mx-auto max-w-2xl overflow-hidden rounded-3xl border border-[#f1e3df] bg-gradient-to-br from-white via-[#fdf7f6] to-[#f7e6e1] p-8 text-center shadow-[0_12px_30px_-16px_rgba(46,49,80,0.25)]">
      <span aria-hidden="true" className="pointer-events-none absolute -end-6 -top-8 select-none font-serif text-[9rem] leading-none text-[#9ba0c8]/15">
        “
      </span>
      <p className="text-[11px] uppercase tracking-[0.35em] text-[#8a6f6a]">{t("quoteLabel")}</p>
      <blockquote className="mt-3 font-serif text-2xl leading-relaxed text-[#2e3150] sm:text-3xl">
        “{q.text[lang as Lang] ?? q.text.en}”
      </blockquote>
      <p className="mt-4 text-sm text-[#6f5f5c]">— {q.by[lang as Lang] ?? q.by.en}</p>
      <div className="mt-5 flex items-center justify-center gap-4">
        <button onClick={back} disabled={state.pos === 0} aria-label={t("prevQuote")} className={arrow}>
          <span className="inline-block rtl:rotate-180">‹</span>
        </button>
        <button onClick={advance} aria-label={t("nextQuote")} className={arrow}>
          <span className="inline-block rtl:rotate-180">›</span>
        </button>
      </div>
    </section>
  );
}

/* ---------- Dashboard ---------- */

type View = "budget" | "investing" | "learn" | "media";

function Dashboard({ name }: { name: string }) {
  const { t, lang } = useI18n();
  const [view, setView] = useState<View>("budget");
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<Record<string, number>>({});
  const [customIncome, setCustomIncome] = useState<string[]>([]);
  const [customExpense, setCustomExpense] = useState<string[]>([]);
  const [currency, setCurrency] = useState<string>(DEFAULT_CURRENCY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [month, setMonth] = useState<string>(currentMonth);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [formDate, setFormDate] = useState<string>(todayISO);

  useEffect(() => {
    let active = true;
    Promise.all([fetchTransactions(), fetchCustomCategories()])
      .then(([tx, cats]) => {
        if (!active) return;
        setTransactions(tx);
        setCustomIncome(cats.income);
        setCustomExpense(cats.expense);
      })
      .catch((e) => active && setError(messageOf(e)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetchBudgets(currency)
      .then((b) => active && setBudgets(b))
      .catch((e) => active && setError(messageOf(e)));
    return () => {
      active = false;
    };
  }, [currency]);

  async function attempt(action: () => Promise<void>) {
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(messageOf(e));
    }
  }

  const expenseCategories = useMemo(() => withCustom(EXPENSE_CATEGORIES, customExpense), [customExpense]);
  const incomeCategories = useMemo(() => withCustom(INCOME_CATEGORIES, customIncome), [customIncome]);
  const factor = minorFactor(currency);

  const ledger = useMemo(() => transactions.filter((t) => t.currency === currency), [transactions, currency]);
  const monthTx = useMemo(() => ledger.filter((t) => monthKey(t.date) === month), [ledger, month]);
  const shownTx = useMemo(() => (selectedDay ? monthTx.filter((t) => t.date === selectedDay) : monthTx), [monthTx, selectedDay]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    const byCategory: Record<string, number> = {};
    for (const tx of monthTx) {
      if (tx.type === "income") income += tx.amount;
      else {
        expense += tx.amount;
        byCategory[tx.category] = (byCategory[tx.category] ?? 0) + tx.amount;
      }
    }
    return { income, expense, balance: income - expense, byCategory };
  }, [monthTx]);

  const dayTotals = useMemo(() => {
    const out: Record<string, DayTotals> = {};
    for (const tx of monthTx) {
      const d = (out[tx.date] ??= { income: 0, expense: 0 });
      if (tx.type === "income") d.income += tx.amount;
      else d.expense += tx.amount;
    }
    return out;
  }, [monthTx]);

  const visibleTx = useMemo(() => [...shownTx].sort((a, b) => (a.date < b.date ? 1 : -1)), [shownTx]);

  function addTransaction(tx: Omit<Transaction, "id">) {
    return attempt(async () => {
      const saved = await insertTransaction(tx);
      setTransactions((prev) => [saved, ...prev]);
      // Show the view in the saved transaction's currency, so the new row is visible in the table.
      setCurrency(tx.currency);
    });
  }

  function deleteTransaction(id: string) {
    return attempt(async () => {
      await removeTransaction(id);
      setTransactions((prev) => prev.filter((tx) => tx.id !== id));
    });
  }

  function setBudget(category: string, limitMinor: number) {
    return attempt(async () => {
      await saveBudget(currency, category, limitMinor);
      setBudgets((prev) => {
        const next = { ...prev };
        if (limitMinor > 0) next[category] = limitMinor;
        else delete next[category];
        return next;
      });
    });
  }

  async function createCategory(kind: TxType, name: string) {
    await addCustomCategory(kind === "income" ? "income" : "expense", name);
    if (kind === "income") setCustomIncome((prev) => [...prev, name]);
    else setCustomExpense((prev) => [...prev, name]);
  }

  function clearAll() {
    if (!window.confirm(t("confirmResetAll"))) return;
    return attempt(async () => {
      await removeAllData();
      setTransactions([]);
      setBudgets({});
      setCustomIncome([]);
      setCustomExpense([]);
    });
  }

  async function signOut() {
    await getSupabase().auth.signOut();
  }

  function pickDay(day: string) {
    setSelectedDay((cur) => (cur === day ? null : day));
    setFormDate(day);
  }

  function shiftMonth(delta: number) {
    const [y, m] = month.split("-").map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    setMonth(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`);
    setSelectedDay(null);
  }

  function goToday() {
    setMonth(currentMonth());
    setSelectedDay(todayISO());
    setFormDate(todayISO());
  }

  const money = (minor: number) => formatMoney(minor, currency);
  const savingsRate = totals.income > 0 ? Math.round((totals.balance / totals.income) * 100) : null;
  const catLabel = (c: string) => (lang === "ar" ? CATEGORY_AR[c] ?? c : c);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-4 pb-16 pt-8 sm:px-8">
      {/* Top bar */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <LangSwitch />
          <span className="hidden text-xs text-[#6f5f5c] sm:inline">{name}</span>
        </div>
        <nav className="flex rounded-full border border-[#ebcfc8] bg-white/70 p-0.5 text-sm">
          {(["budget", "investing", "learn", "media"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              aria-current={view === v ? "page" : undefined}
              className={`rounded-full px-4 py-1.5 transition ${view === v ? "bg-[#2e3150] text-white" : "text-[#6f5f5c]"}`}
            >
              {v === "budget" ? t("navBudget") : v === "investing" ? t("navInvesting") : v === "learn" ? t("navLearn") : t("navMedia")}
            </button>
          ))}
        </nav>
        <button onClick={signOut} className="rounded-full border border-[#ebcfc8] bg-white/70 px-3 py-1 text-xs text-[#6f5f5c] hover:text-[#b4574d]">
          {t("signOut")}
        </button>
      </header>

      <section className="relative overflow-hidden rounded-3xl border border-[#f1e3df] bg-white/70 px-6 py-12 text-center shadow-[0_12px_30px_-18px_rgba(46,49,80,0.25)] sm:px-12 sm:py-16">
        <span aria-hidden="true" className="pointer-events-none absolute -start-16 -top-16 h-56 w-56 rounded-full bg-[#c7cbe6]/30 blur-3xl" />
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-20 -end-10 h-56 w-56 rounded-full bg-[#ebc3bb]/40 blur-3xl" />
        <div className="relative space-y-5">
          <p className="text-xs uppercase tracking-[0.35em] text-[#8a6f6a]">{t("appEyebrow")}</p>
          <h1 className="font-serif text-5xl tracking-tight text-[#2e3150] sm:text-7xl">{t("appTitle")}</h1>
          <div className="mx-auto h-px w-24 bg-gradient-to-r from-transparent via-[#9ba0c8] to-transparent" />
          <p className="font-serif text-3xl text-[#2e3150] sm:text-4xl">{t("greeting", { name })}</p>
          <p className="text-base text-[#6f5f5c] sm:text-lg">{t("welcomeSmart")}</p>
          <p className="pt-2">
            <span className="inline-block rounded-full border border-[#ebcfc8] bg-[#fbeeeb] px-4 py-1.5 text-[11px] uppercase tracking-[0.25em] text-[#8a6f6a]">
              {t("appTagline")}
            </span>
          </p>
        </div>
      </section>

      <QuoteCard />

      {error && <div className="rounded-xl border border-[#e8b4a9] bg-[#fdf1ee] px-4 py-3 text-center text-sm text-[#b4574d]">{error}</div>}

      {view === "investing" ? (
        <InvestingPanel currency={currency} money={money} />
      ) : view === "learn" ? (
        <LearnPanel currency={currency} />
      ) : view === "media" ? (
        <MediaPanel />
      ) : (
        <>
          {/* Currency picker */}
          <div className="flex justify-center">
            <label className="flex items-center gap-3 rounded-full border border-[#ebcfc8] bg-white/70 px-4 py-2 text-sm shadow-sm">
              <span className="text-[#6f5f5c]">{t("currency")}</span>
              <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="bg-transparent font-medium text-[#2e3150] outline-none">
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} · {c.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <Calendar
            month={month}
            selectedDay={selectedDay}
            dayTotals={dayTotals}
            monthTotals={{ income: totals.income, expense: totals.expense }}
            factor={factor}
            money={money}
            onPrev={() => shiftMonth(-1)}
            onNext={() => shiftMonth(1)}
            onToday={goToday}
            onPickDay={pickDay}
          />

          {loading ? (
            <p className="text-center text-sm text-[#8a6f6a]">{t("loadingData")}</p>
          ) : (
            <>
              <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Stat label={t("income")} value={money(totals.income)} accent="#9ba0c8" />
                <Stat label={t("expenses")} value={money(totals.expense)} accent="#e8b4a9" />
                <Stat
                  label={savingsRate === null ? t("balance") : `${t("balance")} · ${savingsRate}% ${t("savedPct")}`}
                  value={money(totals.balance)}
                  accent={totals.balance >= 0 ? "#a9b8a6" : "#d98f83"}
                />
              </section>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <Card title={t("spendingByCategory")} className="lg:col-span-2">
                  <SpendingChart byCategory={totals.byCategory} total={totals.expense} money={money} catLabel={catLabel} />
                </Card>
                <TransactionForm
                  currency={currency}
                  date={formDate}
                  onDate={setFormDate}
                  categories={{ income: incomeCategories, expense: expenseCategories }}
                  catLabel={catLabel}
                  onAdd={addTransaction}
                  onCreateCategory={createCategory}
                />
              </div>

              <ReceiptScanner
                currency={currency}
                categories={expenseCategories}
                catLabel={catLabel}
                onSave={addTransaction}
              />

              <BudgetPanel
                currency={currency}
                categories={expenseCategories}
                budgets={budgets}
                spent={totals.byCategory}
                money={money}
                catLabel={catLabel}
                onSet={setBudget}
              />

              <Card title={`${t("transactionsTitle")} · ${currency} · ${selectedDay ?? month}`}>
                {selectedDay && (
                  <div className="mb-4 flex items-center justify-between text-sm">
                    <span className="text-[#6f5f5c]">{t("showingDay", { day: selectedDay })}</span>
                    <button onClick={() => setSelectedDay(null)} className="text-[#8a6f6a] underline underline-offset-4 hover:text-[#2e3150]">
                      {t("showWholeMonth")}
                    </button>
                  </div>
                )}
                {visibleTx.length === 0 ? (
                  <p className="py-6 text-center text-sm text-[#8a6f6a]">
                    {t(selectedDay ? "noTxDay" : "noTxMonth", { currency })}
                  </p>
                ) : (
                  <div className="overflow-hidden rounded-xl border border-[#f1e3df]">
                    <table className="w-full text-sm">
                      <thead className="bg-[#ebc3bb] text-start text-xs uppercase tracking-wider text-[#4d3f3c]">
                        <tr>
                          <th className="px-4 py-2.5 text-start font-medium">{t("colDate")}</th>
                          <th className="px-4 py-2.5 text-start font-medium">{t("colNote")}</th>
                          <th className="px-4 py-2.5 text-start font-medium">{t("colCategory")}</th>
                          <th className="px-4 py-2.5 text-end font-medium">{t("colAmount")}</th>
                          <th className="px-4 py-2.5" />
                        </tr>
                      </thead>
                      <tbody>
                        {visibleTx.map((tx, i) => (
                          <tr key={tx.id} className={i % 2 ? "bg-[#fdf7f6]" : "bg-white"}>
                            <td className="whitespace-nowrap px-4 py-2.5 text-[#6f5f5c]">{tx.date}</td>
                            <td className="px-4 py-2.5 text-[#2e3150]">
                              <span className="flex items-center gap-2">
                                <ReceiptThumb url={tx.receiptUrl} label={t("receiptView")} />
                                <span>
                                  {tx.note || "—"}
                                  {tx.receiptBarcode && <span className="block text-xs text-[#8a6f6a]">#{tx.receiptBarcode}</span>}
                                </span>
                              </span>
                            </td>
                            <td className="px-4 py-2.5">
                              <span className="rounded-full bg-[#c7cbe6]/50 px-2.5 py-0.5 text-xs text-[#2e3150]">{catLabel(tx.category)}</span>
                            </td>
                            <td className={`whitespace-nowrap px-4 py-2.5 text-end font-semibold ${tx.type === "income" ? "text-[#5c7f6b]" : "text-[#b4574d]"}`}>
                              {tx.type === "income" ? "+" : "−"}
                              {money(tx.amount)}
                            </td>
                            <td className="px-4 py-2.5 text-end">
                              <button
                                onClick={() => deleteTransaction(tx.id)}
                                className="rounded-full px-2.5 py-1 text-xs text-[#8a6f6a] transition hover:bg-[#fbe4df] hover:text-[#b4574d]"
                                aria-label={t("deleteAria")}
                              >
                                {t("delete")}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>

              <div className="flex justify-center">
                <button onClick={clearAll} className="text-xs text-[#8a6f6a] underline underline-offset-4 hover:text-[#b4574d]">
                  {t("resetAll")}
                </button>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

/* ---------- Building blocks ---------- */

function Card({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`overflow-hidden rounded-2xl border border-[#f1e3df] bg-white/90 shadow-[0_1px_2px_rgba(46,49,80,0.05),0_8px_24px_-12px_rgba(46,49,80,0.12)] ${className}`}>
      <h2 className="bg-[#9ba0c8] px-5 py-3 text-center text-xs font-medium uppercase tracking-[0.25em] text-white">{title}</h2>
      <div className="p-5">{children}</div>
    </section>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#f1e3df] bg-white/90 p-5 shadow-sm">
      <span className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: accent }} />
      <p className="text-xs uppercase tracking-[0.2em] text-[#8a6f6a]">{label}</p>
      <p className="mt-2 font-serif text-3xl text-[#2e3150]">{value}</p>
    </div>
  );
}

function SpendingChart({
  byCategory,
  total,
  money,
  catLabel,
}: {
  byCategory: Record<string, number>;
  total: number;
  money: (minor: number) => string;
  catLabel: (c: string) => string;
}) {
  const { t } = useI18n();
  const entries = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
  if (entries.length === 0 || total === 0) {
    return <p className="py-10 text-center text-sm text-[#8a6f6a]">{t("addSpendingHint")}</p>;
  }

  const radius = 70;
  const circumference = 2 * Math.PI * radius;
  const slices = entries.reduce<{ cat: string; amount: number; len: number; start: number }[]>((acc, [cat, amount]) => {
    const prev = acc[acc.length - 1];
    const start = prev ? prev.start + prev.len : 0;
    acc.push({ cat, amount, len: (amount / total) * circumference, start });
    return acc;
  }, []);

  return (
    <div className="grid grid-cols-1 items-center gap-8 sm:grid-cols-2">
      <div className="relative mx-auto h-56 w-56">
        <svg viewBox="0 0 180 180" className="-rotate-90">
          <circle cx="90" cy="90" r={radius} fill="none" stroke="#f7ece9" strokeWidth="26" />
          {slices.map((s, i) => (
            <circle
              key={s.cat}
              cx="90"
              cy="90"
              r={radius}
              fill="none"
              stroke={CHART_COLORS[i % CHART_COLORS.length]}
              strokeWidth="26"
              strokeDasharray={`${s.len} ${circumference - s.len}`}
              strokeDashoffset={-s.start}
            />
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <p className="text-xs uppercase tracking-widest text-[#8a6f6a]">{t("spent")}</p>
          <p className="font-serif text-2xl text-[#2e3150]">{money(total)}</p>
        </div>
      </div>
      <ul className="max-h-64 space-y-2.5 overflow-y-auto pe-1">
        {entries.map(([cat, amount], i) => (
          <li key={cat} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-2 text-[#2e3150]">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
              {catLabel(cat)}
            </span>
            <span className="text-[#6f5f5c]">
              {money(amount)} <span className="text-[#b0a09c]">· {Math.round((amount / total) * 100)}%</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ReceiptThumb({ url, label }: { url: string | null | undefined; label: string }) {
  const [broken, setBroken] = useState(false);
  if (!url || broken) {
    return (
      <span
        aria-label={label}
        title={label}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-dashed border-[#d9cbc8] bg-[#fdf7f6] text-sm text-[#b9a8a4]"
      >
        🧾
      </span>
    );
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" aria-label={label} className="shrink-0">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="" onError={() => setBroken(true)} className="h-9 w-9 rounded-md border border-[#f1e3df] object-cover" />
    </a>
  );
}

function TransactionForm({
  currency,
  date,
  onDate,
  categories,
  catLabel,
  onAdd,
  onCreateCategory,
}: {
  currency: string;
  date: string;
  onDate: (d: string) => void;
  categories: { income: string[]; expense: string[] };
  catLabel: (c: string) => string;
  onAdd: (tx: Omit<Transaction, "id">) => Promise<void>;
  onCreateCategory: (kind: TxType, name: string) => Promise<void>;
}) {
  const { t } = useI18n();
  const [type, setType] = useState<TxType>("expense");
  const list = type === "expense" ? categories.expense : categories.income;
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [newCategory, setNewCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function changeType(next: TxType) {
    setType(next);
    setCategory(next === "expense" ? EXPENSE_CATEGORIES[0] : INCOME_CATEGORIES[0]);
    setNewCategory("");
  }

  async function addNewCategory() {
    const name = newCategory.trim();
    if (!name) return setError(t("typeCategoryName"));
    const existing = list.find((c) => c.toLowerCase() === name.toLowerCase());
    setError(null);
    if (existing) {
      setCategory(existing);
      setNewCategory("");
      return;
    }
    setBusy(true);
    try {
      await onCreateCategory(type, name);
      setCategory(name);
      setNewCategory("");
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  function pickReceipt(f: File | null) {
    if (receiptPreview) URL.revokeObjectURL(receiptPreview);
    setReceiptFile(f);
    setReceiptPreview(f ? URL.createObjectURL(f) : null);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const minor = toMinor(amount, currency);
    if (minor <= 0) return setError(t("enterAmount"));
    if (!date) return setError(t("pickDate"));
    if (category === OTHER && newCategory.trim()) return setError(t("clickAddFirst"));
    if (receiptFile && !receiptFile.type.startsWith("image/")) return setError(t("receiptOnlyImages"));
    if (receiptFile && receiptFile.size > RECEIPT_MAX_BYTES) return setError(t("receiptTooLarge"));
    setError(null);
    setBusy(true);
    try {
      const receiptUrl = receiptFile ? await uploadReceipt(receiptFile) : null;
      await onAdd({ type, amount: minor, currency, category, note: note.trim(), date, receiptUrl });
      setAmount("");
      setNote("");
      pickReceipt(null);
      setFileKey((k) => k + 1);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  const input =
    "w-full rounded-lg border border-[#ebcfc8] bg-white px-3 py-2 text-sm text-[#2e3150] outline-none transition focus:border-[#9ba0c8] focus:ring-2 focus:ring-[#c7cbe6]";

  return (
    <Card title={t("addTransaction")}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-1.5 rounded-full bg-[#fbeeeb] p-1">
          {(["expense", "income"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => changeType(k)}
              className={`rounded-full px-3 py-1.5 text-sm transition ${type === k ? "bg-[#2e3150] text-white shadow" : "text-[#6f5f5c]"}`}
            >
              {k === "expense" ? t("expense") : t("incomeType")}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a]">
            {t("amount")} ({currency})
            <input
              type="number"
              inputMode="decimal"
              step={fractionStep(currency)}
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={`${input} normal-case tracking-normal`}
              placeholder="0"
            />
          </label>
          <label className="space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a]">
            {t("date")}
            <input type="date" value={date} onChange={(e) => onDate(e.target.value)} className={`${input} normal-case tracking-normal`} />
          </label>
        </div>
        <label className="block space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a]">
          {t("category")}
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={`${input} normal-case tracking-normal`}>
            {list.map((c) => (
              <option key={c} value={c}>
                {catLabel(c)}
              </option>
            ))}
          </select>
        </label>

        {category === OTHER && (
          <div className="space-y-2 rounded-xl border border-dashed border-[#9ba0c8] bg-[#f5f6fc] p-3">
            <p className="text-xs text-[#6f5f5c]">{t("addOwnCategory")}</p>
            <div className="flex gap-2">
              <input
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                maxLength={40}
                placeholder={t("newCategoryPlaceholder")}
                className={`${input} normal-case tracking-normal`}
                aria-label={t("newCategoryName")}
              />
              <button
                type="button"
                onClick={addNewCategory}
                disabled={busy}
                className="shrink-0 rounded-lg bg-[#9ba0c8] px-3 text-sm font-medium text-white hover:bg-[#7e85b5] disabled:opacity-60"
              >
                {t("add")}
              </button>
            </div>
          </div>
        )}

        <label className="block space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a]">
          {t("note")}
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} className={`${input} normal-case tracking-normal`} />
        </label>
        <label className="block space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a]">
          {t("receiptAttach")}
          <input
            type="file"
            accept="image/*"
            key={fileKey}
            onChange={(e) => pickReceipt(e.target.files?.[0] ?? null)}
            className="block w-full text-xs normal-case tracking-normal text-[#6f5f5c] file:mr-3 file:rounded-full file:border-0 file:bg-[#f7ece9] file:px-3 file:py-1.5 file:text-[#4d3f3c]"
          />
        </label>
        {receiptPreview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={receiptPreview} alt="" className="h-28 w-auto rounded-md border border-[#f1e3df] object-contain" />
        )}
        {error && <p className="text-sm text-[#b4574d]">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-full bg-[#2e3150] px-4 py-2.5 text-sm font-medium tracking-wide text-white transition hover:bg-[#434870] disabled:opacity-60"
        >
          {busy ? t("saving") : t("addTransaction")}
        </button>
      </form>
    </Card>
  );
}

function BudgetPanel({
  currency,
  categories,
  budgets,
  spent,
  money,
  catLabel,
  onSet,
}: {
  currency: string;
  categories: string[];
  budgets: Record<string, number>;
  spent: Record<string, number>;
  money: (minor: number) => string;
  catLabel: (c: string) => string;
  onSet: (category: string, limitMinor: number) => Promise<void>;
}) {
  const { t } = useI18n();
  return (
    <Card title={`${t("monthlyBudgets")} · ${currency}`}>
      <p className="mb-4 text-center text-xs text-[#8a6f6a]">{t("budgetHint")}</p>
      <div className="max-h-[28rem] overflow-auto rounded-xl border border-[#f1e3df]">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-[#ebc3bb] text-start text-xs uppercase tracking-wider text-[#4d3f3c]">
            <tr>
              <th className="px-4 py-2.5 text-start font-medium">{t("colCategory")}</th>
              <th className="px-4 py-2.5 text-start font-medium">{t("colBudget")}</th>
              <th className="px-4 py-2.5 text-end font-medium">{t("colSpent")}</th>
              <th className="w-1/3 px-4 py-2.5 text-start font-medium">{t("colProgress")}</th>
            </tr>
          </thead>
          <tbody>
            {categories.map((c, i) => {
              const limit = budgets[c] ?? 0;
              const used = spent[c] ?? 0;
              const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
              const over = limit > 0 && used > limit;
              return (
                <tr key={c} className={i % 2 ? "bg-[#fdf7f6]" : "bg-white"}>
                  <td className="px-4 py-2.5 font-medium text-[#2e3150]">{catLabel(c)}</td>
                  <td className="px-4 py-2.5">
                    <BudgetInput key={`${currency}-${limit}`} currency={currency} limit={limit} onSave={(minor) => onSet(c, minor)} />
                  </td>
                  <td className={`whitespace-nowrap px-4 py-2.5 text-end ${over ? "font-semibold text-[#b4574d]" : "text-[#6f5f5c]"}`}>{money(used)}</td>
                  <td className="px-4 py-2.5">
                    {limit > 0 ? (
                      <div className="flex items-center gap-3">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#f7ece9]">
                          <div className={`h-full rounded-full ${over ? "bg-[#d98f83]" : "bg-[#9ba0c8]"}`} style={{ width: `${pct}%` }} />
                        </div>
                        <span className="w-10 text-end text-xs text-[#6f5f5c]">{pct}%</span>
                      </div>
                    ) : (
                      <span className="text-xs text-[#b0a09c]">{t("noLimit")}</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function BudgetInput({ currency, limit, onSave }: { currency: string; limit: number; onSave: (minor: number) => Promise<void> }) {
  const { t } = useI18n();
  // Parent passes a key that changes with the saved limit or currency, so the draft resets.
  const [value, setValue] = useState(limit > 0 ? minorToInput(limit, currency) : "");
  return (
    <input
      type="number"
      step={fractionStep(currency)}
      min="0"
      value={value}
      placeholder={t("noLimitPlaceholder")}
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => onSave(toMinor(value, currency))}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
      }}
      className="w-28 rounded-md border border-[#ebcfc8] bg-white px-2 py-1 text-xs text-[#2e3150] outline-none focus:border-[#9ba0c8]"
      aria-label={t("budgetLimitAria")}
    />
  );
}
