"use client";

import { useMemo, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { formatMoney, toMinor } from "@/lib/currency";
import { ALLOCATION, FUNDS, MISTAKES, PORTFOLIOS, STEPS, UI, type Bi } from "@/lib/learn";

const STORAGE_KEY = "budget-tracker:learn";

type Inputs = { income: string; expenses: string; loan: string; saved: string };
const EMPTY: Inputs = { income: "", expenses: "", loan: "", saved: "" };

function loadInputs(): Inputs {
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? { ...EMPTY, ...(JSON.parse(raw) as Partial<Inputs>) } : EMPTY;
  } catch {
    return EMPTY;
  }
}

export function LearnPanel({ currency }: { currency: string }) {
  const { lang } = useI18n();
  const L = (b: Bi) => (lang === "ar" ? b.ar : b.en);
  const money = (minor: number) => formatMoney(minor, currency);
  // Inputs are saved in this browser only, so the plan survives a reload.
  const [inputs, setInputs] = useState<Inputs>(loadInputs);

  function update(field: keyof Inputs, value: string) {
    const next = { ...inputs, [field]: value };
    setInputs(next);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }

  const f = useMemo(() => {
    const income = toMinor(inputs.income, currency);
    const expenses = toMinor(inputs.expenses, currency);
    const saved = toMinor(inputs.saved, currency);
    const toExpenses = Math.round(income * 0.7);
    const toLoan = Math.round(income * 0.2);
    const toSave = income - toExpenses - toLoan;
    const target = expenses * 3;
    const remaining = Math.max(0, target - saved);
    const pct = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;
    const monthsLeft = remaining > 0 && toSave > 0 ? Math.ceil(remaining / toSave) : 0;
    const fundDone = target > 0 && remaining === 0;
    return { income, expenses, toExpenses, toLoan, toSave, target, remaining, pct, monthsLeft, fundDone };
  }, [inputs, currency]);

  const input =
    "w-full rounded-lg border border-[#ebcfc8] bg-white px-3 py-2 text-sm text-[#2e3150] outline-none transition focus:border-[#9ba0c8] focus:ring-2 focus:ring-[#c7cbe6]";

  let fundMessage: string;
  if (f.income === 0) fundMessage = L(UI.enterIncome);
  else if (f.target === 0) fundMessage = L(UI.enterExpenses);
  else if (f.fundDone) fundMessage = L(UI.fundDoneMsg);
  else if (f.toSave === 0) fundMessage = L(UI.fundNoSave);
  else fundMessage = L(UI.fundMonths).replace("{n}", String(f.monthsLeft));

  return (
    <div className="space-y-8">
      <section className="space-y-2 text-center">
        <h2 className="font-serif text-4xl text-[#2e3150]">{L(UI.title)}</h2>
        <p className="mx-auto max-w-2xl text-sm text-[#6f5f5c]">{L(UI.subtitle)}</p>
      </section>

      <Card title={L(UI.inputsTitle)}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {(["income", "expenses", "loan", "saved"] as const).map((field) => (
            <label key={field} className="space-y-1 text-xs uppercase tracking-wider text-[#8a6f6a]">
              {L(UI[field])} ({currency})
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={inputs[field]}
                onChange={(e) => update(field, e.target.value)}
                placeholder="0"
                className={`${input} normal-case tracking-normal`}
              />
            </label>
          ))}
        </div>
      </Card>

      {f.income > 0 && (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Tile label={L(UI.splitExpenses)} value={money(f.toExpenses)} accent="#9ba0c8" />
            <Tile label={L(UI.splitLoan)} value={money(f.toLoan)} accent="#e8b4a9" />
            <Tile label={L(UI.splitSave)} value={money(f.toSave)} accent="#a9b8a6" />
          </div>

          <Card title={L(UI.fundTitle)}>
            <div className="space-y-4">
              <div className="flex items-center justify-between text-sm text-[#6f5f5c]">
                <span>
                  {L(UI.fundTarget)}: <span className="font-semibold text-[#2e3150]">{money(f.target)}</span>
                </span>
                <span>{f.pct}%</span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-[#f7ece9]">
                <div className="h-full rounded-full bg-[#9ba0c8] transition-all" style={{ width: `${f.pct}%` }} />
              </div>
              <p className="text-sm text-[#6f5f5c]">
                {L(UI.fundLeft)}: {money(f.remaining)}
              </p>
              <p className="text-sm font-medium text-[#2e3150]">{fundMessage}</p>
              {f.expenses > f.toExpenses && <p className="text-sm text-[#b4574d]">{L(UI.expenseWarn)}</p>}
            </div>
          </Card>

          <Card title={L(UI.teamTitle)}>
            <p className="mb-4 text-center text-xs text-[#8a6f6a]">{L(UI.teamHint)}</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {ALLOCATION.map((a) => (
                <div key={a.key} className="rounded-xl border border-[#f1e3df] bg-white p-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-serif text-lg text-[#2e3150]">{L(a.name)}</span>
                    <span className="text-sm font-semibold text-[#7e85b5]">{a.pct}%</span>
                  </div>
                  <p className="mt-1 text-sm text-[#4d3f3c]">{L(a.role)}</p>
                  <p className="mt-1 text-xs text-[#8a6f6a]">{L(a.examples)}</p>
                  <p className="mt-3 text-sm font-medium text-[#2e3150]">
                    {f.fundDone ? `${money(Math.round((f.toSave * a.pct) / 100))} ${L(UI.perMonth)}` : L(UI.afterFund)}
                  </p>
                </div>
              ))}
            </div>
          </Card>
        </>
      )}

      <Card title={L(UI.stepsTitle)}>
        <ol className="space-y-3">
          {STEPS.map((s, i) => {
            const done = i === 0 && f.fundDone;
            return (
              <li key={s.title.en} className="flex gap-4 rounded-xl border border-[#f1e3df] bg-white p-4">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                    done ? "bg-[#5c7f6b] text-white" : "bg-[#2e3150] text-[#ebc3bb]"
                  }`}
                >
                  {done ? "✓" : i + 1}
                </span>
                <div>
                  <p className="font-medium text-[#2e3150]">{L(s.title)}</p>
                  <p className="text-sm text-[#6f5f5c]">{L(s.body)}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </Card>

      <Card title={L(UI.portfolioTitle)}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {PORTFOLIOS.map((p) => (
            <div key={p.name.en} className={`rounded-xl border p-4 ${p.recommended ? "border-[#9ba0c8] bg-[#f5f6fc]" : "border-[#f1e3df] bg-white"}`}>
              <div className="flex items-center justify-between gap-3">
                <span className="font-serif text-lg text-[#2e3150]">{L(p.name)}</span>
                {p.recommended && (
                  <span className="rounded-full bg-[#2e3150] px-2.5 py-0.5 text-[11px] text-white">{L(UI.recommended)}</span>
                )}
              </div>
              <p className="mt-1 text-sm text-[#6f5f5c]">{L(p.desc)}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card title={L(UI.fundsTitle)}>
        <p className="mb-4 text-center text-xs text-[#8a6f6a]">{L(UI.fundsHint)}</p>
        <div className="overflow-x-auto rounded-xl border border-[#f1e3df]">
          <table className="w-full text-sm">
            <thead className="bg-[#ebc3bb] text-xs uppercase tracking-wider text-[#4d3f3c]">
              <tr>
                <th className="px-4 py-2.5 text-start font-medium">{L(UI.colCode)}</th>
                <th className="px-4 py-2.5 text-start font-medium">{L(UI.colTracks)}</th>
                <th className="px-4 py-2.5 text-start font-medium">{L(UI.colFee)}</th>
                <th className="px-4 py-2.5 text-start font-medium">{L(UI.colListed)}</th>
              </tr>
            </thead>
            <tbody>
              {FUNDS.map((fund, i) => (
                <tr key={fund.code} className={i % 2 ? "bg-[#fdf7f6]" : "bg-white"}>
                  <td className="px-4 py-2.5 font-semibold text-[#2e3150]">{fund.code}</td>
                  <td className="px-4 py-2.5 text-[#4d3f3c]">{L(fund.tracks)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-[#6f5f5c]">{fund.fee}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-[#6f5f5c]">{L(fund.listed)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title={L(UI.compoundTitle)}>
          <p className="text-sm leading-relaxed text-[#4d3f3c]">{L(UI.compoundBody)}</p>
        </Card>
        <Card title={L(UI.rulesTitle)}>
          <ul className="space-y-3 text-sm text-[#4d3f3c]">
            <li>• {L(UI.rule1)}</li>
            <li>• {L(UI.rule2)}</li>
          </ul>
        </Card>
      </div>

      <Card title={L(UI.mistakesTitle)}>
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {MISTAKES.map((m) => (
            <li key={m.en} className="rounded-xl border border-[#f1e3df] bg-[#fdf1ee] p-4 text-sm text-[#4d3f3c]">
              {L(m)}
            </li>
          ))}
        </ul>
      </Card>

      <div className="space-y-2 text-center text-xs text-[#8a6f6a]">
        <p>{L(UI.source)}</p>
        <p>{L(UI.disclaimer)}</p>
      </div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-[#f1e3df] bg-white/90 shadow-[0_1px_2px_rgba(46,49,80,0.05),0_8px_24px_-12px_rgba(46,49,80,0.12)]">
      <h2 className="bg-[#9ba0c8] px-5 py-3 text-center text-xs font-medium uppercase tracking-[0.25em] text-white">{title}</h2>
      <div className="p-5">{children}</div>
    </section>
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
