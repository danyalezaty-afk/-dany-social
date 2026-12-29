-- Community invitations, role-safe private membership, and Realtime feeds.
create table if not exists public.social_community_invites (
 id uuid primary key default gen_random_uuid(),
 community_id uuid not null references public.social_communities(id) on delete cascade,
 invited_user_id uuid not null references public.profiles(id) on delete cascade,
 invited_by uuid not null references public.profiles(id) on delete cascade,
 status text not null default 'pending' check(status in ('pending','accepted','declined','revoked')),
 created_at timestamptz not null default now(),
 responded_at timestamptz,
 check(invited_user_id <> invited_by)
);
create unique index if not exists social_community_invites_pending_unique
 on public.social_community_invites(community_id,invited_user_id) where status='pending';
create index if not exists social_community_invites_inbox_idx
 on public.social_community_invites(invited_user_id,created_at desc) where status='pending';
alter table public.social_community_invites enable row level security;
drop policy if exists social_community_invites_read on public.social_community_invites;
create policy social_community_invites_read on public.social_community_invites for select to authenticated
 using(invited_user_id=(select auth.uid()) or (select private.has_social_community_role(community_id,array['owner','admin']::text[])));
drop policy if exists social_community_invites_create on public.social_community_invites;
create policy social_community_invites_create on public.social_community_invites for insert to authenticated
 with check(invited_by=(select auth.uid()) and invited_user_id<>(select auth.uid()) and (select private.has_social_community_role(community_id,array['owner','admin']::text[])));
drop policy if exists social_community_invites_respond on public.social_community_invites;
create policy social_community_invites_respond on public.social_community_invites for update to authenticated
 using(invited_user_id=(select auth.uid()) and status='pending')
 with check(invited_user_id=(select auth.uid()) and status in ('accepted','declined'));
drop policy if exists social_community_invites_revoke on public.social_community_invites;
create policy social_community_invites_revoke on public.social_community_invites for delete to authenticated
 using((select private.has_social_community_role(community_id,array['owner','admin']::text[])));
create or replace function private.invite_social_community_member(p_community_id uuid,p_username text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_actor uuid := (select auth.uid()); v_target uuid; v_invite uuid;
begin
 if v_actor is null then raise exception 'AUTH_REQUIRED'; end if;
 if not (select private.has_social_community_role(p_community_id,array['owner','admin']::text[])) then raise exception 'COMMUNITY_ADMIN_REQUIRED'; end if;
 select p.id into v_target from public.profiles p where lower(p.username)=lower(trim(p_username)) limit 1;
 if v_target is null then raise exception 'USER_NOT_FOUND'; end if;
 if v_target=v_actor then raise exception 'CANNOT_INVITE_SELF'; end if;
 if exists(select 1 from public.social_community_members m where m.community_id=p_community_id and m.user_id=v_target and m.status='active') then raise exception 'ALREADY_MEMBER'; end if;
 insert into public.social_community_invites(community_id,invited_user_id,invited_by) values(p_community_id,v_target,v_actor)
 on conflict (community_id,invited_user_id) where status='pending' do update set invited_by=excluded.invited_by,created_at=now()
 returning id into v_invite;
 return v_invite;
end;
$$;
revoke all on function private.invite_social_community_member(uuid,text) from public,anon;
grant execute on function private.invite_social_community_member(uuid,text) to authenticated;
create or replace function public.invite_social_community_member(p_community_id uuid,p_username text)
returns uuid language sql security invoker set search_path=''
as $$ select private.invite_social_community_member(p_community_id,p_username); $$;
revoke all on function public.invite_social_community_member(uuid,text) from public,anon;
grant execute on function public.invite_social_community_member(uuid,text) to authenticated;
create or replace function private.add_social_community_invited_member()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if new.status='accepted' and old.status='pending' then
  insert into public.social_community_members(community_id,user_id,role,status)
  values(new.community_id,new.invited_user_id,'member','active')
  on conflict(community_id,user_id) do update set status='active';
  new.responded_at := now();
 elsif new.status='declined' and old.status='pending' then
  new.responded_at := now();
 end if;
 return new;
end;
$$;
revoke all on function private.add_social_community_invited_member() from public,anon,authenticated;
drop trigger if exists social_community_invite_accept_member on public.social_community_invites;
create trigger social_community_invite_accept_member before update of status on public.social_community_invites
 for each row execute function private.add_social_community_invited_member();
grant select,insert,update,delete on public.social_community_invites to authenticated;
do $$
begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='social_community_messages') then alter publication supabase_realtime add table public.social_community_messages; end if;
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='social_channel_posts') then alter publication supabase_realtime add table public.social_channel_posts; end if;
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='social_community_members') then alter publication supabase_realtime add table public.social_community_members; end if;
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='social_community_invites') then alter publication supabase_realtime add table public.social_community_invites; end if;
end $$;
