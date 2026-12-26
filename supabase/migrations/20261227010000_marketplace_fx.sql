-- Dany Social marketplace + read-only FX rates
-- Safe first phase: listings and order requests only; no custody, payments, or currency transfers.
-- Existing profiles table is reused; this migration does not recreate existing social tables.

create table if not exists public.marketplace_products (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 2 and 120),
  description text not null default '' check (char_length(description) <= 3000),
  category text not null default 'other',
  price numeric(14,2) not null check (price > 0),
  currency char(3) not null default 'AFN',
  image_url text,
  status text not null default 'pending'
    check (status in ('pending','active','rejected','sold','paused')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists marketplace_products_browse_idx
  on public.marketplace_products(status, created_at desc);
create index if not exists marketplace_products_seller_idx
  on public.marketplace_products(seller_id, created_at desc);

create table if not exists public.marketplace_orders (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.marketplace_products(id) on delete restrict,
  buyer_id uuid not null references public.profiles(id) on delete restrict,
  seller_id uuid not null references public.profiles(id) on delete restrict,
  quantity integer not null default 1 check (quantity between 1 and 1000),
  unit_price numeric(14,2) not null check (unit_price > 0),
  currency char(3) not null default 'AFN',
  note text not null default '' check (char_length(note) <= 1000),
  status text not null default 'requested'
    check (status in ('requested','accepted','rejected','completed','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint marketplace_orders_distinct_parties check (buyer_id <> seller_id)
);

create index if not exists marketplace_orders_buyer_idx
  on public.marketplace_orders(buyer_id, created_at desc);
create index if not exists marketplace_orders_seller_idx
  on public.marketplace_orders(seller_id, created_at desc);

-- Published indicative rates only. These rows are not executable exchange offers.
create table if not exists public.fx_rates (
  id uuid primary key default gen_random_uuid(),
  base_currency char(3) not null,
  quote_currency char(3) not null,
  rate numeric(20,8) not null check (rate > 0),
  source text not null default 'admin',
  effective_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint fx_rates_pair_not_equal check (base_currency <> quote_currency)
);

create index if not exists fx_rates_latest_idx
  on public.fx_rates(base_currency, quote_currency, effective_at desc);

alter table public.marketplace_products enable row level security;
alter table public.marketplace_orders enable row level security;
alter table public.fx_rates enable row level security;

drop policy if exists "Anyone can view active marketplace products" on public.marketplace_products;
create policy "Anyone can view active marketplace products"
  on public.marketplace_products for select
  using (status = 'active' or seller_id = auth.uid());

drop policy if exists "Users can create their own marketplace listings" on public.marketplace_products;
create policy "Users can create their own marketplace listings"
  on public.marketplace_products for insert
  to authenticated
  with check (seller_id = auth.uid() and status = 'pending');

drop policy if exists "Sellers can update their own marketplace listings" on public.marketplace_products;
create policy "Sellers can update their own marketplace listings"
  on public.marketplace_products for update
  to authenticated
  using (seller_id = auth.uid())
  with check (seller_id = auth.uid());

drop policy if exists "Order parties can view their own orders" on public.marketplace_orders;
create policy "Order parties can view their own orders"
  on public.marketplace_orders for select
  to authenticated
  using (buyer_id = auth.uid() or seller_id = auth.uid());

drop policy if exists "Buyers can request orders for active products" on public.marketplace_orders;
create policy "Buyers can request orders for active products"
  on public.marketplace_orders for insert
  to authenticated
  with check (
    buyer_id = auth.uid()
    and buyer_id <> seller_id
    and status = 'requested'
    and exists (
      select 1 from public.marketplace_products p
      where p.id = product_id
        and p.seller_id = seller_id
        and p.status = 'active'
        and p.currency = marketplace_orders.currency
        and p.price = marketplace_orders.unit_price
    )
  );

drop policy if exists "FX rates are publicly readable" on public.fx_rates;
create policy "FX rates are publicly readable"
  on public.fx_rates for select
  using (true);

-- FX writes are deliberately not granted to ordinary users.
-- Populate and maintain fx_rates through a trusted admin-only server workflow.
