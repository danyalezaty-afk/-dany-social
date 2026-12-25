create table if not exists public.call_rooms (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.call_room_members (
  room_id uuid not null references public.call_rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
create index if not exists call_room_members_user_id_idx on public.call_room_members(user_id);
alter table public.call_rooms enable row level security;
alter table public.call_room_members enable row level security;
drop policy if exists "members and creators can view call rooms" on public.call_rooms;
create policy "members and creators can view call rooms" on public.call_rooms
for select to authenticated using (
  created_by = (select auth.uid()) or exists (
    select 1 from public.call_room_members m
    where m.room_id = call_rooms.id and m.user_id = (select auth.uid())
  )
);
drop policy if exists "users create own call rooms" on public.call_rooms;
create policy "users create own call rooms" on public.call_rooms
for insert to authenticated with check (created_by = (select auth.uid()));
drop policy if exists "users can view own call membership" on public.call_room_members;
create policy "users can view own call membership" on public.call_room_members
for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "room creator can add members" on public.call_room_members;
create policy "room creator can add members" on public.call_room_members
for insert to authenticated with check (exists (
  select 1 from public.call_rooms r
  where r.id = call_room_members.room_id and r.created_by = (select auth.uid())
));
