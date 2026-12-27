# D.H Entertainment — Secure Messenger

React/Vite messenger hosted on Cloudflare Pages, with Supabase Authentication, Postgres and Realtime. Members can create an account using a username and password, discover other members by username, and start direct chats. Phone login is not used.

## Security status

This is a working prototype, **not an independently audited production secure messenger**. It encrypts message bodies in the browser using Web Crypto (ECDH P-256 and AES-256-GCM), and encrypts the private-key backup with a password-derived key. It does not yet implement independently verified identity fingerprints, signed key changes, multi-device sync, secure recovery, forward secrecy/Double Ratchet, or a reviewed protocol. Public-key substitution remains a serious risk. Do not use it for highly sensitive communications until an independent security review is complete. A forgotten password cannot recover an existing private key.

## Username rules

- 3–24 characters.
- Lowercase letters, numbers and underscores.
- Usernames are unique, case-insensitively.
- Passwords must be at least 12 characters.
- Users can sign in with their username; existing email-based accounts can still sign in using their email address.
- The public directory exposes usernames and public profile/key fields, not email addresses.

## Hosting

- Cloudflare Pages project: `dh-messenger`
- Production branch: `fix/username-signup-security`
- Build command: `npm run build`
- Output directory: `dist`
- Build variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
- Custom domain: `https://messages.dhentertainment.co.uk`

The Pages project is connected to the GitHub repository. Commits to the configured production branch trigger builds. The domain is being connected to the Pages project; do not assume HTTPS is ready until Cloudflare reports the domain active and a live HTTP check succeeds.

## Supabase

The username signup Edge Function `username-signup` creates accounts using a reserved internal email alias derived from the chosen username. The alias is not shown in the member directory. The function confirms the account server-side, validates usernames/passwords, and uses a database-backed signup rate limit. The browser never receives the service-role key.

The live database has the username/security migration and the subsequent grants-hardening migrations applied. For a fresh project, apply the base schema first, then all migrations in timestamp order.

## Local development

1. Copy `.env.example` to `.env`.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Run `npm install` and `npm run dev`.

The username-signup function CORS allowlist includes `https://messages.dhentertainment.co.uk` and `http://localhost:5173`.

## Database security

- RLS is enabled on application tables.
- The public member directory omits email addresses.
- Profile role, email and username are protected from client-side edits.
- Private-key backups are owner-only.
- Conversation and message policies restrict access to participants.
- Signup attempt data is private and only the service role can access it.

Supabase's leaked-password protection remains disabled in the connected project's current security advisories; enable it in Authentication → Password Security.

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

The current cryptographic design still needs identity verification, key-change warnings, secure recovery, multi-device support, forward secrecy and independent review. The account and database hardening does not make the messenger equivalent to Signal. Username-only accounts use internal, non-deliverable email aliases, so normal email verification and password-reset delivery are not available yet.

Cloudflare Pages build watch paths include all repository files (`*`).
