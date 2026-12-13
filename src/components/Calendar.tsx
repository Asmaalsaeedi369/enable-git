"use client";

import { useI18n } from "@/lib/i18n";
import { todayISO } from "@/lib/budget";

export type DayTotals = { income: number; expense: number }; // minor units

const pad = (n: number) => String(n).padStart(2, "0");

/** Short, readable number for a day cell: 12, 1.2k, -350. */
function shortNumber(major: number): string {
  const abs = Math.abs(major);
  let body: string;
  if (abs >= 1000) body = `${(abs / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  else if (abs % 1 === 0) body = String(abs);
  else body = abs.toFixed(abs < 10 ? 1 : 0);
  return `${major < 0 ? "−" : "+"}${body}`;
}

export function Calendar({
  month,
  selectedDay,
  dayTotals,
  monthTotals,
  factor,
  money,
  onPrev,
  onNext,
  onToday,
  onPickDay,
}: {
  month: string; // YYYY-MM
  selectedDay: string | null;
  dayTotals: Record<string, DayTotals>;
  monthTotals: DayTotals;
  factor: number;
  money: (minor: number) => string;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  onPickDay: (day: string) => void;
}) {
  const { t, lang } = useI18n();
  const [y, m] = month.split("-").map(Number);
  const firstWeekday = new Date(y, m - 1, 1).getDay(); // 0 = Sunday
  const daysInMonth = new Date(y, m, 0).getDate();
  const today = todayISO();
  const weekdays = t("weekdays").split(",");

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const label = new Date(y, m - 1, 1).toLocaleString(lang === "ar" ? "ar" : "en", { month: "long", year: "numeric" });
  const selectedLabel = selectedDay
    ? new Date(selectedDay + "T00:00:00").toLocaleDateString(lang === "ar" ? "ar" : "en", {
        weekday: "long",
        day: "numeric",
        month: "long",
      })
    : null;

  const monthNet = monthTotals.income - monthTotals.expense;

  return (
    <section className="mx-auto w-full max-w-md overflow-hidden rounded-3xl border border-[#f1e3df] bg-white/95 shadow-[0_12px_30px_-14px_rgba(46,49,80,0.25)]">
      {/* Header */}
      <div className="flex items-center justify-between bg-gradient-to-br from-[#9ba0c8] to-[#7e85b5] px-4 py-3 text-white">
        <button onClick={onPrev} className="flex h-8 w-8 items-center justify-center rounded-full text-lg hover:bg-white/20" aria-label={t("prevMonth")}>
          ‹
        </button>
        <div className="text-center">
          <p className="font-serif text-lg leading-tight">{label}</p>
          <button onClick={onToday} className="mt-0.5 text-[11px] uppercase tracking-widest text-white/80 hover:text-white">
            {t("today")}
          </button>
        </div>
        <button onClick={onNext} className="flex h-8 w-8 items-center justify-center rounded-full text-lg hover:bg-white/20" aria-label={t("nextMonth")}>
          ›
        </button>
      </div>

      {/* Month summary */}
      <div className="grid grid-cols-3 gap-2 border-b border-[#f1e3df] px-4 py-3 text-center text-xs">
        <div>
          <p className="text-[#8a6f6a]">{t("calMonthIn")}</p>
          <p className="font-semibold text-[#5c7f6b]">{money(monthTotals.income)}</p>
        </div>
        <div>
          <p className="text-[#8a6f6a]">{t("calMonthOut")}</p>
          <p className="font-semibold text-[#b4574d]">{money(monthTotals.expense)}</p>
        </div>
        <div>
          <p className="text-[#8a6f6a]">{t("balance")}</p>
          <p className={`font-semibold ${monthNet >= 0 ? "text-[#5c7f6b]" : "text-[#b4574d]"}`}>{money(monthNet)}</p>
        </div>
      </div>

      {/* Grid */}
      <div className="p-3">
        <div className="grid grid-cols-7 pb-1 text-center text-[11px] font-medium text-[#8a6f6a]">
          {weekdays.map((w) => (
            <div key={w}>{w.slice(0, lang === "ar" ? 3 : 2)}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((d, i) => {
            if (d === null) return <div key={`b${i}`} />;
            const day = `${y}-${pad(m)}-${pad(d)}`;
            const totals = dayTotals[day];
            const net = totals ? (totals.income - totals.expense) / factor : 0;
            const isSelected = selectedDay === day;
            const isToday = day === today;
            return (
              <button
                key={day}
                onClick={() => onPickDay(day)}
                title={totals ? `${t("income")}: ${money(totals.income)} · ${t("expenses")}: ${money(totals.expense)}` : t("calNoTx")}
                aria-pressed={isSelected}
                aria-label={day}
                className={`flex h-14 flex-col items-center justify-between rounded-xl px-0.5 py-1.5 text-xs transition ${
                  isSelected
                    ? "bg-[#2e3150] text-white shadow-md"
                    : totals
                      ? "bg-[#fbf3f1] text-[#2e3150] hover:bg-[#f7e6e1]"
                      : "text-[#2e3150] hover:bg-[#fdf7f6]"
                } ${isToday && !isSelected ? "ring-2 ring-[#9ba0c8] ring-offset-1" : ""}`}
              >
                <span className="font-medium">{d}</span>
                {totals ? (
                  <span
                    className={`text-[10px] font-semibold leading-none ${
                      isSelected ? "text-white" : net >= 0 ? "text-[#5c7f6b]" : "text-[#b4574d]"
                    }`}
                  >
                    {shortNumber(net)}
                  </span>
                ) : (
                  <span className="h-2.5" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Footer: selected day or hint */}
      <div className="flex items-center justify-between border-t border-[#f1e3df] px-4 py-2.5 text-xs text-[#6f5f5c]">
        {selectedDay ? (
          <>
            <span className="font-medium text-[#2e3150]">{selectedLabel}</span>
            <button onClick={() => onPickDay(selectedDay)} className="text-[#8a6f6a] underline underline-offset-4 hover:text-[#2e3150]">
              {t("calDayClear")}
            </button>
          </>
        ) : (
          <span>{t("calHint")}</span>
        )}
      </div>
    </section>
  );
}
