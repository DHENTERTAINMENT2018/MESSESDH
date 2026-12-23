# D.H Entertainment — Secure Messenger

Browser-only messaging starter for `messages.dhentertainment.co.uk`, using React, Cloudflare Workers and Supabase. Users sign in with email + password; phone authentication is not used. Passwords must be at least 12 characters.

## Security status — read before using
This is a functional starter/prototype, **not an independently audited production secure messenger**. It uses browser Web Crypto (ECDH P-256 and AES-256-GCM) to encrypt message bodies before upload, and stores private-key material encrypted with a password-derived key. It does not yet implement robust public-key identity verification, signed key changes, multi-device key sync, secure recovery, forward secrecy/Double Ratchet, or formal protocol review. Public-key substitution is a significant remaining risk. Do not use for highly sensitive communications until reviewed by a qualified security engineer. If a user forgets their password, their existing private key cannot be recovered by this prototype.

## 1. Create Supabase project
1. Create a project at https://supabase.com/dashboard.
2. Open SQL Editor and run `supabase/schema.sql`.
3. In Authentication settings, enable Email provider and do not enable phone login.
4. Disable public sign-ups because this is intended to be an admin-provisioned internal system.
5. Copy Project URL and publishable key (and a secret key for the server) from Project Settings → API.

## 2. Create the owner account
1. In Supabase → Authentication → Users → Add user, create the owner with the intended owner email and a unique password of at least 12 characters. Confirm the account if prompted.
2. In SQL Editor run the following after replacing the placeholder with the exact email:

```sql
update public.profiles set role='admin' where lower(email)=lower('OWNER_EMAIL_HERE');
```

3. Check exactly one row was updated. This is the initial admin. Do not share the password. The first login creates the local encryption identity.

## 3. Run locally
Copy `.env.example` to `.env` and `.dev.vars.example` to `.dev.vars`, then fill in both.

```bash
npm install
npm run preview   # full app, including user creation
npm run dev       # faster UI work; user creation is not available
```

The secret key bypasses all database security. Never prefix it with `VITE_`, commit it, or put it in browser code.

## 4. Push to GitHub
Create a **private** repository and push this folder to it. `.gitignore` keeps `.env` and `.dev.vars` out.

## 5. Deploy to Cloudflare
1. In the Cloudflare dashboard open Workers & Pages, create an application and import the GitHub repository.
2. Name the Worker `dh-secure-messenger` (it must match `name` in `wrangler.jsonc`).
3. Build command `npm run build`; deploy command `npx wrangler deploy`.
4. Under the **build** variables, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
5. Under the Worker's **Settings → Variables and Secrets**, add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` as type **Secret**.
6. Retry the build. Rebuild whenever you change a `VITE_` value.

## 6. Custom domain
In the Worker's Settings → Domains & Routes, add `messages.dhentertainment.co.uk`. The domain's DNS must be managed by Cloudflare. If you are moving DNS to Cloudflare, check that your MX and other email records were copied before switching nameservers. Remove any old `messages` record that points to Netlify.

## 7. Add users
Sign in as the admin. The sidebar's Admin section creates users through the Worker (`/api/create-user`). Enter the user's email and a password of at least 12 characters, then share the credentials privately.

## Test before real use
- Owner signs in and has `role='admin'`.
- Admin can create another account; normal user receives 403 from create-user function.
- Both users sign in and see one another.
- Direct conversation and real-time message delivery work.
- Supabase message rows contain ciphertext, not message text.
- Non-participant cannot read another conversation's messages.
- HTTPS works on custom domain and business email DNS still works.

## Production work still required
Add verified user identity/key fingerprints and key-change warnings; password change and recovery with safe key migration; admin disable/delete and audit logs; rate limiting; a reviewed secure protocol (prefer a vetted Signal-protocol implementation rather than inventing one); and independent SQL/RLS and cryptographic security review.

## Password policy
The application and account-provisioning function reject passwords shorter than 12 characters. Also set the minimum password length to 12 in Supabase Authentication password settings so dashboard-created accounts follow the same policy. The email address is the sign-in username; there is no phone-number login.
