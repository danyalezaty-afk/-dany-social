-- Additive Dany Social groups and channels schema.
-- Existing tables and rows are not modified.
create table if not exists public.social_communities (
 id uuid primary key default gen_random_uuid(),
 creator_id uuid not null references public.profiles(id) on delete cascade,
 name text not null check(char_length(trim(name)) between 2 and 80),
 description text not null default '' check(char_length(description)<=1000),
 kind text not null check(kind in ('group','channel')),
 visibility text not null default 'public' check(visibility in ('public','private')),
 join_policy text not null default 'open' check(join_policy in ('open','approval','invite')),
 avatar_url text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.social_community_members (
 community_id uuid not null references public.social_communities(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 role text not null default 'member' check(role in ('owner','admin','moderator','editor','member')),
 status text not null default 'active' check(status in ('active','pending','banned')),
 joined_at timestamptz not null default now(), primary key(community_id,user_id)
);
create table if not exists public.social_community_messages (
 id uuid primary key default gen_random_uuid(),
 community_id uuid not null references public.social_communities(id) on delete cascade,
 sender_id uuid not null references public.profiles(id) on delete cascade,
 content text not null default '' check(char_length(content)<=5000),
 media_url text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check(char_length(trim(content))>0 or media_url is not null)
);
create table if not exists public.social_channel_posts (
 id uuid primary key default gen_random_uuid(),
 community_id uuid not null references public.social_communities(id) on delete cascade,
 author_id uuid not null references public.profiles(id) on delete cascade,
 content text not null default '' check(char_length(content)<=5000),
 media_url text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check(char_length(trim(content))>0 or media_url is not null)
);
create index if not exists social_communities_kind_created_idx on public.social_communities(kind,created_at desc);
create index if not exists social_community_members_user_idx on public.social_community_members(user_id,joined_at desc);
create index if not exists social_community_messages_feed_idx on public.social_community_messages(community_id,created_at desc);
create index if not exists social_channel_posts_feed_idx on public.social_channel_posts(community_id,created_at desc);

create or replace function private.is_social_community_member(p_community_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$ select exists(select 1 from public.social_community_members m where m.community_id=p_community_id and m.user_id=(select auth.uid()) and m.status='active'); $$;
create or replace function private.has_social_community_role(p_community_id uuid,p_roles text[])
returns boolean language sql stable security definer set search_path=''
as $$ select exists(select 1 from public.social_community_members m where m.community_id=p_community_id and m.user_id=(select auth.uid()) and m.status='active' and m.role=any(p_roles)); $$;
create or replace function private.add_social_community_owner()
returns trigger language plpgsql security definer set search_path=''
as $$ begin insert into public.social_community_members(community_id,user_id,role,status) values(new.id,new.creator_id,'owner','active') on conflict(community_id,user_id) do nothing; return new; end; $$;
drop trigger if exists social_community_add_owner on public.social_communities;
create trigger social_community_add_owner after insert on public.social_communities for each row execute function private.add_social_community_owner();

alter table public.social_communities enable row level security;
alter table public.social_community_members enable row level security;
alter table public.social_community_messages enable row level security;
alter table public.social_channel_posts enable row level security;

drop policy if exists social_communities_read on public.social_communities;
create policy social_communities_read on public.social_communities for select to authenticated using(visibility='public' or creator_id=(select auth.uid()) or (select private.is_social_community_member(id)));
drop policy if exists social_communities_create on public.social_communities;
create policy social_communities_create on public.social_communities for insert to authenticated with check(creator_id=(select auth.uid()));
drop policy if exists social_communities_update on public.social_communities;
create policy social_communities_update on public.social_communities for update to authenticated using((select private.has_social_community_role(id,array['owner','admin']::text[]))) with check((select private.has_social_community_role(id,array['owner','admin']::text[])));
drop policy if exists social_communities_delete on public.social_communities;
create policy social_communities_delete on public.social_communities for delete to authenticated using((select private.has_social_community_role(id,array['owner']::text[])));

drop policy if exists social_community_members_read on public.social_community_members;
create policy social_community_members_read on public.social_community_members for select to authenticated using(user_id=(select auth.uid()) or (select private.has_social_community_role(community_id,array['owner','admin','moderator']::text[])) or exists(select 1 from public.social_communities c where c.id=community_id and c.visibility='public'));
drop policy if exists social_community_members_join on public.social_community_members;
create policy social_community_members_join on public.social_community_members for insert to authenticated with check(user_id=(select auth.uid()) and role='member' and status in ('active','pending') and exists(select 1 from public.social_communities c where c.id=community_id and c.visibility='public' and c.join_policy in ('open','approval')));
drop policy if exists social_community_members_manage on public.social_community_members;
create policy social_community_members_manage on public.social_community_members for update to authenticated using((select private.has_social_community_role(community_id,array['owner','admin']::text[]))) with check((select private.has_social_community_role(community_id,array['owner','admin']::text[])) and role<>'owner');
drop policy if exists social_community_members_leave on public.social_community_members;
create policy social_community_members_leave on public.social_community_members for delete to authenticated using((user_id=(select auth.uid()) and role<>'owner') or ((select private.has_social_community_role(community_id,array['owner','admin']::text[])) and role<>'owner'));

drop policy if exists social_community_messages_read on public.social_community_messages;
create policy social_community_messages_read on public.social_community_messages for select to authenticated using((select private.is_social_community_member(community_id)));
drop policy if exists social_community_messages_send on public.social_community_messages;
create policy social_community_messages_send on public.social_community_messages for insert to authenticated with check(sender_id=(select auth.uid()) and (select private.is_social_community_member(community_id)) and exists(select 1 from public.social_communities c where c.id=community_id and c.kind='group'));
drop policy if exists social_community_messages_edit on public.social_community_messages;
create policy social_community_messages_edit on public.social_community_messages for update to authenticated using(sender_id=(select auth.uid())) with check(sender_id=(select auth.uid()));
drop policy if exists social_community_messages_delete on public.social_community_messages;
create policy social_community_messages_delete on public.social_community_messages for delete to authenticated using(sender_id=(select auth.uid()) or (select private.has_social_community_role(community_id,array['owner','admin','moderator']::text[])));

drop policy if exists social_channel_posts_read on public.social_channel_posts;
create policy social_channel_posts_read on public.social_channel_posts for select to authenticated using(exists(select 1 from public.social_communities c where c.id=community_id and c.kind='channel' and (c.visibility='public' or (select private.is_social_community_member(c.id)))));
drop policy if exists social_channel_posts_publish on public.social_channel_posts;
create policy social_channel_posts_publish on public.social_channel_posts for insert to authenticated with check(author_id=(select auth.uid()) and (select private.has_social_community_role(community_id,array['owner','admin','editor']::text[])) and exists(select 1 from public.social_communities c where c.id=community_id and c.kind='channel'));
drop policy if exists social_channel_posts_edit on public.social_channel_posts;
create policy social_channel_posts_edit on public.social_channel_posts for update to authenticated using(author_id=(select auth.uid()) or (select private.has_social_community_role(community_id,array['owner','admin']::text[]))) with check(author_id=(select auth.uid()) or (select private.has_social_community_role(community_id,array['owner','admin']::text[])));
drop policy if exists social_channel_posts_delete on public.social_channel_posts;
create policy social_channel_posts_delete on public.social_channel_posts for delete to authenticated using(author_id=(select auth.uid()) or (select private.has_social_community_role(community_id,array['owner','admin']::text[])));

grant usage on schema private to authenticated;
revoke all on function private.is_social_community_member(uuid) from public,anon;
revoke all on function private.has_social_community_role(uuid,text[]) from public,anon;
grant execute on function private.is_social_community_member(uuid) to authenticated;
grant execute on function private.has_social_community_role(uuid,text[]) to authenticated;
revoke all on function private.add_social_community_owner() from public,anon,authenticated;
grant select,insert,update,delete on public.social_communities,public.social_community_members,public.social_community_messages,public.social_channel_posts to authenticated;
