# D.H Entertainment — Secure Messenger

React/Vite messenger hosted on Cloudflare Workers, with Supabase Authentication, Postgres and Realtime. Members can create an account using a username and password, discover other members by username, and start direct chats. Phone login is not used.

## Security status

This is a working prototype, **not an independently audited production secure messenger**. It encrypts message bodies in the browser using Web Crypto (ECDH P-256 and AES-256-GCM), and encrypts the private-key backup with a password-derived key. It does not yet implement independently verified identity fingerprints, signed key changes, multi-device sync, secure recovery, forward secrecy/Double Ratchet, or a reviewed protocol. Public-key substitution remains a serious risk. Do not use it for highly sensitive communications until an independent security review is complete. A forgotten password cannot recover an existing private key.

## Existing project setup

The live Supabase project already has the base tables from `supabase/schema.sql`. The username and security migration is in:

`supabase/migrations/202612270001_username_directory_security.sql`

That migration has been applied to the connected project. For a fresh project, run `supabase/schema.sql` first, then apply the migration.

The deployed Supabase Edge Function `username-signup` creates accounts using a reserved internal email alias derived from the chosen username. The alias is not shown in the member directory. The function confirms the account server-side, validates usernames/passwords, and uses a database-backed signup rate limit. The browser never receives the service-role key.

## Username rules

- 3–24 characters.
- Lowercase letters, numbers and underscores.
- Usernames are unique, case-insensitively.
- Passwords must be at least 12 characters.
- Users can sign in with their username; existing email-based accounts can still sign in using their email address.
- The public directory exposes usernames and public profile/key fields, not email addresses.

## Local development

1. Copy `.env.example` to `.env`.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Install and run:

```bash
npm install
npm run dev
```

The username-signup function is deployed to the connected Supabase project. Its CORS allowlist currently includes `https://messages.dhentertainment.co.uk` and `http://localhost:5173`.

## Cloudflare deployment

The deployed Worker discovered in the Cloudflare account is named `messesdh`; `wrangler.jsonc` is configured to target that name and the custom domain `messages.dhentertainment.co.uk`.

- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`
- Build variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
- Worker secrets for the legacy admin provisioning endpoint: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (set as secrets, never commit them or use a `VITE_` prefix).

The Supabase Edge Function handles public username signup; it does not depend on the Worker's service-role secret. The existing Worker admin endpoint still needs those secrets if the admin-only email provisioning panel is used.

## Database security

- RLS is enabled on all application tables.
- The public member directory omits email addresses.
- Profile role, email and username are protected from client-side edits.
- Private-key backups are owner-only.
- Conversation and message policies restrict access to participants.
- Signup attempt data is private and only the service role can access it.
- Foreign-key indexes and auth-policy initplan optimisations have been added.

Enable Supabase's leaked-password protection in Authentication → Password Security when available. It remains disabled in the connected project's current security advisories.

## Test checklist

- Create a new account with a unique username and a 12+ character password.
- Sign in using the username.
- Confirm the new user appears in the directory without an email address.
- Create a direct conversation and exchange messages between two accounts.
- Verify message rows contain ciphertext, not plaintext.
- Verify a non-participant cannot read the conversation.
- Verify duplicate usernames and repeated signup attempts are rejected.
- Confirm the custom domain serves the frontend over HTTPS.

## Still outstanding

The Cloudflare account currently has a Worker named `messesdh`, but its deployed source is still the dashboard template ("Hello world"), it has no asset bindings, its workers.dev URL is disabled, and no custom domain is attached. The repository's Wrangler configuration now targets that existing Worker and declares the custom domain, but a build and deployment are still required before the site will work there. Do not point users at the domain until that deployment has been completed and verified.

The current cryptographic design still needs identity verification, key-change warnings, secure recovery, multi-device support, forward secrecy and independent review. This work improves account and database security but does not make the messenger equivalent to Signal.
