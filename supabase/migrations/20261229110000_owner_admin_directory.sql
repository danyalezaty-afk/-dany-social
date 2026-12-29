begin;

create schema if not exists private;

alter table public.admin_users
  add column if not exists role text not null default 'moderator';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.admin_users'::regclass
      and conname = 'admin_users_role_check'
  ) then
    alter table public.admin_users
      add constraint admin_users_role_check
      check (role in ('owner','admin','moderator'));
  end if;
end $$;

do $$
declare owner_id uuid;
begin
  select u.id into owner_id
  from auth.users u
  where lower(u.email) = lower('danyalezaty@gmail.com')
  limit 1;

  if owner_id is null then
    raise exception 'Owner account danyalezaty@gmail.com was not found';
  end if;

  update public.admin_users
     set role = 'moderator'
   where role = 'owner' and user_id <> owner_id;

  insert into public.admin_users (user_id, role)
  values (owner_id, 'owner')
  on conflict (user_id) do update set role = 'owner';
end $$;

create unique index if not exists admin_users_single_owner_idx
  on public.admin_users ((role))
  where role = 'owner';

alter table public.admin_users enable row level security;
drop policy if exists "admin_users_read_own_role" on public.admin_users;
create policy "admin_users_read_own_role"
  on public.admin_users for select
  to authenticated
  using ((select auth.uid()) = user_id);
grant select on public.admin_users to authenticated;

create or replace function public.is_dany_owner()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users a
    where a.user_id = (select auth.uid()) and a.role = 'owner'
  );
$$;

create or replace function public.is_dany_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select public.is_dany_owner();
$$;

revoke all on function public.is_dany_owner() from public;
revoke all on function public.is_dany_owner() from anon;
grant execute on function public.is_dany_owner() to authenticated;
revoke all on function public.is_dany_admin() from public;
revoke all on function public.is_dany_admin() from anon;
grant execute on function public.is_dany_admin() to authenticated;

create or replace function private.admin_list_users(
  p_search text default null,
  p_limit integer default 50,
  p_offset integer default 0
)
returns table (
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  profile_visibility text,
  created_at timestamptz,
  last_seen_at timestamptz,
  is_online boolean,
  is_suspended boolean,
  posts_count bigint,
  reports_received bigint,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_dany_owner() then
    raise exception 'OWNER_ACCESS_REQUIRED' using errcode = '42501';
  end if;

  return query
  with matching as (
    select
      p.id as user_id,
      p.username,
      p.display_name,
      p.avatar_url,
      p.profile_visibility,
      p.created_at,
      (select max(ps.last_seen_at)
         from public.user_presence_sessions ps
        where ps.user_id = p.id and ps.is_visible = true) as last_seen_at,
      coalesce(au.banned_until > now(), false) as is_suspended,
      (select count(*) from public.posts po where po.user_id = p.id) as posts_count,
      (select count(*) from public.user_reports ur where ur.reported_id = p.id) as reports_received
    from public.profiles p
    join auth.users au on au.id = p.id
    where p_search is null
       or length(trim(p_search)) = 0
       or p.username ilike '%' || trim(p_search) || '%'
       or p.display_name ilike '%' || trim(p_search) || '%'
  ),
  counted as (
    select matching.*, count(*) over() as total_count
    from matching
  )
  select
    c.user_id, c.username, c.display_name, c.avatar_url, c.profile_visibility,
    c.created_at, c.last_seen_at,
    (c.last_seen_at is not null and c.last_seen_at > now() - interval '2 minutes') as is_online,
    c.is_suspended, c.posts_count, c.reports_received, c.total_count
  from counted c
  order by c.created_at desc
  limit least(greatest(coalesce(p_limit, 50), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

revoke all on function private.admin_list_users(text, integer, integer) from public;
revoke all on function private.admin_list_users(text, integer, integer) from anon;
grant usage on schema private to authenticated;
grant execute on function private.admin_list_users(text, integer, integer) to authenticated;

create or replace function public.admin_list_users(
  p_search text default null,
  p_limit integer default 50,
  p_offset integer default 0
)
returns table (
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  profile_visibility text,
  created_at timestamptz,
  last_seen_at timestamptz,
  is_online boolean,
  is_suspended boolean,
  posts_count bigint,
  reports_received bigint,
  total_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select * from private.admin_list_users(p_search, p_limit, p_offset);
$$;

revoke all on function public.admin_list_users(text, integer, integer) from public;
revoke all on function public.admin_list_users(text, integer, integer) from anon;
grant execute on function public.admin_list_users(text, integer, integer) to authenticated;

commit;