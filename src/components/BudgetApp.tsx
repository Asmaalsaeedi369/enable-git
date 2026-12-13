"use client";

import { useEffect, useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import {
  BudgetState,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  Transaction,
  TxType,
  currentMonth,
  emptyState,
  formatMoney,
  loadState,
  monthKey,
  newId,
  saveState,
  toCents,
  todayISO,
} from "@/lib/budget";

const subscribeNoop = () => () => {};

// The tracker only exists in the browser: it reads localStorage and the current date.
// Nothing client-only renders on the server, so there is no hydration mismatch.
export default function BudgetApp() {
  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
  if (!mounted) {
    return <div className="p-10 text-center text-zinc-500">Loading your budget…</div>;
  }
  return <Dashboard />;
}

function Dashboard() {
  const [state, setState] = useState<BudgetState>(loadState);
  const [month, setMonth] = useState<string>(currentMonth);

  useEffect(() => {
    saveState(state);
  }, [state]);

  const monthTx = useMemo(
    () => state.transactions.filter((t) => monthKey(t.date) === month),
    [state.transactions, month],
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

  function addTransaction(t: Omit<Transaction, "id">) {
    setState((s) => ({ ...s, transactions: [{ ...t, id: newId() }, ...s.transactions] }));
  }

  function deleteTransaction(id: string) {
    setState((s) => ({ ...s, transactions: s.transactions.filter((t) => t.id !== id) }));
  }

  function setBudget(category: string, limitCents: number) {
    setState((s) => {
      const budgets = { ...s.budgets };
      if (limitCents > 0) budgets[category] = limitCents;
      else delete budgets[category];
      return { ...s, budgets };
    });
  }

  function clearAll() {
    if (window.confirm("Delete all transactions and budgets? This cannot be undone.")) {
      setState(emptyState);
    }
  }

  const months = useMemo(() => {
    const set = new Set<string>([currentMonth(), ...state.transactions.map((t) => monthKey(t.date))]);
    return [...set].sort().reverse();
  }, [state.transactions]);

  const visibleTx = useMemo(
    () => [...monthTx].sort((a, b) => (a.date < b.date ? 1 : -1)),
    [monthTx],
  );

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-4 sm:p-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Budget Tracker</h1>
          <p className="text-sm text-zinc-500">Saved in this browser (localStorage).</p>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="month" className="text-sm text-zinc-600">Month</label>
          <select
            id="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm"
          >
            {months.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>
      </header>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Stat label="Income" value={formatMoney(totals.income)} tone="text-emerald-600" />
        <Stat label="Expenses" value={formatMoney(totals.expense)} tone="text-rose-600" />
        <Stat
          label="Balance"
          value={formatMoney(totals.balance)}
          tone={totals.balance >= 0 ? "text-emerald-600" : "text-rose-600"}
        />
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <TransactionForm onAdd={addTransaction} />
        <BudgetPanel
          budgets={state.budgets}
          spent={totals.byCategory}
          onSet={setBudget}
        />
      </div>

      <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-lg font-semibold">Transactions ({month})</h2>
        {visibleTx.length === 0 ? (
          <p className="text-sm text-zinc-500">No transactions this month yet.</p>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {visibleTx.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {t.note || t.category}
                    <span className="ml-2 rounded bg-zinc-100 px-1.5 py-0.5 text-xs text-zinc-600">
                      {t.category}
                    </span>
                  </p>
                  <p className="text-xs text-zinc-500">{t.date}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`text-sm font-semibold ${t.type === "income" ? "text-emerald-600" : "text-rose-600"}`}>
                    {t.type === "income" ? "+" : "−"}
                    {formatMoney(t.amount)}
                  </span>
                  <button
                    onClick={() => deleteTransaction(t.id)}
                    className="rounded px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-100 hover:text-rose-600"
                    aria-label="Delete transaction"
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="flex justify-end">
        <button onClick={clearAll} className="text-xs text-zinc-500 underline hover:text-rose-600">
          Reset all data
        </button>
      </div>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
      <p className="text-sm text-zinc-500">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${tone}`}>{value}</p>
    </div>
  );
}

function TransactionForm({ onAdd }: { onAdd: (t: Omit<Transaction, "id">) => void }) {
  const [type, setType] = useState<TxType>("expense");
  const categories = type === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(todayISO());
  const [error, setError] = useState<string | null>(null);

  function changeType(next: TxType) {
    setType(next);
    setCategory(next === "expense" ? EXPENSE_CATEGORIES[0] : INCOME_CATEGORIES[0]);
  }

  function submit(e: FormEvent) {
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
    onAdd({ type, amount: cents, category, note: note.trim(), date });
    setAmount("");
    setNote("");
  }

  const input = "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm";

  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold">Add transaction</h2>
      <div className="grid grid-cols-2 gap-2">
        {(["expense", "income"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => changeType(t)}
            className={`rounded-md border px-3 py-2 text-sm capitalize ${
              type === t ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-300 bg-white"
            }`}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="space-y-1 text-sm">
          <span className="text-zinc-600">Amount</span>
          <input
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className={input}
            placeholder="0.00"
          />
        </label>
        <label className="space-y-1 text-sm">
          <span className="text-zinc-600">Date</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={input} />
        </label>
      </div>
      <label className="block space-y-1 text-sm">
        <span className="text-zinc-600">Category</span>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className={input}>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </label>
      <label className="block space-y-1 text-sm">
        <span className="text-zinc-600">Note (optional)</span>
        <input value={note} onChange={(e) => setNote(e.target.value)} className={input} maxLength={120} />
      </label>
      {error && <p className="text-sm text-rose-600">{error}</p>}
      <button type="submit" className="w-full rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700">
        Add transaction
      </button>
    </form>
  );
}

function BudgetPanel({
  budgets,
  spent,
  onSet,
}: {
  budgets: Record<string, number>;
  spent: Record<string, number>;
  onSet: (category: string, limitCents: number) => void;
}) {
  return (
    <section className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold">Monthly budgets</h2>
      <p className="text-xs text-zinc-500">Set a limit per expense category. Leave blank to remove.</p>
      <ul className="space-y-4">
        {EXPENSE_CATEGORIES.map((c) => {
          const limit = budgets[c] ?? 0;
          const used = spent[c] ?? 0;
          const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
          const over = limit > 0 && used > limit;
          return (
            <li key={c} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="font-medium">{c}</span>
                <span className={over ? "text-rose-600" : "text-zinc-500"}>
                  {formatMoney(used)}
                  {limit > 0 ? ` / ${formatMoney(limit)}` : ""}
                </span>
              </div>
              {limit > 0 && (
                <div className="h-2 overflow-hidden rounded bg-zinc-100">
                  <div
                    className={`h-full ${over ? "bg-rose-500" : "bg-emerald-500"}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              )}
              <BudgetInput key={limit} limit={limit} onSave={(cents) => onSet(c, cents)} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function BudgetInput({ limit, onSave }: { limit: number; onSave: (cents: number) => void }) {
  // Parent passes key={limit}, so this draft resets whenever the saved limit changes.
  const [value, setValue] = useState(limit > 0 ? (limit / 100).toFixed(2) : "");
  return (
    <input
      type="number"
      step="0.01"
      min="0"
      value={value}
      placeholder="No limit"
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => onSave(toCents(value))}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
      }}
      className="w-full rounded-md border border-zinc-200 px-2 py-1 text-xs"
      aria-label="Monthly budget limit"
    />
  );
}
