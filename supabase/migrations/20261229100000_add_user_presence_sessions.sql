begin;

create table if not exists public.user_presence_sessions (
  session_id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  last_seen_at timestamptz not null default now(),
  is_visible boolean not null default true,
  updated_at timestamptz not null default now(),
  constraint user_presence_session_id_length check (char_length(session_id) between 16 and 128)
);

create index if not exists user_presence_sessions_user_last_seen_idx
  on public.user_presence_sessions (user_id, last_seen_at desc);

alter table public.user_presence_sessions enable row level security;

drop policy if exists "presence_read_authenticated" on public.user_presence_sessions;
create policy "presence_read_authenticated"
  on public.user_presence_sessions for select
  to authenticated
  using (is_visible = true or user_id = (select auth.uid()));

drop policy if exists "presence_insert_own" on public.user_presence_sessions;
create policy "presence_insert_own"
  on public.user_presence_sessions for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "presence_update_own" on public.user_presence_sessions;
create policy "presence_update_own"
  on public.user_presence_sessions for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "presence_delete_own" on public.user_presence_sessions;
create policy "presence_delete_own"
  on public.user_presence_sessions for delete
  to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.user_presence_sessions to authenticated;

do $$
begin
  if exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'user_presence_sessions'
  ) then
    null;
  else
    alter publication supabase_realtime add table public.user_presence_sessions;
  end if;
exception when duplicate_object then
  null;
end $$;

commit;
