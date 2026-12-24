-- DANY SOCIAL DATABASE SCHEMA
-- PostgreSQL / Supabase
-- Initial schema

create extension if not exists pgcrypto;

-- 1. USER PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  display_name text,
  language text default 'fa',
  avatar_url text,
  bio text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 2. POSTS
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 3. COMMENTS
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);

-- 4. LIKES
create table if not exists public.likes (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz default now(),
  unique(post_id,user_id)
);

-- 5. FOLLOWS
create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz default now(),
  primary key(follower_id,following_id),
  constraint follows_no_self_follow check(follower_id <> following_id)
);

-- 6. NOTIFICATIONS
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  type text not null,
  post_id uuid references public.posts(id) on delete cascade,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- INDEXES
create index if not exists posts_user_id_idx
on public.posts(user_id);

create index if not exists posts_created_at_idx
on public.posts(created_at desc);

create index if not exists comments_post_id_idx
on public.comments(post_id);

create index if not exists likes_post_id_idx
on public.likes(post_id);

create index if not exists follows_following_id_idx
on public.follows(following_id);

create index if not exists notifications_recipient_id_idx
on public.notifications(recipient_id);

-- ROW LEVEL SECURITY
alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.likes enable row level security;
alter table public.follows enable row level security;
alter table public.notifications enable row level security;

-- PROFILES POLICIES
create policy "Profiles are viewable by everyone"
on public.profiles for select
using (true);

create policy "Users can insert own profile"
on public.profiles for insert
with check (auth.uid() = id);

create policy "Users can update own profile"
on public.profiles for update
using (auth.uid() = id)
with check (auth.uid() = id);

-- POSTS POLICIES
create policy "Posts are viewable by everyone"
on public.posts for select
using (true);

create policy "Users can create own posts"
on public.posts for insert
with check (auth.uid() = user_id);

create policy "Users can update own posts"
on public.posts for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can delete own posts"
on public.posts for delete
using (auth.uid() = user_id);

-- COMMENTS POLICIES
create policy "Comments are viewable by everyone"
on public.comments for select
using (true);

create policy "Users can create comments"
on public.comments for insert
with check (auth.uid() = user_id);

create policy "Users can delete own comments"
on public.comments for delete
using (auth.uid() = user_id);

-- LIKES POLICIES
create policy "Likes are viewable by everyone"
on public.likes for select
using (true);

create policy "Users can add own likes"
on public.likes for insert
with check (auth.uid() = user_id);

create policy "Users can remove own likes"
on public.likes for delete
using (auth.uid() = user_id);

-- FOLLOWS POLICIES
create policy "Follows are viewable by everyone"
on public.follows for select
using (true);

create policy "Users can follow"
on public.follows for insert
with check (auth.uid() = follower_id);

create policy "Users can unfollow"
on public.follows for delete
using (auth.uid() = follower_id);

-- NOTIFICATIONS POLICIES
create policy "Users can view own notifications"
on public.notifications for select
using (auth.uid() = recipient_id);

create policy "Users can update own notifications"
on public.notifications for update
using (auth.uid() = recipient_id)
with check (auth.uid() = recipient_id);

