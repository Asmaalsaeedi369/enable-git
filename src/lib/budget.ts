export type TxType = "income" | "expense";

export type Transaction = {
  id: string;
  type: TxType;
  amount: number; // whole minor units of `currency` (e.g. fils for KWD, cents for USD)
  currency: string; // ISO 4217 code, e.g. "KWD"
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
