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

-- Investments the user tracks on the Investing page.
create table if not exists public.investments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  kind text not null default 'other',
  currency text not null default 'KWD' check (currency ~ '^[A-Z]{3}$'),
  invested_cents bigint not null check (invested_cents >= 0),
  current_cents bigint not null check (current_cents >= 0),
  target_cents bigint not null default 0 check (target_cents >= 0),
  link text not null default '' check (char_length(link) <= 500),
  started_on date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists investments_user_idx on public.investments (user_id, currency);

alter table public.investments enable row level security;

drop policy if exists "investments_owner" on public.investments;
create policy "investments_owner" on public.investments
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Media bucket: each user can only read, upload and delete files in their own folder (named by user id).
create policy "media_owner_select" on storage.objects for select to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "media_owner_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "media_owner_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

-- Receipt photos: a PUBLIC bucket (anyone with the link can view), but uploads and
-- deletes are limited to each user's own folder.
insert into storage.buckets (id, name, public) values ('receipts', 'receipts', true)
  on conflict (id) do update set public = true;

create policy "receipts_owner_select" on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "receipts_owner_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "receipts_owner_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);

-- Optional receipt link on each transaction; receipts bucket: images only, 5 MB, no deletes.
alter table public.transactions add column if not exists receipt_url text
  check (receipt_url is null or char_length(receipt_url) <= 500);
drop policy if exists "receipts_owner_delete" on storage.objects;
update storage.buckets set file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif','image/avif']
  where id = 'receipts';

-- Barcode number read from the receipt (optional).
alter table public.transactions add column if not exists receipt_barcode text
  check (receipt_barcode is null or char_length(receipt_barcode) <= 64);
