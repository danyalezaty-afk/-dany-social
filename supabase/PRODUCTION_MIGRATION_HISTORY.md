# Production Supabase migration history

> Read-only record of migration versions reported by the live Supabase project on 2026-12-28. This is not a set of migration SQL files and must not be replayed.

The production project reports 45 applied migrations. Only a subset of their SQL source files is present in this GitHub repository. Missing SQL must not be guessed or recreated from names.

## Applied versions

- `20261225195451` — `dany_social_security_and_notification_fix`
- `20261225195512` — `dany_social_initial_schema_alignment`
- `20261225195533` — `dany_social_auth_and_notification_triggers`
- `20261225223755` — `add_secure_livekit_call_rooms`
- `20261225223802` — `fix_call_room_rls_membership_policies`
- `20261225223933` — `tighten_trigger_function_permissions_and_indexes`
- `20261226090824` — `add_voice_comments`
- `20261226161905` — `add_private_direct_messages`
- `20261226161917` — `secure_direct_message_participants`
- `20261226161922` — `enable_realtime_for_direct_messages`
- `20261226163245` — `add_social_activity_notifications`
- `20261226175054` — `add_user_safety_blocks_and_reports`
- `20261226175343` — `secure_admin_moderation_panel`
- `20261226191359` — `add_private_message_read_receipts`
- `20261226204457` — `add_dany_mini_apps_marketplace`
- `20261226204536` — `add_mini_app_admin_review`
- `20261226213804` — `add_marketplace_order_notifications`
- `20261226213846` — `fix_marketplace_order_insert_policy`
- `20261226222424` — `add_licensed_exchange_marketplace`
- `20261226222432` — `harden_exchange_marketplace_rls`
- `20261226222713` — `add_exchange_company_manager_admin_workflow`
- `20261226222728` — `protect_exchange_employee_request_identity`
- `20261226223732` — `restrict_exchange_market_to_verified_traders`
- `20261226224145` — `separate_exchange_trader_accounts_and_union_licenses`
- `20261226224156` — `allow_union_licensed_traders_to_publish_offers`
- `20261226224216` — `exchange_trader_manager_review_access`
- `20261226224235` — `admin_manage_exchange_union_licenses`
- `20261226224240` — `allow_dany_admin_to_manage_union_license_records`
- `20261226224318` — `secure_manager_account_approval_and_admin_review`
- `20261226224401` — `require_active_license_for_exchange_trader_access`
- `20261227012711` — `audit_exchange_status_changes`
- `20261227012717` — `lock_down_exchange_audit_trigger`
- `20261227012851` — `admin_read_exchange_audit_logs`
- `20261227083030` — `add_exchange_market_foundation`
- `20261227083107` — `secure_exchange_transactions_and_closures`
- `20261227083205` — `protect_exchange_office_verification`
- `20261227083230` — `refine_exchange_market_rls_policies`
- `20261227083256` — `add_exchange_news_interactions`
- `20261227084657` — `dany_market_annual_office_fees`
- `20261227084726` — `dany_market_fee_audit_events`
- `20261227092740` — `restore_dany_market_read_permissions`
- `20261227114840` — `add_private_chat_attachments`
- `20261227130158` — `add_story_interactions`
- `20261227151636` — `secure_call_realtime_broadcasts`
- `20261228100525` — `20261228130000_enforce_profile_visibility`

## Safe workflow

- Production schema and data are authoritative.
- New changes must be committed as additive SQL migrations under `supabase/migrations/` and applied once to the existing project.
- Never run a full reset or replay this list against production.