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
  receipt_url: string | null;
  receipt_barcode: string | null;
};

const COLUMNS = "id,type,amount_cents,currency,category,note,date,receipt_url,receipt_barcode";

const fromRow = (r: TxRow): Transaction => ({
  id: r.id,
  type: r.type,
  amount: r.amount_cents, // holds minor units of the row's currency
  currency: r.currency,
  category: r.category,
  note: r.note,
  date: r.date,
  receiptUrl: r.receipt_url?.startsWith("https://") ? r.receipt_url : null,
  receiptBarcode: r.receipt_barcode ?? null,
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
      receipt_url: t.receiptUrl ?? null,
      receipt_barcode: t.receiptBarcode ?? null,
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

/** Deletes every transaction, budget, custom category and investment the signed-in user owns. */
export async function removeAllData(): Promise<void> {
  const sb = getSupabase();
  const tx = await sb.from("transactions").delete().not("id", "is", null);
  if (tx.error) throw tx.error;
  const b = await sb.from("budgets").delete().not("category", "is", null);
  if (b.error) throw b.error;
  const c = await sb.from("categories").delete().not("name", "is", null);
  if (c.error) throw c.error;
  const i = await sb.from("investments").delete().not("id", "is", null);
  if (i.error) throw i.error;
}

/* ---------- Investments ---------- */

export type Investment = {
  id: string;
  name: string;
  kind: string;
  currency: string;
  invested: number; // minor units of currency
  current: number;
  target: number;
  link: string;
  startedOn: string; // YYYY-MM-DD
};

type InvRow = {
  id: string;
  name: string;
  kind: string;
  currency: string;
  invested_cents: number;
  current_cents: number;
  target_cents: number;
  link: string;
  started_on: string;
};

const INV_COLUMNS = "id,name,kind,currency,invested_cents,current_cents,target_cents,link,started_on";

const fromInv = (r: InvRow): Investment => ({
  id: r.id,
  name: r.name,
  kind: r.kind,
  currency: r.currency,
  invested: Number(r.invested_cents),
  current: Number(r.current_cents),
  target: Number(r.target_cents),
  link: r.link,
  startedOn: r.started_on,
});

export async function fetchInvestments(currency: string): Promise<Investment[]> {
  const { data, error } = await getSupabase()
    .from("investments")
    .select(INV_COLUMNS)
    .eq("currency", currency)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data as InvRow[]).map(fromInv);
}

export async function insertInvestment(i: Omit<Investment, "id">): Promise<Investment> {
  const { data, error } = await getSupabase()
    .from("investments")
    .insert({
      name: i.name,
      kind: i.kind,
      currency: i.currency,
      invested_cents: i.invested,
      current_cents: i.current,
      target_cents: i.target,
      link: i.link,
      started_on: i.startedOn,
    })
    .select(INV_COLUMNS)
    .single();
  if (error) throw error;
  return fromInv(data as InvRow);
}

export async function updateInvestmentValue(id: string, current: number): Promise<void> {
  const { error } = await getSupabase().from("investments").update({ current_cents: current }).eq("id", id);
  if (error) throw error;
}

export async function removeInvestment(id: string): Promise<void> {
  const { error } = await getSupabase().from("investments").delete().eq("id", id);
  if (error) throw error;
}
