# Dany Social

A bilingual social networking application for Android and Web, backed by the existing Supabase project.

## Main features

- Supabase authentication and user profiles
- Persian and English interface
- Posts, media uploads, likes, comments, follows, stories and notifications
- Private one-to-one messaging with attachments
- One-to-one audio/video calls through LiveKit
- Android APK builds with GitHub Actions
- GitHub Pages web deployment

## Android APK

1. Open the [GitHub Actions](https://github.com/danyalezaty-afk/-dany-social/actions) page.
2. Select **Dany Social Android APK**.
3. Open the latest successful run and download the `Dany-Social-Android-debug` artifact.

The workflow builds a debug APK. A release-signed APK requires a separate signing setup.

## Supabase source of truth

The production Supabase database already contains the project's tables and data. Do not recreate the database from the historical root-level `supabase-schema.sql` file.

- [Live schema reference](supabase/SCHEMA_REFERENCE.md)
- [Production migration history](supabase/PRODUCTION_MIGRATION_HISTORY.md)
- New additive migrations: `supabase/migrations/`
- The live Supabase project is authoritative; the repository migration directory is a partial record of production migrations.
- Do not reset or replay the migration directory against the existing production database.

## Local checks

```bash
npm install
npm test
npm run build
```

The smoke test checks inline JavaScript syntax, required app integrations, absence of server-only Supabase keys in browser code, and the privacy migration.

## Security notes

- Never put Supabase service-role keys, LiveKit API secrets, or Firebase service-account private keys in browser files or Git.
- Keep Edge Function credentials in Supabase Function secrets.
- `messages-media` and `exchange-licenses` are private buckets.
- `posts-media`, `dany-stories`, and `avatars` are public buckets. RLS can protect database rows, but already-public media URLs remain accessible to anyone who has them. Private media requires signed-URL support and a coordinated storage migration.

## Project status

Active development. Successful CI builds do not replace real-device testing of sign-in, uploads, messaging, notifications, and calls.
