-- Dany Social marketplace and currency-rate foundation.
-- Additive migration: preserves existing social tables and data.

create table if not exists public.marketplace_products (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 2 and 120),
  description text not null default '' check (char_length(description) <= 3000),
  price numeric(14,2) not null check (price > 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  image_url text,
  status text not null default 'active' check (status in ('active','sold','hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists marketplace_products_status_created_idx
  on public.marketplace_products(status, created_at desc);
create index if not exists marketplace_products_seller_idx
  on public.marketplace_products(seller_id, created_at desc);

create table if not exists public.marketplace_orders (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.marketplace_products(id) on delete restrict,
  buyer_id uuid not null references public.profiles(id) on delete restrict,
  seller_id uuid not null references public.profiles(id) on delete restrict,
  quantity integer not null default 1 check (quantity between 1 and 10000),
  agreed_price numeric(14,2) not null check (agreed_price > 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'requested' check (status in ('requested','accepted','rejected','cancelled','completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint marketplace_orders_not_self check (buyer_id <> seller_id)
);

create index if not exists marketplace_orders_buyer_created_idx
  on public.marketplace_orders(buyer_id, created_at desc);
create index if not exists marketplace_orders_seller_created_idx
  on public.marketplace_orders(seller_id, created_at desc);

create table if not exists public.exchange_rates (
  id uuid primary key default gen_random_uuid(),
  base_currency text not null check (base_currency ~ '^[A-Z]{3}$'),
  quote_currency text not null check (quote_currency ~ '^[A-Z]{3}$'),
  rate numeric(20,8) not null check (rate > 0),
  source text not null check (char_length(trim(source)) between 2 and 160),
  updated_at timestamptz not null default now(),
  unique(base_currency, quote_currency),
  constraint exchange_rates_distinct_currencies check (base_currency <> quote_currency)
);

create index if not exists exchange_rates_pair_idx
  on public.exchange_rates(base_currency, quote_currency);

alter table public.marketplace_products enable row level security;
alter table public.marketplace_orders enable row level security;
alter table public.exchange_rates enable row level security;

drop policy if exists "active products are public and sellers see their own" on public.marketplace_products;
create policy "active products are public and sellers see their own"
  on public.marketplace_products for select to anon, authenticated
  using (status = 'active' or seller_id = (select auth.uid()));

drop policy if exists "users create products as themselves" on public.marketplace_products;
create policy "users create products as themselves"
  on public.marketplace_products for insert to authenticated
  with check (seller_id = (select auth.uid()) and status = 'active');

drop policy if exists "sellers update their products" on public.marketplace_products;
create policy "sellers update their products"
  on public.marketplace_products for update to authenticated
  using (seller_id = (select auth.uid()))
  with check (seller_id = (select auth.uid()));

drop policy if exists "sellers delete their products" on public.marketplace_products;
create policy "sellers delete their products"
  on public.marketplace_products for delete to authenticated
  using (seller_id = (select auth.uid()));

drop policy if exists "buyers and sellers view related orders" on public.marketplace_orders;
create policy "buyers and sellers view related orders"
  on public.marketplace_orders for select to authenticated
  using (buyer_id = (select auth.uid()) or seller_id = (select auth.uid()));

drop policy if exists "buyers create orders for active products" on public.marketplace_orders;
create policy "buyers create orders for active products"
  on public.marketplace_orders for insert to authenticated
  with check (
    buyer_id = (select auth.uid())
    and exists (
      select 1 from public.marketplace_products p
      where p.id = product_id and p.seller_id = seller_id
        and p.status = 'active' and p.seller_id <> (select auth.uid())
    )
  );

drop policy if exists "exchange rates are readable" on public.exchange_rates;
create policy "exchange rates are readable"
  on public.exchange_rates for select to anon, authenticated
  using (true);

drop policy if exists "admins manage exchange rates" on public.exchange_rates;
create policy "admins manage exchange rates"
  on public.exchange_rates for all to authenticated
  using (coalesce(public.is_dany_admin(), false))
  with check (coalesce(public.is_dany_admin(), false));

grant select on public.marketplace_products to anon, authenticated;
grant insert, update, delete on public.marketplace_products to authenticated;
grant select, insert on public.marketplace_orders to authenticated;
grant select on public.exchange_rates to anon, authenticated;
grant insert, update, delete on public.exchange_rates to authenticated;
