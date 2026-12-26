create table if not exists public.mini_apps (
 id uuid primary key default gen_random_uuid(),
 developer_id uuid not null references public.profiles(id) on delete cascade,
 name text not null check (char_length(name) between 2 and 60),
 slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,59}$'),
 description text not null check (char_length(description) between 20 and 500),
 category text not null check (category in ('tools','education','business','games','community','other')),
 app_url text not null check (app_url ~ '^https://'),
 icon_url text check (icon_url is null or icon_url ~ '^https://'),
 status text not null default 'pending' check (status in ('pending','published','rejected','paused')),
 review_note text, created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(), approved_at timestamptz
);
create index if not exists mini_apps_status_created_idx on public.mini_apps(status,created_at desc);
create index if not exists mini_apps_developer_idx on public.mini_apps(developer_id,created_at desc);
create table if not exists public.mini_app_installs (
 user_id uuid not null references public.profiles(id) on delete cascade,
 app_id uuid not null references public.mini_apps(id) on delete cascade,
 installed_at timestamptz not null default now(), primary key(user_id,app_id)
);
create index if not exists mini_app_installs_app_idx on public.mini_app_installs(app_id);
alter table public.mini_apps enable row level security;
alter table public.mini_app_installs enable row level security;
drop policy if exists "published mini apps and own submissions are visible" on public.mini_apps;
create policy "published mini apps and own submissions are visible" on public.mini_apps for select to authenticated using (status='published' or developer_id=(select auth.uid()));
drop policy if exists "users submit mini apps for review" on public.mini_apps;
create policy "users submit mini apps for review" on public.mini_apps for insert to authenticated with check (developer_id=(select auth.uid()) and status='pending');
drop policy if exists "developers edit their unapproved submissions" on public.mini_apps;
create policy "developers edit their unapproved submissions" on public.mini_apps for update to authenticated using (developer_id=(select auth.uid()) and status in ('pending','rejected')) with check (developer_id=(select auth.uid()) and status in ('pending','rejected'));
drop policy if exists "users view own mini app installs" on public.mini_app_installs;
create policy "users view own mini app installs" on public.mini_app_installs for select to authenticated using (user_id=(select auth.uid()));
drop policy if exists "users install published mini apps" on public.mini_app_installs;
create policy "users install published mini apps" on public.mini_app_installs for insert to authenticated with check (user_id=(select auth.uid()) and exists(select 1 from public.mini_apps a where a.id=app_id and a.status='published'));
drop policy if exists "users uninstall their mini apps" on public.mini_app_installs;
create policy "users uninstall their mini apps" on public.mini_app_installs for delete to authenticated using (user_id=(select auth.uid()));

-- New public-schema tables require explicit Data API grants on current Supabase projects.
grant select, insert, update on public.mini_apps to authenticated;
grant select, insert, delete on public.mini_app_installs to authenticated;
