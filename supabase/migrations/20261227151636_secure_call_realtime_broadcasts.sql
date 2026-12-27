drop policy if exists "call participants can receive broadcasts" on realtime.messages;
drop policy if exists "call participants can send broadcasts" on realtime.messages;

create policy "call participants can receive broadcasts"
on realtime.messages
for select
to authenticated
using (
  extension = 'broadcast'
  and exists (
    select 1 from public.conversations c
    where realtime.topic() = 'call:' || c.id::text
      and ((select auth.uid()) = c.user_one or (select auth.uid()) = c.user_two)
  )
);

create policy "call participants can send broadcasts"
on realtime.messages
for insert
to authenticated
with check (
  extension = 'broadcast'
  and exists (
    select 1 from public.conversations c
    where realtime.topic() = 'call:' || c.id::text
      and ((select auth.uid()) = c.user_one or (select auth.uid()) = c.user_two)
  )
);
