"use client";

import { useEffect, useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  OTHER,
  Transaction,
  TxType,
  currentMonth,
  monthKey,
  todayISO,
} from "@/lib/budget";
import { CURRENCIES, DEFAULT_CURRENCY, fractionStep, formatMoney, minorToInput, toMinor } from "@/lib/currency";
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

// Palette inspired by a soft blush / dusty periwinkle budget template.
const CHART_COLORS = ["#9ba0c8", "#e8b4a9", "#c7cbe6", "#d98f83", "#7e85b5", "#f1d3cb", "#a9b8a6", "#d8cde8"];

const subscribeNoop = () => () => {};

function messageOf(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return "Something went wrong.";
}

const pad = (n: number) => String(n).padStart(2, "0");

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
  if (!mounted) {
    return <div className="p-16 text-center font-serif text-lg text-[#8a6f6a]">Loading your budget…</div>;
  }
  if (!supabaseConfigured) return <SetupNotice />;
  return <AuthGate />;
}

function SetupNotice() {
  return (
    <div className="mx-auto max-w-xl p-10 text-center">
      <h1 className="font-serif text-3xl text-[#2e3150]">Connect Supabase</h1>
      <p className="mt-4 text-sm text-[#6f5f5c]">
        Copy <code>.env.example</code> to <code>.env.local</code> and add your project URL and anon key, then restart the dev server.
      </p>
    </div>
  );
}

function AuthGate() {
  // undefined = still checking, null = signed out, Session = signed in.
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    const sb = getSupabase();
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) {
    return <div className="p-16 text-center font-serif text-lg text-[#8a6f6a]">Loading your budget…</div>;
  }
  if (session === null) return <AuthForm />;
  return <Dashboard email={session.user.email ?? ""} />;
}

/* ---------- Sign in / sign up ---------- */

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.7-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z" />
      <path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.9-3c-1.1.7-2.5 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9H1.4v3.1C3.4 21.4 7.4 24 12 24z" />
      <path fill="#FBBC05" d="M5.4 14.4c-.2-.7-.4-1.5-.4-2.4s.1-1.6.4-2.4V6.5H1.4C.5 8.2 0 10 0 12s.5 3.8 1.4 5.5l4-3.1z" />
      <path fill="#EA4335" d="M12 4.8c1.7 0 3.3.6 4.5 1.8l3.4-3.4C17.9 1.2 15.2 0 12 0 7.4 0 3.4 2.6 1.4 6.5l4 3.1C6.3 6.9 8.9 4.8 12 4.8z" />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
      <path d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.2-.9-1.6 0-3.1 1-4 2.4-1.7 3-.4 7.3 1.2 9.7.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8s1.9.8 3.2.8c1.3 0 2.1-1.2 2.9-2.4.9-1.3 1.3-2.6 1.3-2.7-.1 0-2.6-1-2.6-3.9zM14 5.3c.7-.8 1.1-1.9 1-3-1 .0-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1.1.1 2.1-.6 2.8-1.4z" />
    </svg>
  );
}

function AuthForm() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const checks = passwordChecks(password);
  const signupBlocked = mode === "signup" && !passwordIsValid(password);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (signupBlocked) {
      setError("Your password does not meet all the requirements yet.");
      return;
    }
    setError(null);
    setInfo(null);
    setBusy(true);
    const sb = getSupabase();
    try {
      if (mode === "signin") {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { data, error } = await sb.auth.signUp({ email, password });
        if (error) throw error;
        if (!data.session) setInfo("Check your email to confirm your account, then sign in.");
      }
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  async function oauth(provider: "google" | "apple") {
    setError(null);
    setInfo(null);
    const { error } = await getSupabase().auth.signInWithOAuth({
      provider,
      options: { redirectTo: window.location.origin },
    });
    if (error) setError(messageOf(error));
  }

  const input =
    "w-full rounded-lg border border-[#ebcfc8] bg-white px-3 py-2.5 text-sm text-[#2e3150] outline-none focus:border-[#9ba0c8] focus:ring-2 focus:ring-[#c7cbe6]";

  return (
    <div className="mx-auto flex min-h-screen max-w-md items-center px-4 py-10">
      <div className="w-full space-y-6 rounded-2xl border border-[#f1e3df] bg-white/90 p-8 shadow-[0_8px_24px_-12px_rgba(46,49,80,0.15)]">
        <div className="text-center">
          <p className="text-xs uppercase tracking-[0.35em] text-[#8a6f6a]">Personal finance</p>
          <h1 className="mt-2 font-serif text-4xl text-[#2e3150]">Budget Tracker</h1>
        </div>
        <div className="grid grid-cols-2 gap-1.5 rounded-full bg-[#fbeeeb] p-1">
          {(["signin", "signup"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`rounded-full px-3 py-1.5 text-sm transition ${
                mode === m ? "bg-[#2e3150] text-white shadow" : "text-[#6f5f5c]"
              }`}
            >
              {m === "signin" ? "Sign in" : "Create account"}
            </button>
          ))}
        </div>

        <div className="grid gap-2">
          <button
            type="button"
            onClick={() => oauth("google")}
            className="flex w-full items-center justify-center gap-3 rounded-full border border-[#ebcfc8] bg-white px-4 py-2.5 text-sm text-[#2e3150] transition hover:bg-[#fdf7f6]"
          >
            <GoogleIcon /> Continue with Google
          </button>
          <button
            type="button"
            onClick={() => oauth("apple")}
            className="flex w-full items-center justify-center gap-3 rounded-full bg-black px-4 py-2.5 text-sm text-white transition hover:bg-[#222]"
          >
            <AppleIcon /> Continue with Apple
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs uppercase tracking-widest text-[#b0a09c]">
          <span className="h-px flex-1 bg-[#f1e3df]" /> or with email <span className="h-px flex-1 bg-[#f1e3df]" />
        </div>

        <form onSubmit={submit} className="space-y-4">
          <label className="block space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a]">
            Email
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={`${input} normal-case tracking-normal`} />
          </label>
          <label className="block space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a]">
            Password
            <input
              type="password"
              required
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`${input} normal-case tracking-normal`}
            />
          </label>

          {mode === "signup" && (
            <ul className="space-y-1 rounded-lg bg-[#fdf7f6] p-3 text-xs" aria-label="Password requirements">
              {PASSWORD_RULES.map((rule) => {
                const ok = checks[rule.key];
                return (
                  <li key={rule.key} className={ok ? "text-[#5c7f6b]" : "text-[#8a6f6a]"}>
                    {ok ? "✓" : "•"} {rule.label}
                  </li>
                );
              })}
            </ul>
          )}

          {error && <p className="text-sm text-[#b4574d]">{error}</p>}
          {info && <p className="text-sm text-[#5c7f6b]">{info}</p>}
          <button
            type="submit"
            disabled={busy || signupBlocked}
            className="w-full rounded-full bg-[#2e3150] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#434870] disabled:opacity-50"
          >
            {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
          </button>
        </form>
      </div>
    </div>
  );
}

/* ---------- Dashboard ---------- */

function Dashboard({ email }: { email: string }) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<Record<string, number>>({});
  const [customIncome, setCustomIncome] = useState<string[]>([]);
  const [customExpense, setCustomExpense] = useState<string[]>([]);
  const [currency, setCurrency] = useState<string>(DEFAULT_CURRENCY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [month, setMonth] = useState<string>(currentMonth); // YYYY-MM shown in the calendar
  const [selectedDay, setSelectedDay] = useState<string | null>(null); // YYYY-MM-DD, optional filter
  const [formDate, setFormDate] = useState<string>(todayISO);

  // Transactions and custom categories load once; budgets reload when the currency changes.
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

  // Run a database write; surface errors instead of silently failing.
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

  // Each currency is its own ledger: only this currency's transactions are shown and totalled.
  const ledger = useMemo(() => transactions.filter((t) => t.currency === currency), [transactions, currency]);

  const monthTx = useMemo(() => ledger.filter((t) => monthKey(t.date) === month), [ledger, month]);

  const shownTx = useMemo(
    () => (selectedDay ? monthTx.filter((t) => t.date === selectedDay) : monthTx),
    [monthTx, selectedDay],
  );

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    const byCategory: Record<string, number> = {};
    for (const t of monthTx) {
      if (t.type === "income") income += t.amount;
      else {
        expense += t.amount;
        byCategory[t.category] = (byCategory[t.category] ?? 0) + t.amount;
      }
    }
    return { income, expense, balance: income - expense, byCategory };
  }, [monthTx]);

  // Per-day income and expense for the calendar dots.
  const dayTotals = useMemo(() => {
    const out: Record<string, { income: number; expense: number }> = {};
    for (const t of monthTx) {
      const d = (out[t.date] ??= { income: 0, expense: 0 });
      if (t.type === "income") d.income += t.amount;
      else d.expense += t.amount;
    }
    return out;
  }, [monthTx]);

  const visibleTx = useMemo(
    () => [...shownTx].sort((a, b) => (a.date < b.date ? 1 : -1)),
    [shownTx],
  );

  function addTransaction(t: Omit<Transaction, "id">) {
    return attempt(async () => {
      const saved = await insertTransaction(t);
      setTransactions((prev) => [saved, ...prev]);
    });
  }

  function deleteTransaction(id: string) {
    return attempt(async () => {
      await removeTransaction(id);
      setTransactions((prev) => prev.filter((t) => t.id !== id));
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
    if (!window.confirm("Delete all transactions, budgets and custom categories? This cannot be undone.")) return;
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

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-4 pb-16 pt-10 sm:px-8">
      {/* Hero */}
      <header className="relative space-y-3 text-center">
        <div className="absolute right-0 top-0 flex items-center gap-3 text-xs text-[#6f5f5c]">
          <span className="hidden sm:inline">{email}</span>
          <button onClick={signOut} className="rounded-full border border-[#ebcfc8] bg-white/70 px-3 py-1 hover:text-[#b4574d]">
            Sign out
          </button>
        </div>
        <p className="text-xs uppercase tracking-[0.35em] text-[#8a6f6a]">Personal finance</p>
        <h1 className="font-serif text-4xl tracking-tight text-[#2e3150] sm:text-6xl">Budget Tracker</h1>
        <p className="text-sm uppercase tracking-[0.2em] text-[#6f5f5c]">Track every dollar · saved to your account</p>
      </header>

      {error && (
        <div className="rounded-xl border border-[#e8b4a9] bg-[#fdf1ee] px-4 py-3 text-center text-sm text-[#b4574d]">
          {error}
        </div>
      )}

      {/* Currency picker */}
      <div className="flex justify-center">
        <label className="flex items-center gap-3 rounded-full border border-[#ebcfc8] bg-white/70 px-4 py-2 text-sm shadow-sm">
          <span className="text-[#6f5f5c]">Currency</span>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="bg-transparent font-medium text-[#2e3150] outline-none"
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} · {c.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Calendar */}
      <Calendar
        month={month}
        selectedDay={selectedDay}
        dayTotals={dayTotals}
        onPrev={() => shiftMonth(-1)}
        onNext={() => shiftMonth(1)}
        onToday={goToday}
        onPickDay={pickDay}
        money={money}
      />

      {loading ? (
        <p className="text-center text-sm text-[#8a6f6a]">Loading your data…</p>
      ) : (
        <>
          {/* Summary tiles */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Stat label="Income" value={money(totals.income)} accent="#9ba0c8" />
            <Stat label="Expenses" value={money(totals.expense)} accent="#e8b4a9" />
            <Stat
              label={savingsRate === null ? "Balance" : `Balance · ${savingsRate}% saved`}
              value={money(totals.balance)}
              accent={totals.balance >= 0 ? "#a9b8a6" : "#d98f83"}
            />
          </section>

          {/* Chart + add form */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card title="Spending by category" className="lg:col-span-2">
              <SpendingChart byCategory={totals.byCategory} total={totals.expense} money={money} />
            </Card>
            <TransactionForm
              currency={currency}
              date={formDate}
              onDate={setFormDate}
              categories={{ income: incomeCategories, expense: expenseCategories }}
              onAdd={addTransaction}
              onCreateCategory={createCategory}
            />
          </div>

          {/* Budgets */}
          <BudgetPanel
            currency={currency}
            categories={expenseCategories}
            budgets={budgets}
            spent={totals.byCategory}
            money={money}
            onSet={setBudget}
          />

          {/* Transactions */}
          <Card title={`Transactions · ${currency} · ${selectedDay ?? month}`}>
            {selectedDay && (
              <div className="mb-4 flex items-center justify-between text-sm">
                <span className="text-[#6f5f5c]">Showing {selectedDay} only</span>
                <button onClick={() => setSelectedDay(null)} className="text-[#8a6f6a] underline underline-offset-4 hover:text-[#2e3150]">
                  Show whole month
                </button>
              </div>
            )}
            {visibleTx.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#8a6f6a]">
                No {currency} transactions {selectedDay ? "on this day" : "this month"} yet.
              </p>
            ) : (
              <div className="overflow-hidden rounded-xl border border-[#f1e3df]">
                <table className="w-full text-sm">
                  <thead className="bg-[#ebc3bb] text-left text-xs uppercase tracking-wider text-[#4d3f3c]">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Date</th>
                      <th className="px-4 py-2.5 font-medium">Note</th>
                      <th className="px-4 py-2.5 font-medium">Category</th>
                      <th className="px-4 py-2.5 text-right font-medium">Amount</th>
                      <th className="px-4 py-2.5" />
                    </tr>
                  </thead>
                  <tbody>
                    {visibleTx.map((t, i) => (
                      <tr key={t.id} className={i % 2 ? "bg-[#fdf7f6]" : "bg-white"}>
                        <td className="whitespace-nowrap px-4 py-2.5 text-[#6f5f5c]">{t.date}</td>
                        <td className="px-4 py-2.5 text-[#2e3150]">{t.note || "—"}</td>
                        <td className="px-4 py-2.5">
                          <span className="rounded-full bg-[#c7cbe6]/50 px-2.5 py-0.5 text-xs text-[#2e3150]">
                            {t.category}
                          </span>
                        </td>
                        <td
                          className={`whitespace-nowrap px-4 py-2.5 text-right font-semibold ${
                            t.type === "income" ? "text-[#5c7f6b]" : "text-[#b4574d]"
                          }`}
                        >
                          {t.type === "income" ? "+" : "−"}
                          {money(t.amount)}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            onClick={() => deleteTransaction(t.id)}
                            className="rounded-full px-2.5 py-1 text-xs text-[#8a6f6a] transition hover:bg-[#fbe4df] hover:text-[#b4574d]"
                            aria-label="Delete transaction"
                          >
                            Delete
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
              Reset all data
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/* ---------- Calendar ---------- */

function Calendar({
  month,
  selectedDay,
  dayTotals,
  onPrev,
  onNext,
  onToday,
  onPickDay,
  money,
}: {
  month: string;
  selectedDay: string | null;
  dayTotals: Record<string, { income: number; expense: number }>;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  onPickDay: (day: string) => void;
  money: (minor: number) => string;
}) {
  const [y, m] = month.split("-").map(Number);
  const firstWeekday = new Date(y, m - 1, 1).getDay(); // 0 = Sunday
  const daysInMonth = new Date(y, m, 0).getDate();
  const today = todayISO();

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const label = new Date(y, m - 1, 1).toLocaleString("en", { month: "long", year: "numeric" });
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  return (
    <section className="mx-auto w-full max-w-3xl overflow-hidden rounded-2xl border border-[#f1e3df] bg-white/90 shadow-[0_8px_24px_-12px_rgba(46,49,80,0.15)]">
      <div className="flex items-center justify-between gap-3 bg-[#9ba0c8] px-4 py-3 text-white">
        <button onClick={onPrev} className="rounded-full px-3 py-1 hover:bg-white/20" aria-label="Previous month">
          ‹
        </button>
        <div className="text-center">
          <p className="font-serif text-xl">{label}</p>
          <p className="text-[11px] uppercase tracking-[0.25em] text-white/80">Pick a day to see its transactions</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={onToday} className="rounded-full bg-white/20 px-3 py-1 text-xs hover:bg-white/30">
            Today
          </button>
          <button onClick={onNext} className="rounded-full px-3 py-1 hover:bg-white/20" aria-label="Next month">
            ›
          </button>
        </div>
      </div>

      <div className="p-3 sm:p-4">
        <div className="grid grid-cols-7 pb-2 text-center text-[11px] uppercase tracking-wider text-[#8a6f6a]">
          {weekdays.map((w) => (
            <div key={w}>{w}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {cells.map((d, i) => {
            if (d === null) return <div key={`b${i}`} />;
            const day = `${y}-${pad(m)}-${pad(d)}`;
            const totals = dayTotals[day];
            const isSelected = selectedDay === day;
            const isToday = day === today;
            return (
              <button
                key={day}
                onClick={() => onPickDay(day)}
                title={totals ? `In ${money(totals.income)} · Out ${money(totals.expense)}` : "No transactions"}
                aria-pressed={isSelected}
                className={`flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border text-sm transition ${
                  isSelected
                    ? "border-[#2e3150] bg-[#2e3150] text-white"
                    : isToday
                      ? "border-[#9ba0c8] bg-[#eef0fa] text-[#2e3150]"
                      : "border-transparent bg-white hover:border-[#ebcfc8] hover:bg-[#fdf7f6] text-[#2e3150]"
                }`}
              >
                <span className="font-medium">{d}</span>
                <span className="flex h-1.5 gap-1">
                  {totals && totals.income > 0 && <span className="h-1.5 w-1.5 rounded-full bg-[#7fa493]" />}
                  {totals && totals.expense > 0 && <span className="h-1.5 w-1.5 rounded-full bg-[#d98f83]" />}
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex justify-center gap-4 text-[11px] text-[#6f5f5c]">
          <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-[#7fa493]" /> Income</span>
          <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-[#d98f83]" /> Expense</span>
        </div>
      </div>
    </section>
  );
}

/* ---------- Building blocks ---------- */

function Card({
  title,
  children,
  className = "",
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`overflow-hidden rounded-2xl border border-[#f1e3df] bg-white/90 shadow-[0_1px_2px_rgba(46,49,80,0.05),0_8px_24px_-12px_rgba(46,49,80,0.12)] ${className}`}>
      <h2 className="bg-[#9ba0c8] px-5 py-3 text-center text-xs font-medium uppercase tracking-[0.25em] text-white">
        {title}
      </h2>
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
}: {
  byCategory: Record<string, number>;
  total: number;
  money: (minor: number) => string;
}) {
  const entries = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
  if (entries.length === 0 || total === 0) {
    return <p className="py-10 text-center text-sm text-[#8a6f6a]">Add an expense to see your spending breakdown.</p>;
  }

  const radius = 70;
  const circumference = 2 * Math.PI * radius;
  // Each slice starts where the previous one ends.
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
          <p className="text-xs uppercase tracking-widest text-[#8a6f6a]">Spent</p>
          <p className="font-serif text-2xl text-[#2e3150]">{money(total)}</p>
        </div>
      </div>
      <ul className="max-h-64 space-y-2.5 overflow-y-auto pr-1">
        {entries.map(([cat, amount], i) => (
          <li key={cat} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-2 text-[#2e3150]">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
              {cat}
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

function TransactionForm({
  currency,
  date,
  onDate,
  categories,
  onAdd,
  onCreateCategory,
}: {
  currency: string;
  date: string;
  onDate: (d: string) => void;
  categories: { income: string[]; expense: string[] };
  onAdd: (t: Omit<Transaction, "id">) => Promise<void>;
  onCreateCategory: (kind: TxType, name: string) => Promise<void>;
}) {
  const [type, setType] = useState<TxType>("expense");
  const list = type === "expense" ? categories.expense : categories.income;
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [newCategory, setNewCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function changeType(next: TxType) {
    setType(next);
    setCategory(next === "expense" ? EXPENSE_CATEGORIES[0] : INCOME_CATEGORIES[0]);
    setNewCategory("");
  }

  // The "Other" box: add a new category, or pick an existing one with the same name.
  async function addNewCategory() {
    const name = newCategory.trim();
    if (!name) {
      setError("Type a name for the new category.");
      return;
    }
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

  async function submit(e: FormEvent) {
    e.preventDefault();
    const minor = toMinor(amount, currency);
    if (minor <= 0) {
      setError("Enter an amount greater than 0.");
      return;
    }
    if (!date) {
      setError("Pick a date.");
      return;
    }
    if (category === OTHER && newCategory.trim()) {
      setError("Click Add next to the new category name first.");
      return;
    }
    setError(null);
    setBusy(true);
    await onAdd({ type, amount: minor, currency, category, note: note.trim(), date });
    setBusy(false);
    setAmount("");
    setNote("");
  }

  const input =
    "w-full rounded-lg border border-[#ebcfc8] bg-white px-3 py-2 text-sm text-[#2e3150] outline-none transition focus:border-[#9ba0c8] focus:ring-2 focus:ring-[#c7cbe6]";

  return (
    <Card title="Add transaction">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-1.5 rounded-full bg-[#fbeeeb] p-1">
          {(["expense", "income"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => changeType(t)}
              className={`rounded-full px-3 py-1.5 text-sm capitalize transition ${
                type === t ? "bg-[#2e3150] text-white shadow" : "text-[#6f5f5c]"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a]">
            Amount ({currency})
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
            Date
            <input type="date" value={date} onChange={(e) => onDate(e.target.value)} className={`${input} normal-case tracking-normal`} />
          </label>
        </div>
        <label className="block space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a]">
          Category
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={`${input} normal-case tracking-normal`}>
            {list.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </label>

        {category === OTHER && (
          <div className="space-y-2 rounded-xl border border-dashed border-[#9ba0c8] bg-[#f5f6fc] p-3">
            <p className="text-xs text-[#6f5f5c]">Add your own category</p>
            <div className="flex gap-2">
              <input
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                maxLength={40}
                placeholder="e.g. Pets, Charity, Side project"
                className={`${input} normal-case tracking-normal`}
                aria-label="New category name"
              />
              <button
                type="button"
                onClick={addNewCategory}
                disabled={busy}
                className="shrink-0 rounded-lg bg-[#9ba0c8] px-3 text-sm font-medium text-white hover:bg-[#7e85b5] disabled:opacity-60"
              >
                Add
              </button>
            </div>
          </div>
        )}

        <label className="block space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a]">
          Note (optional)
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} className={`${input} normal-case tracking-normal`} />
        </label>
        {error && <p className="text-sm text-[#b4574d]">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-full bg-[#2e3150] px-4 py-2.5 text-sm font-medium tracking-wide text-white transition hover:bg-[#434870] disabled:opacity-60"
        >
          {busy ? "Saving…" : "Add transaction"}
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
  onSet,
}: {
  currency: string;
  categories: string[];
  budgets: Record<string, number>;
  spent: Record<string, number>;
  money: (minor: number) => string;
  onSet: (category: string, limitMinor: number) => Promise<void>;
}) {
  return (
    <Card title={`Monthly budgets · ${currency}`}>
      <p className="mb-4 text-center text-xs text-[#8a6f6a]">Set a limit per expense category. Leave blank to remove.</p>
      <div className="max-h-[28rem] overflow-auto rounded-xl border border-[#f1e3df]">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-[#ebc3bb] text-left text-xs uppercase tracking-wider text-[#4d3f3c]">
            <tr>
              <th className="px-4 py-2.5 font-medium">Category</th>
              <th className="px-4 py-2.5 font-medium">Budget</th>
              <th className="px-4 py-2.5 text-right font-medium">Spent</th>
              <th className="w-1/3 px-4 py-2.5 font-medium">Progress</th>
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
                  <td className="px-4 py-2.5 font-medium text-[#2e3150]">{c}</td>
                  <td className="px-4 py-2.5">
                    <BudgetInput
                      key={`${currency}-${limit}`}
                      currency={currency}
                      limit={limit}
                      onSave={(minor) => onSet(c, minor)}
                    />
                  </td>
                  <td className={`whitespace-nowrap px-4 py-2.5 text-right ${over ? "font-semibold text-[#b4574d]" : "text-[#6f5f5c]"}`}>
                    {money(used)}
                  </td>
                  <td className="px-4 py-2.5">
                    {limit > 0 ? (
                      <div className="flex items-center gap-3">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#f7ece9]">
                          <div
                            className={`h-full rounded-full ${over ? "bg-[#d98f83]" : "bg-[#9ba0c8]"}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="w-10 text-right text-xs text-[#6f5f5c]">{pct}%</span>
                      </div>
                    ) : (
                      <span className="text-xs text-[#b0a09c]">No limit set</span>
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

function BudgetInput({
  currency,
  limit,
  onSave,
}: {
  currency: string;
  limit: number;
  onSave: (minor: number) => Promise<void>;
}) {
  // Parent passes a key that changes with the saved limit or currency, so the draft resets.
  const [value, setValue] = useState(limit > 0 ? minorToInput(limit, currency) : "");
  return (
    <input
      type="number"
      step={fractionStep(currency)}
      min="0"
      value={value}
      placeholder="No limit"
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => onSave(toMinor(value, currency))}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
      }}
      className="w-28 rounded-md border border-[#ebcfc8] bg-white px-2 py-1 text-xs text-[#2e3150] outline-none focus:border-[#9ba0c8]"
      aria-label="Monthly budget limit"
    />
  );
}
