export type TxType = "income" | "expense";

export type Transaction = {
  id: string;
  type: TxType;
  amount: number; // stored in whole cents to avoid float drift
  category: string;
  note: string;
  date: string; // YYYY-MM-DD
};

export type BudgetState = {
  transactions: Transaction[];
  budgets: Record<string, number>; // category -> monthly limit in cents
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

export const STORAGE_KEY = "budget-tracker:v1";

export const emptyState: BudgetState = { transactions: [], budgets: {} };

export function loadState(): BudgetState {
  if (typeof window === "undefined") return emptyState;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState;
    const parsed = JSON.parse(raw) as Partial<BudgetState>;
    return {
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      budgets: parsed.budgets && typeof parsed.budgets === "object" ? parsed.budgets : {},
    };
  } catch {
    return emptyState;
  }
}

export function saveState(state: BudgetState) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function toCents(value: string): number {
  const n = Number.parseFloat(value);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

export function formatMoney(cents: number): string {
  return new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" }).format(cents / 100);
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

export function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
