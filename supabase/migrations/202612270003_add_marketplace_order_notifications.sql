alter table public.notifications
  add column if not exists order_id uuid references public.marketplace_orders(id) on delete cascade;

grant insert (recipient_id, actor_id, type, order_id) on public.notifications to authenticated;
grant update (status) on public.marketplace_orders to authenticated;

drop policy if exists "buyers create orders for active products" on public.marketplace_orders;
create policy "buyers create orders for active products"
on public.marketplace_orders
for insert to authenticated
with check (
  buyer_id = (select auth.uid())
  and status = 'requested'
  and exists (
    select 1
    from public.marketplace_products p
    where p.id = product_id
      and p.seller_id = seller_id
      and p.status = 'active'
      and p.seller_id <> (select auth.uid())
  )
);

drop policy if exists "sellers update requested orders" on public.marketplace_orders;
create policy "sellers update requested orders"
on public.marketplace_orders
for update to authenticated
using (
  seller_id = (select auth.uid())
  and status = 'requested'
)
with check (
  seller_id = (select auth.uid())
  and status in ('accepted', 'rejected')
);

drop policy if exists "marketplace order notifications insert" on public.notifications;
create policy "marketplace order notifications insert"
on public.notifications
for insert to authenticated
with check (
  actor_id = (select auth.uid())
  and order_id is not null
  and (
    (
      type = 'market_order_requested'
      and exists (
        select 1 from public.marketplace_orders o
        where o.id = order_id
          and o.buyer_id = (select auth.uid())
          and o.seller_id = recipient_id
          and o.status = 'requested'
      )
    )
    or
    (
      type = 'market_order_accepted'
      and exists (
        select 1 from public.marketplace_orders o
        where o.id = order_id
          and o.seller_id = (select auth.uid())
          and o.buyer_id = recipient_id
          and o.status = 'accepted'
      )
    )
    or
    (
      type = 'market_order_rejected'
      and exists (
        select 1 from public.marketplace_orders o
        where o.id = order_id
          and o.seller_id = (select auth.uid())
          and o.buyer_id = recipient_id
          and o.status = 'rejected'
      )
    )
  )
);
