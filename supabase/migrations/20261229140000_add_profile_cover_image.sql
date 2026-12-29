-- Add an optional profile cover image URL.
-- Safe to apply when the production column was already added manually.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS cover_image_url text;
