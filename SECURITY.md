# Dany Social Security Policy

## Supported versions

Security fixes are applied to the current `main` branch. Older downloaded APKs and copies of the static site may not contain later security fixes; use the latest release/build.

## Current security baseline

- Authentication is provided by Supabase Auth. The browser clients use the PKCE authorization flow, persistent sessions, and automatic token refresh.
- The browser contains only the Supabase publishable key. Never put a Supabase `service_role` key, database password, LiveKit API secret, Firebase service-account private key, or any other server secret in `index.html`, Android assets, or public GitHub files.
- The repository schema enables Row Level Security (RLS) on profiles, posts, comments, likes, follows, and notifications. The policies in `supabase-schema.sql` are the intended baseline; the deployed Supabase project's live policies must still be checked in its dashboard.
- HTTPS is required for the hosted app and for camera/microphone access.
- The existing call feature uses LiveKit/WebRTC. Transport encryption (DTLS-SRTP) is not the same as end-to-end encryption. Do not claim that calls or chat are E2EE unless a separate E2EE design has been implemented and independently tested.
- The current GitHub Pages frontend cannot issue HttpOnly cookies or run Express middleware. Supabase's browser session storage is therefore not an HttpOnly-cookie session. Do not describe it as one.
- Helmet.js, server-side rate limiting, server-side secret storage, and server-side authorization require a separately hosted backend; they are not provided by GitHub Pages.
- Real deposits, withdrawals, wallet transfers, escrow, or commission settlement are not implemented by the static wallet page. Do not treat displayed zero balances as real accounts.

## Required practices for future backend work

1. Keep all privileged keys and secrets in the backend host's secret manager, never in client code or Git.
2. Validate identity and authorization on every server request; never trust a user ID, price, balance, role, or commission sent by the browser.
3. Use PostgreSQL transactions, row-level locks where appropriate, constraints, and idempotency keys for any future permitted financial ledger. Do not implement money movement using in-memory balances.
4. Use parameterized SQL and validate all user-controlled input. Escape output for its exact HTML/JavaScript context; HTML escaping alone is not sufficient for values embedded in inline event-handler JavaScript.
5. Use Argon2id or bcrypt only when the application itself is responsible for password storage. When using Supabase Auth, let Supabase manage password hashing and never store or log raw passwords.
6. Enable and test MFA for sensitive accounts before any sensitive operation is offered.
7. Use TLS/HTTPS, restrictive CORS, security headers, rate limits, audit logs, and dependency updates on any separately hosted backend.
8. Treat E2EE as a separate feature requiring key management, device recovery, and independent security review.

## Reporting a vulnerability

Please do not publish exploitable details, credentials, tokens, or private keys in public issues. Use the repository's GitHub Security tab / private vulnerability reporting when available. Include the affected file or endpoint, reproduction steps, and impact, but redact personal data and secrets.
