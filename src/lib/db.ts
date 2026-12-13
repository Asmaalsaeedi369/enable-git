import { getSupabase } from "@/lib/supabase";
import type { Transaction, TxType } from "@/lib/budget";

type TxRow = {
  id: string;
  type: TxType;
  amount_cents: number;
  category: string;
  note: string;
  date: string;
};

const fromRow = (r: TxRow): Transaction => ({
  id: r.id,
  type: r.type,
  amount: r.amount_cents,
  category: r.category,
  note: r.note,
  date: r.date,
});

export async function fetchTransactions(): Promise<Transaction[]> {
  const { data, error } = await getSupabase()
    .from("transactions")
    .select("id,type,amount_cents,category,note,date")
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
      category: t.category,
      note: t.note,
      date: t.date,
    })
    .select("id,type,amount_cents,category,note,date")
    .single();
  if (error) throw error;
  return fromRow(data as TxRow);
}

export async function removeTransaction(id: string): Promise<void> {
  const { error } = await getSupabase().from("transactions").delete().eq("id", id);
  if (error) throw error;
}

export async function fetchBudgets(): Promise<Record<string, number>> {
  const { data, error } = await getSupabase().from("budgets").select("category,limit_cents");
  if (error) throw error;
  const out: Record<string, number> = {};
  for (const row of data as { category: string; limit_cents: number }[]) {
    out[row.category] = row.limit_cents;
  }
  return out;
}

export async function saveBudget(category: string, limitCents: number): Promise<void> {
  const sb = getSupabase();
  if (limitCents > 0) {
    // user_id defaults to auth.uid() on insert, so the owner is set by the database.
    const { error } = await sb
      .from("budgets")
      .upsert({ category, limit_cents: limitCents }, { onConflict: "user_id,category" });
    if (error) throw error;
  } else {
    const { error } = await sb.from("budgets").delete().eq("category", category);
    if (error) throw error;
  }
}

export async function removeAllData(): Promise<void> {
  const sb = getSupabase();
  const tx = await sb.from("transactions").delete().not("id", "is", null);
  if (tx.error) throw tx.error;
  const b = await sb.from("budgets").delete().not("category", "is", null);
  if (b.error) throw b.error;
}
