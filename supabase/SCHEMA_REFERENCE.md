# Dany Social — live Supabase schema reference

> Read-only reference generated from the connected production Supabase project on 2026-12-29. Documentation only; do not execute this file.

## Source of truth

- Supabase project: `clnnvujgthwuprbisrpn` (ACTIVE_HEALTHY, PostgreSQL 17).
- The live database currently contains 47 tables in `public`; names and columns below were read directly from Supabase table metadata.
- The connected project reports 48 applied migrations. The repository's migration folder is only a partial record of the live migration history.
- Do not reset, replay, or recreate the production schema from this repository. The live database is authoritative; future DDL must be additive and preserve existing data.

## Core social tables

- `profiles`: id, username, display_name, language, avatar_url, cover_image_url, bio, created_at, updated_at, profile_visibility.
- `posts`: id, user_id, content, media_url, created_at, updated_at.
- `likes`: user_id, post_id, created_at (composite primary key: user_id + post_id).
- `follows`: follower_id, following_id, created_at (composite primary key: follower_id + following_id).
- `comments`: id, post_id, user_id, content, created_at, audio_url.
- `notifications`: id, recipient_id, actor_id, type, post_id, is_read, created_at, order_id.
- `stories`: id, user_id, media_path, media_type, caption, created_at, expires_at.
- `story_interactions`: id, story_id, user_id, kind, content, created_at.
- `social_communities`: id, creator_id, name, description, kind (`group`/`channel`), visibility, join_policy, avatar_url, created_at, updated_at.
- `social_community_members`: community_id, user_id, role (`owner`/`admin`/`moderator`/`editor`/`member`), status (`active`/`pending`/`banned`), joined_at.
- `social_community_messages`: id, community_id, sender_id, content, media_url, created_at, updated_at.
- `social_channel_posts`: id, community_id, author_id, content, media_url, created_at, updated_at.
- `social_communities`: id (uuid, PK); creator_id (uuid); name (text); description (text); kind (text); visibility (text); join_policy (text); avatar_url (text nullable); created_at; updated_at.
- `social_community_members`: community_id (uuid, PK); user_id (uuid, PK); role (text); status (text); joined_at.
- `social_community_messages`: id (uuid, PK); community_id (uuid); sender_id (uuid); content (text); media_url (text nullable); created_at; updated_at.
- `social_channel_posts`: id (uuid, PK); community_id (uuid); author_id (uuid); content (text); media_url (text nullable); created_at; updated_at.

## Messaging and calling

- `conversations`: id, created_by, created_at, user_one, user_two.
- `conversation_members`: conversation_id, user_id, joined_at.
- `messages`: id, conversation_id, sender_id, content, created_at, read_at, message_type, attachment_path, attachment_name, attachment_mime, attachment_size, first_played_at, delete_after.
- `call_rooms`: id, created_by, created_at.
- `call_room_members`: room_id, user_id, created_at.
- `device_push_tokens`: id, user_id, token, platform, created_at, updated_at.
- Voice messages in private chats start a five-minute expiry on the recipient's first playback; a scheduled Edge Function deletes the Storage object and message row. The public `mark_audio_message_played(uuid)` RPC is SECURITY INVOKER and delegates to a guarded SECURITY DEFINER implementation in the non-exposed `private` schema; only the other conversation participant can start that timer. The active one-to-one WebRTC path uses Supabase Realtime signaling and authorizes via `conversations.user_one/user_two`. `call_rooms` is a separate legacy schema and is not the current one-to-one call path.


## Groups and channels

- Groups support member-only text messaging; channels support public/private publishing feeds.
- Community creation automatically inserts the creator as the `owner` through a database trigger.
- Public communities can be discovered by authenticated users. Private communities are visible only to their creator and members.
- Membership, group messages, and channel publishing are protected by RLS. Only owners/admins manage community metadata and membership; owners/admins/editors publish channel posts.
- Membership helper functions live in the non-exposed `private` schema and use `auth.uid()`; the browser never receives privileged credentials.

## All live public tables and columns

- `profiles`: id (uuid, PK); username (text); display_name (text); language (text); avatar_url (text nullable); cover_image_url (text nullable); bio (text nullable); created_at (timestamp with time zone); updated_at (timestamp with time zone); profile_visibility (text).
- `posts`: id (uuid, PK); user_id (uuid); content (text); media_url (text nullable); created_at (timestamp with time zone); updated_at (timestamp with time zone).
- `likes`: user_id (uuid, PK); post_id (uuid, PK); created_at (timestamp with time zone).
- `follows`: follower_id (uuid, PK); following_id (uuid, PK); created_at (timestamp with time zone).
- `comments`: id (uuid, PK); post_id (uuid); user_id (uuid); content (text); created_at (timestamp with time zone); audio_url (text nullable).
- `notifications`: id (uuid, PK); recipient_id (uuid); actor_id (uuid nullable); type (text); post_id (uuid nullable); is_read (boolean); created_at (timestamp with time zone); order_id (uuid nullable).
- `call_rooms`: id (uuid, PK); created_by (uuid); created_at (timestamp with time zone).
- `call_room_members`: room_id (uuid, PK); user_id (uuid, PK); created_at (timestamp with time zone).
- `conversations`: id (uuid, PK); created_by (uuid); created_at (timestamp with time zone); user_one (uuid); user_two (uuid).
- `conversation_members`: conversation_id (uuid, PK); user_id (uuid, PK); joined_at (timestamp with time zone).
- `messages`: id (uuid, PK); conversation_id (uuid); sender_id (uuid); content (text); created_at (timestamp with time zone); read_at (timestamp with time zone nullable); message_type (text); attachment_path (text nullable); attachment_name (text nullable); attachment_mime (text nullable); attachment_size (bigint nullable); first_played_at (timestamp with time zone nullable); delete_after (timestamp with time zone nullable).
- `saved_posts`: user_id (uuid, PK); post_id (uuid, PK); created_at (timestamp with time zone).
- `user_blocks`: blocker_id (uuid, PK); blocked_id (uuid, PK); created_at (timestamp with time zone).
- `user_reports`: id (uuid, PK); reporter_id (uuid); reported_id (uuid); reason (text); status (text); created_at (timestamp with time zone).
- `admin_users`: user_id (uuid, PK); created_at (timestamp with time zone); role (text: owner/admin/moderator).
- `admin_audit_logs`: id (uuid, PK); actor_id (uuid); action (text); target_user_id (uuid nullable); target_post_id (uuid nullable); details (jsonb); created_at (timestamp with time zone).
- `mini_apps`: id (uuid, PK); developer_id (uuid); name (text); slug (text); description (text); category (text); app_url (text); icon_url (text nullable); status (text); review_note (text nullable); created_at (timestamp with time zone); updated_at (timestamp with time zone); approved_at (timestamp with time zone nullable).
- `mini_app_installs`: user_id (uuid, PK); app_id (uuid, PK); installed_at (timestamp with time zone).
- `marketplace_products`: id (uuid, PK); seller_id (uuid); title (text); description (text); price (numeric); currency (text); image_url (text nullable); status (text); created_at (timestamp with time zone); updated_at (timestamp with time zone).
- `marketplace_orders`: id (uuid, PK); product_id (uuid); buyer_id (uuid); seller_id (uuid); quantity (integer); agreed_price (numeric); currency (text); status (text); created_at (timestamp with time zone); updated_at (timestamp with time zone).
- `exchange_rates`: id (uuid, PK); base_currency (text); quote_currency (text); rate (numeric); source (text); updated_at (timestamp with time zone).
- `exchange_companies`: id (uuid, PK); legal_name (text); license_number (text); province (text); status (text); license_document_url (text nullable); verified_at (timestamp with time zone nullable); verified_by (uuid nullable); created_at (timestamp with time zone); updated_at (timestamp with time zone).
- `exchange_company_members`: company_id (uuid, PK); user_id (uuid, PK); member_role (text); status (text); staff_reference (text nullable); approved_by (uuid nullable); approved_at (timestamp with time zone nullable); created_at (timestamp with time zone).
- `exchange_employee_requests`: id (uuid, PK); company_id (uuid); user_id (uuid); staff_reference (text); status (text); reviewed_by (uuid nullable); reviewed_at (timestamp with time zone nullable); created_at (timestamp with time zone).
- `exchange_offers`: id (uuid, PK); company_id (uuid nullable); created_by (uuid); province (text); side (text); base_currency (text); quote_currency (text); amount (numeric); rate (numeric); note (text nullable); status (text); expires_at (timestamp with time zone nullable); created_at (timestamp with time zone); updated_at (timestamp with time zone); union_license_id (uuid nullable).
- `exchange_union_licenses`: id (uuid, PK); union_name (text); license_number (text); province (text); reviewer_user_id (uuid); status (text); license_document_url (text nullable); verified_at (timestamp with time zone nullable); verified_by (uuid nullable); created_at (timestamp with time zone); updated_at (timestamp with time zone).
- `exchange_trader_accounts`: id (uuid, PK); auth_user_id (uuid); full_name (text); phone (text); license_type (text); company_id (uuid nullable); union_license_id (uuid nullable); staff_reference (text nullable); license_document_url (text nullable); status (text); reviewed_by (uuid nullable); reviewed_at (timestamp with time zone nullable); created_at (timestamp with time zone); updated_at (timestamp with time zone).
- `exchange_offices`: id (uuid, PK); owner_id (uuid); office_name (text); province (text); district (text); verification_status (text); created_at (timestamp with time zone); updated_at (timestamp with time zone).
- `exchange_office_details`: id (uuid, PK); office_id (uuid); field_key (text); field_value (text); visibility (text); updated_at (timestamp with time zone).
- `exchange_office_bank_accounts`: id (uuid, PK); office_id (uuid); bank_name (text); account_holder (text); account_number (text); is_active (boolean); created_at (timestamp with time zone).
- `exchange_office_relationships`: id (uuid, PK); from_office_id (uuid); to_office_id (uuid); requested_by (uuid); status (text); created_at (timestamp with time zone); updated_at (timestamp with time zone).
- `exchange_transactions`: id (uuid, PK); sender_office_id (uuid); recipient_office_id (uuid); created_by (uuid); from_currency (text); from_amount (numeric); to_currency (text); agreed_rate (numeric); to_amount (numeric); trade_date (date); payment_method (text); sender_bank_name (text nullable); sender_account_last4 (text nullable); recipient_bank_name (text nullable); recipient_account_last4 (text nullable); payment_reference (text nullable); receipt_url (text nullable); status (text); sender_confirmed_at (timestamp with time zone nullable); recipient_confirmed_at (timestamp with time zone nullable); visibility (text); created_at (timestamp with time zone); updated_at (timestamp with time zone).
- `exchange_market_closures`: id (uuid, PK); title (text); reason (text); scope (text); scope_value (text nullable); starts_at (timestamp with time zone); ends_at (timestamp with time zone); is_active (boolean); created_by (uuid); created_at (timestamp with time zone).
- `exchange_market_news`: id (uuid, PK); office_id (uuid nullable); author_id (uuid); title (text); body (text); related_transaction_id (uuid nullable); visibility (text); status (text); created_at (timestamp with time zone); updated_at (timestamp with time zone).
- `exchange_transaction_events`: id (uuid, PK); transaction_id (uuid); office_id (uuid); actor_id (uuid); event_type (text); note (text); created_at (timestamp with time zone).
- `exchange_market_news_likes`: news_id (uuid, PK); user_id (uuid, PK); created_at (timestamp with time zone).
- `exchange_market_news_comments`: id (uuid, PK); news_id (uuid); user_id (uuid); content (text); audio_url (text nullable); created_at (timestamp with time zone).
- `exchange_market_settings`: id (boolean, PK); annual_fee_afn (integer); first_year_free (boolean); manager_phone (text); bank_name (text nullable); bank_account_holder (text nullable); bank_account_number (text nullable); bank_details_note (text); updated_by (uuid nullable); updated_at (timestamp with time zone).
- `exchange_office_fees`: office_id (uuid, PK); annual_fee_afn (integer); first_year_free (boolean); exempt (boolean); exemption_reason (text); next_due_date (timestamp with time zone nullable); last_paid_at (timestamp with time zone nullable); last_paid_amount_afn (integer nullable); payment_reference (text); admin_note (text); updated_by (uuid nullable); updated_at (timestamp with time zone).
- `exchange_office_fee_payments`: id (uuid, PK); office_id (uuid); amount_afn (integer); paid_at (timestamp with time zone); payment_method (text); payment_reference (text); recorded_by (uuid); note (text); created_at (timestamp with time zone).
- `exchange_office_fee_events`: id (uuid, PK); office_id (uuid); actor_id (uuid); event_type (text); old_value (jsonb); new_value (jsonb); note (text); created_at (timestamp with time zone).
- `dany_poetry`: id (uuid, PK); author (text); title (text); content (text); source_note (text); created_at (timestamp with time zone).
- `dany_library_entries`: id (uuid, PK); user_id (uuid); title (text); content (text); entry_type (text); created_at (timestamp with time zone); updated_at (timestamp with time zone).
- `stories`: id (uuid, PK); user_id (uuid); media_path (text); media_type (text); caption (text); created_at (timestamp with time zone); expires_at (timestamp with time zone).
- `story_interactions`: id (uuid, PK); story_id (uuid); user_id (uuid); kind (text); content (text); created_at (timestamp with time zone).
- `device_push_tokens`: id (uuid, PK); user_id (uuid); token (text); platform (text); created_at (timestamp with time zone); updated_at (timestamp with time zone).
- `user_presence_sessions`: session_id (text, PK); user_id (uuid); last_seen_at (timestamp with time zone); is_visible (boolean); updated_at (timestamp with time zone).

## Storage buckets

- `avatars`: public; limit 5 MB; MIME types: image/jpeg, image/png, image/webp.
- `dany-stories`: public; limit 20 MB; MIME types: image/jpeg, image/png, image/webp, image/gif, video/mp4, video/webm.
- `exchange-licenses`: private; limit 5 MB; MIME types: application/pdf, image/jpeg, image/png.
- `messages-media`: private; limit 20 MB; MIME types: image/jpeg, image/png, image/webp, image/gif, video/mp4, video/webm, audio/webm, audio/mp4, audio/ogg, audio/mpeg, audio/wav, application/pdf, text/plain, application/msword, application/vnd.openxmlformats-officedocument.wordprocessingml.document, application/vnd.ms-excel, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-powerpoint, application/vnd.openxmlformats-officedocument.presentationml.presentation.
- `posts-media`: public; limit 10 MB; MIME types: image/jpeg, image/png, image/webp, video/mp4, video/webm, audio/webm, audio/mp4, audio/ogg.

## Known security boundary

- `messages-media` and `exchange-licenses` are private buckets with authenticated access policies.
- `posts-media`, `dany-stories`, and `avatars` are public buckets. `posts-media` and `avatars` enforce authenticated owner-folder writes; the client stores objects under `<auth.uid()>/...`. RLS protects database rows, but an already-public media URL may still be reachable by anyone who has it. Full private-media support requires signed-URL handling and a coordinated storage migration; this snapshot does not change bucket visibility.
- Like, comment, and follow notifications are generated by database triggers.

## Verification

- RLS is enabled on all listed public tables.
- `user_presence_sessions` is published to Supabase Realtime and protected by owner-only writes plus visibility-aware reads.
- `admin_users.role` assigns the single `owner` role to the verified Dany Social owner account. Owner directory access is guarded by `is_dany_owner()` and `private.admin_list_users()`.
- Active Edge Functions include `livekit-token`, `send-call-push`, `refresh-exchange-rates`, and `admin-user-control`, and `cleanup-expired-voice-messages`.
- Refresh this snapshot from the live project after future schema changes.

## Remaining Supabase security-advisor warnings (2026-12-28)

The live Supabase advisor reported no critical findings. It did report these warnings:

- **Auth settings:** leaked-password protection is disabled, and email OTP expiry is longer than the recommended one-hour limit. These are Auth configuration settings, not database migrations. They were not changed automatically because the available Supabase connection does not expose Auth configuration updates. In the Supabase Dashboard, open **Authentication → Settings → Security**, enable leaked-password protection, and set email OTP expiry to 3600 seconds or less.
- **SECURITY DEFINER RPCs:** nine exposed functions trigger a generic advisor warning. The reviewed admin functions contain explicit administrator checks; the application also depends on authenticated eligibility-checked RPCs. Do not blanket-revoke EXECUTE without reviewing each caller and role, or existing admin/review workflows may break.
- **Multiple permissive policies:** the advisor reports policy overlaps on several exchange/marketplace tables, mini-app review, posts deletion, and reports. Some are intentional combinations of owner/admin or reviewer access. They should be consolidated only with role-by-role regression tests.

These are transparent remaining review items, not claims that the dashboard settings have already been changed.


## Community invitations and realtime (2026-12-29)

- `social_community_invites`: private community invitations addressed to a profile, with pending/accepted/declined/revoked states. Invite creation is restricted to community owners and admins; recipients can respond to their own pending invitations only.
- `private.invite_social_community_member(uuid,text)` resolves a username and creates or refreshes a pending invite after verifying the caller's active owner/admin membership. The authenticated RPC wrapper is `public.invite_social_community_member(uuid,text)`.
- Accepting an invitation adds the recipient as an active member through a database trigger. Existing community membership and community rows remain intact.
- `social_community_messages`, `social_channel_posts`, `social_community_members`, and `social_community_invites` are included in `supabase_realtime`; row visibility remains governed by their RLS policies.
- Community image/video uploads reuse the existing public `posts-media` bucket and owner-folder upload policy, with paths under `<auth.uid()>/communities/<community-id>/`. The client validates image/jpeg, image/png, image/webp, video/mp4, and video/webm up to 10 MB.
