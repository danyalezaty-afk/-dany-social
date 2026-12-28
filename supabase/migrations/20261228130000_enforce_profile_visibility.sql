-- Dany Social: enforce profile visibility on social content.
-- Safe RLS-only change: no tables, columns, rows, or storage objects are changed.
-- NOTE: posts-media and dany-stories are currently PUBLIC storage buckets.
-- Database row privacy does not make previously shared public object URLs private.

begin;

drop policy if exists posts_public_read on public.posts;
create policy posts_public_read
on public.posts
for select
to anon, authenticated
using (
  exists (
    select 1
    from public.profiles p
    where p.id = posts.user_id
      and (
        p.profile_visibility = 'public'
        or p.id = (select auth.uid())
        or (
          p.profile_visibility = 'followers'
          and exists (
            select 1
            from public.follows f
            where f.follower_id = (select auth.uid())
              and f.following_id = p.id
          )
        )
      )
  )
);

drop policy if exists comments_public_read on public.comments;
create policy comments_public_read
on public.comments
for select
to anon, authenticated
using (exists (select 1 from public.posts p where p.id = comments.post_id));

drop policy if exists comments_insert_own on public.comments;
create policy comments_insert_own
on public.comments
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.posts p where p.id = comments.post_id)
);

drop policy if exists likes_public_read on public.likes;
create policy likes_public_read
on public.likes
for select
to anon, authenticated
using (exists (select 1 from public.posts p where p.id = likes.post_id));

drop policy if exists likes_insert_own on public.likes;
create policy likes_insert_own
on public.likes
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.posts p where p.id = likes.post_id)
);

drop policy if exists "Stories visible to signed-in users until expiry" on public.stories;
create policy "Stories visible to permitted profile viewers"
on public.stories
for select
to authenticated
using (
  expires_at > now()
  and exists (
    select 1
    from public.profiles p
    where p.id = stories.user_id
      and (
        p.profile_visibility = 'public'
        or p.id = (select auth.uid())
        or (
          p.profile_visibility = 'followers'
          and exists (
            select 1
            from public.follows f
            where f.follower_id = (select auth.uid())
              and f.following_id = p.id
          )
        )
      )
  )
);

drop policy if exists "Story interactions visible to signed-in users" on public.story_interactions;
create policy "Story interactions visible to permitted viewers"
on public.story_interactions
for select
to authenticated
using (exists (select 1 from public.stories s where s.id = story_interactions.story_id));

drop policy if exists "Users add own story interactions" on public.story_interactions;
create policy "Users add own interactions to visible stories"
on public.story_interactions
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.stories s where s.id = story_interactions.story_id)
);

commit;
