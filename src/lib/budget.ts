export type TxType = "income" | "expense";

export type Transaction = {
  id: string;
  type: TxType;
  amount: number; // whole minor units of `currency` (e.g. fils for KWD, cents for USD)
  currency: string; // ISO 4217 code, e.g. "KWD"
  category: string;
  note: string;
  date: string; // YYYY-MM-DD
  receiptUrl?: string | null; // public link to a receipt photo, optional
  receiptBarcode?: string | null; // barcode number read from the receipt, optional
};

// Built-in categories. "Other" is special: picking it opens a box to add your own category.
export const EXPENSE_CATEGORIES = [
  "Groceries",
  "Dining out",
  "Rent",
  "Utilities",
  "Phone & internet",
  "Transport",
  "Fuel",
  "Shopping",
  "Clothing",
  "Entertainment",
  "Subscriptions",
  "Health",
  "Education",
  "Travel",
  "Gifts",
  "Insurance",
  "Savings",
  "Other",
] as const;

export const INCOME_CATEGORIES = [
  "Salary",
  "Freelance",
  "Bonus",
  "Investments",
  "Business",
  "Gift",
  "Refund",
  "Other",
] as const;

export const OTHER = "Other";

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
