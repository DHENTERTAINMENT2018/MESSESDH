# Deployment

Production hosting is configured through Cloudflare Pages project `dh-messenger`.

- Build: `npm run build`
- Output: `dist`
- Production branch: `fix/username-signup-security`
- Live site: `https://nsmessages.co.uk` (the old address, `messages.dhentertainment.co.uk`, sends people there)

The production branch is what members see. `main` is **not** deployed, and is behind it: start new work from the production branch.

Database changes are in `supabase/migrations`. Apply them before pushing the app that needs them. Edge Functions are deployed separately, with JWT verification off (each checks the sign-in itself).
