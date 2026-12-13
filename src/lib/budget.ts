export type TxType = "income" | "expense";

export type Transaction = {
  id: string;
  type: TxType;
  amount: number; // stored in whole fils (1 KWD = 1000 fils) to avoid float drift
  category: string;
  note: string;
  date: string; // YYYY-MM-DD
};

export const EXPENSE_CATEGORIES = [
  "Food",
  "Rent",
  "Bills",
  "Transport",
  "Shopping",
  "Entertainment",
  "Health",
  "Other",
] as const;

export const INCOME_CATEGORIES = ["Salary", "Freelance", "Gift", "Other"] as const;

// Kuwaiti dinar has 3 decimals: 1 KWD = 1000 fils. All amounts are stored in fils.
export const FILS_PER_KWD = 1000;

export function toCents(value: string): number {
  const n = Number.parseFloat(value);
  return Number.isFinite(n) ? Math.round(n * FILS_PER_KWD) : 0;
}

export function formatMoney(fils: number): string {
  return new Intl.NumberFormat("en-KW", { style: "currency", currency: "KWD" }).format(fils / FILS_PER_KWD);
}

export function monthKey(date: string): string {
  return date.slice(0, 7); // YYYY-MM
}

export function currentMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
