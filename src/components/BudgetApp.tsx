"use client";

import { useEffect, useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  Transaction,
  TxType,
  currentMonth,
  formatMoney,
  monthKey,
  FILS_PER_KWD,
  toCents,
  todayISO,
} from "@/lib/budget";
import {
  fetchBudgets,
  fetchTransactions,
  insertTransaction,
  removeAllData,
  removeTransaction,
  saveBudget,
} from "@/lib/db";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";

// Palette inspired by a soft blush / dusty periwinkle budget template.
const CHART_COLORS = ["#9ba0c8", "#e8b4a9", "#c7cbe6", "#d98f83", "#7e85b5", "#f1d3cb", "#a9b8a6", "#d8cde8"];

const subscribeNoop = () => () => {};

function messageOf(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return "Something went wrong.";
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

function AuthForm() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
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

  const input =
    "w-full rounded-lg border border-[#ebcfc8] bg-white px-3 py-2.5 text-sm text-[#2e3150] outline-none focus:border-[#9ba0c8] focus:ring-2 focus:ring-[#c7cbe6]";

  return (
    <div className="mx-auto flex min-h-screen max-w-md items-center px-4">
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
              minLength={6}
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`${input} normal-case tracking-normal`}
            />
          </label>
          {error && <p className="text-sm text-[#b4574d]">{error}</p>}
          {info && <p className="text-sm text-[#5c7f6b]">{info}</p>}
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-full bg-[#2e3150] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#434870] disabled:opacity-60"
          >
            {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
          </button>
        </form>
      </div>
    </div>
  );
}

function Dashboard({ email }: { email: string }) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [month, setMonth] = useState<string>(currentMonth);

  useEffect(() => {
    let active = true;
    Promise.all([fetchTransactions(), fetchBudgets()])
      .then(([tx, b]) => {
        if (!active) return;
        setTransactions(tx);
        setBudgets(b);
      })
      .catch((e) => active && setError(messageOf(e)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  // Run a database write; surface errors instead of silently failing.
  async function attempt(action: () => Promise<void>) {
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(messageOf(e));
    }
  }

  const monthTx = useMemo(
    () => transactions.filter((t) => monthKey(t.date) === month),
    [transactions, month],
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

  const months = useMemo(() => {
    const set = new Set<string>([currentMonth(), ...transactions.map((t) => monthKey(t.date))]);
    return [...set].sort().reverse();
  }, [transactions]);

  const visibleTx = useMemo(
    () => [...monthTx].sort((a, b) => (a.date < b.date ? 1 : -1)),
    [monthTx],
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

  function setBudget(category: string, limitCents: number) {
    return attempt(async () => {
      await saveBudget(category, limitCents);
      setBudgets((prev) => {
        const next = { ...prev };
        if (limitCents > 0) next[category] = limitCents;
        else delete next[category];
        return next;
      });
    });
  }

  function clearAll() {
    if (!window.confirm("Delete all transactions and budgets? This cannot be undone.")) return;
    return attempt(async () => {
      await removeAllData();
      setTransactions([]);
      setBudgets({});
    });
  }

  async function signOut() {
    await getSupabase().auth.signOut();
  }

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

      {/* Month picker */}
      <div className="flex justify-center">
        <label className="flex items-center gap-3 rounded-full border border-[#ebcfc8] bg-white/70 px-4 py-2 text-sm shadow-sm">
          <span className="text-[#6f5f5c]">Month</span>
          <select
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="bg-transparent font-medium text-[#2e3150] outline-none"
          >
            {months.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </label>
      </div>

      {loading ? (
        <p className="text-center text-sm text-[#8a6f6a]">Loading your data…</p>
      ) : (
        <>
          {/* Summary tiles */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Stat label="Income" value={formatMoney(totals.income)} accent="#9ba0c8" />
            <Stat label="Expenses" value={formatMoney(totals.expense)} accent="#e8b4a9" />
            <Stat
              label={savingsRate === null ? "Balance" : `Balance · ${savingsRate}% saved`}
              value={formatMoney(totals.balance)}
              accent={totals.balance >= 0 ? "#a9b8a6" : "#d98f83"}
            />
          </section>

          {/* Chart + add form */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card title="Spending by category" className="lg:col-span-2">
              <SpendingChart byCategory={totals.byCategory} total={totals.expense} />
            </Card>
            <TransactionForm onAdd={addTransaction} />
          </div>

          {/* Budgets */}
          <BudgetPanel budgets={budgets} spent={totals.byCategory} onSet={setBudget} />

          {/* Transactions */}
          <Card title={`Transactions · ${month}`}>
            {visibleTx.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#8a6f6a]">No transactions this month yet.</p>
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
                          {formatMoney(t.amount)}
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

function SpendingChart({ byCategory, total }: { byCategory: Record<string, number>; total: number }) {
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
          <p className="font-serif text-2xl text-[#2e3150]">{formatMoney(total)}</p>
        </div>
      </div>
      <ul className="space-y-2.5">
        {entries.map(([cat, amount], i) => (
          <li key={cat} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-2 text-[#2e3150]">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
              {cat}
            </span>
            <span className="text-[#6f5f5c]">
              {formatMoney(amount)} <span className="text-[#b0a09c]">· {Math.round((amount / total) * 100)}%</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TransactionForm({ onAdd }: { onAdd: (t: Omit<Transaction, "id">) => Promise<void> }) {
  const [type, setType] = useState<TxType>("expense");
  const categories = type === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(todayISO);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function changeType(next: TxType) {
    setType(next);
    setCategory(next === "expense" ? EXPENSE_CATEGORIES[0] : INCOME_CATEGORIES[0]);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const cents = toCents(amount);
    if (cents <= 0) {
      setError("Enter an amount greater than 0.");
      return;
    }
    if (!date) {
      setError("Pick a date.");
      return;
    }
    setError(null);
    setBusy(true);
    await onAdd({ type, amount: cents, category, note: note.trim(), date });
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
            Amount
            <input
              type="number"
              inputMode="decimal"
              step="0.001"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={`${input} normal-case tracking-normal`}
              placeholder="0.00"
            />
          </label>
          <label className="space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a]">
            Date
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={`${input} normal-case tracking-normal`} />
          </label>
        </div>
        <label className="block space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a]">
          Category
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={`${input} normal-case tracking-normal`}>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </label>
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
  budgets,
  spent,
  onSet,
}: {
  budgets: Record<string, number>;
  spent: Record<string, number>;
  onSet: (category: string, limitCents: number) => Promise<void>;
}) {
  return (
    <Card title="Monthly budgets">
      <p className="mb-4 text-center text-xs text-[#8a6f6a]">Set a limit per expense category. Leave blank to remove.</p>
      <div className="overflow-hidden rounded-xl border border-[#f1e3df]">
        <table className="w-full text-sm">
          <thead className="bg-[#ebc3bb] text-left text-xs uppercase tracking-wider text-[#4d3f3c]">
            <tr>
              <th className="px-4 py-2.5 font-medium">Category</th>
              <th className="px-4 py-2.5 font-medium">Budget</th>
              <th className="px-4 py-2.5 text-right font-medium">Spent</th>
              <th className="w-1/3 px-4 py-2.5 font-medium">Progress</th>
            </tr>
          </thead>
          <tbody>
            {EXPENSE_CATEGORIES.map((c, i) => {
              const limit = budgets[c] ?? 0;
              const used = spent[c] ?? 0;
              const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
              const over = limit > 0 && used > limit;
              return (
                <tr key={c} className={i % 2 ? "bg-[#fdf7f6]" : "bg-white"}>
                  <td className="px-4 py-2.5 font-medium text-[#2e3150]">{c}</td>
                  <td className="px-4 py-2.5">
                    <BudgetInput key={limit} limit={limit} onSave={(cents) => onSet(c, cents)} />
                  </td>
                  <td className={`whitespace-nowrap px-4 py-2.5 text-right ${over ? "font-semibold text-[#b4574d]" : "text-[#6f5f5c]"}`}>
                    {formatMoney(used)}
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

function BudgetInput({ limit, onSave }: { limit: number; onSave: (cents: number) => Promise<void> }) {
  // Parent passes key={limit}, so this draft resets whenever the saved limit changes.
  const [value, setValue] = useState(limit > 0 ? (limit / FILS_PER_KWD).toFixed(3) : "");
  return (
    <input
      type="number"
      step="0.001"
      min="0"
      value={value}
      placeholder="No limit"
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => onSave(toCents(value))}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
      }}
      className="w-28 rounded-md border border-[#ebcfc8] bg-white px-2 py-1 text-xs text-[#2e3150] outline-none focus:border-[#9ba0c8]"
      aria-label="Monthly budget limit"
    />
  );
}
