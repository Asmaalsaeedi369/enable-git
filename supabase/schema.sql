-- Budget Tracker schema. Run once in the Supabase SQL editor (or via `supabase db push`).
-- Every row belongs to one signed-in user; row-level security keeps users apart.
-- Amounts are whole minor units of `currency` (fils for KWD, cents for USD, yen for JPY).

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type text not null check (type in ('income', 'expense')),
  amount_cents integer not null check (amount_cents > 0),
  currency text not null default 'KWD' check (currency ~ '^[A-Z]{3}$'),
  category text not null,
  note text not null default '' check (char_length(note) <= 120),
  date date not null,
  created_at timestamptz not null default now()
);

create table if not exists public.budgets (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  currency text not null default 'KWD' check (currency ~ '^[A-Z]{3}$'),
  category text not null,
  limit_cents integer not null check (limit_cents > 0),
  primary key (user_id, currency, category)
);

create index if not exists transactions_user_date_idx on public.transactions (user_id, date desc);
create index if not exists transactions_user_currency_date_idx on public.transactions (user_id, currency, date desc);

alter table public.transactions enable row level security;
alter table public.budgets enable row level security;

drop policy if exists "transactions_owner" on public.transactions;
create policy "transactions_owner" on public.transactions
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "budgets_owner" on public.budgets;
create policy "budgets_owner" on public.budgets
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Custom categories the user adds from the "Other" box.
create table if not exists public.categories (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('income', 'expense')),
  name text not null check (char_length(name) between 1 and 40),
  created_at timestamptz not null default now(),
  primary key (user_id, kind, name)
);

alter table public.categories enable row level security;

drop policy if exists "categories_owner" on public.categories;
create policy "categories_owner" on public.categories
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
