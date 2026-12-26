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
    where p.id = public.marketplace_orders.product_id
      and p.seller_id = public.marketplace_orders.seller_id
      and p.status = 'active'
      and p.seller_id <> (select auth.uid())
  )
);