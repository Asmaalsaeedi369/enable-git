import { getSupabase } from "@/lib/supabase";
import type { Transaction, TxType } from "@/lib/budget";

type TxRow = {
  id: string;
  type: TxType;
  amount_cents: number;
  currency: string;
  category: string;
  note: string;
  date: string;
};

const COLUMNS = "id,type,amount_cents,currency,category,note,date";

const fromRow = (r: TxRow): Transaction => ({
  id: r.id,
  type: r.type,
  amount: r.amount_cents, // holds minor units of the row's currency
  currency: r.currency,
  category: r.category,
  note: r.note,
  date: r.date,
});

export async function fetchTransactions(): Promise<Transaction[]> {
  const { data, error } = await getSupabase()
    .from("transactions")
    .select(COLUMNS)
    .order("date", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data as TxRow[]).map(fromRow);
}

export async function insertTransaction(t: Omit<Transaction, "id">): Promise<Transaction> {
  const { data, error } = await getSupabase()
    .from("transactions")
    .insert({
      type: t.type,
      amount_cents: t.amount,
      currency: t.currency,
      category: t.category,
      note: t.note,
      date: t.date,
    })
    .select(COLUMNS)
    .single();
  if (error) throw error;
  return fromRow(data as TxRow);
}

export async function removeTransaction(id: string): Promise<void> {
  const { error } = await getSupabase().from("transactions").delete().eq("id", id);
  if (error) throw error;
}

/** Budgets for one currency: category -> monthly limit in that currency's minor units. */
export async function fetchBudgets(currency: string): Promise<Record<string, number>> {
  const { data, error } = await getSupabase()
    .from("budgets")
    .select("category,limit_cents")
    .eq("currency", currency);
  if (error) throw error;
  const out: Record<string, number> = {};
  for (const row of data as { category: string; limit_cents: number }[]) {
    out[row.category] = row.limit_cents;
  }
  return out;
}

export async function saveBudget(currency: string, category: string, limitMinor: number): Promise<void> {
  const sb = getSupabase();
  if (limitMinor > 0) {
    // user_id defaults to auth.uid() on insert, so the owner is set by the database.
    const { error } = await sb
      .from("budgets")
      .upsert(
        { currency, category, limit_cents: limitMinor },
        { onConflict: "user_id,currency,category" },
      );
    if (error) throw error;
  } else {
    const { error } = await sb.from("budgets").delete().eq("currency", currency).eq("category", category);
    if (error) throw error;
  }
}

/** Custom categories the user added (via the "Other" box), grouped by kind. */
export async function fetchCustomCategories(): Promise<{ income: string[]; expense: string[] }> {
  const { data, error } = await getSupabase()
    .from("categories")
    .select("kind,name")
    .order("name", { ascending: true });
  if (error) throw error;
  const out = { income: [] as string[], expense: [] as string[] };
  for (const row of data as { kind: "income" | "expense"; name: string }[]) {
    out[row.kind].push(row.name);
  }
  return out;
}

export async function addCustomCategory(kind: "income" | "expense", name: string): Promise<void> {
  // user_id defaults to auth.uid(); the primary key stops duplicates per user.
  const { error } = await getSupabase().from("categories").insert({ kind, name });
  if (error) throw error;
}

/** Deletes every transaction, budget and custom category the signed-in user owns. */
export async function removeAllData(): Promise<void> {
  const sb = getSupabase();
  const tx = await sb.from("transactions").delete().not("id", "is", null);
  if (tx.error) throw tx.error;
  const b = await sb.from("budgets").delete().not("category", "is", null);
  if (b.error) throw b.error;
  const c = await sb.from("categories").delete().not("name", "is", null);
  if (c.error) throw c.error;
}
