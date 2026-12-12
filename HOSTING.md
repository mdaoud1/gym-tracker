# Hosting & Deploy (Vercel)

Read only when doing deploy work. Vercel free tier; HTTPS is required for the PWA install.

## Setup
1. Push the code to a GitHub repo.
2. Import the repo into Vercel. Framework preset: Vite. Output dir: `dist`.
3. Env vars (Vercel project settings + `.env.local`):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY` (public/publishable key only; never the service role key in the frontend)
4. Add `vercel.json` rewriting all routes to `/index.html` so client-side routes work on refresh.
5. Supabase → Auth → URL Configuration: set Site URL to the Vercel production URL; add it and the preview URL pattern to Redirect URLs.
6. Install on iPhone: open the production URL in Safari → Share → Add to Home Screen.

## Ongoing
- Push to `main` = production deploy. Other branches = preview URLs.
- Schema changes: apply new `supabase/migrations` to the Supabase project before deploying code that depends on them.
- Optional later: custom domain in Vercel.

## Log
Record deploy-related changes or gotchas here as they happen.

- 2026-12-12 — First production deploy.
  - Production URL: `https://gym-tracker-ruddy-tau.vercel.app` (public). The team-scoped aliases (`gym-tracker-mohammad-7a8d.vercel.app`, `gym-tracker-git-main-…`) and every per-deploy URL sit behind Vercel Deployment Protection (302 to Vercel login): never hand those out.
  - Vercel: preset Vite, output `dist`, Node 22; env vars `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` only, for Production and Preview.
  - Supabase Auth URL Configuration: Site URL = production URL; Redirect URLs = `https://gym-tracker-ruddy-tau.vercel.app/**` and `https://gym-tracker-*-mohammad-7a8d.vercel.app/**`. Sign-up disabled, email autoconfirm on (checked via `/auth/v1/settings`).
  - Gotcha: deploys are BLOCKED ("account configuration") when the commit author email isn't one Vercel can tie to the owner. Commits must use the owner's GitHub-verified email (repo-local `git config user.email`).
  - Gotcha: Supabase free tier pauses a project after ~7 days without activity; the app then fails to sign in or load. Restore it from the Supabase dashboard (data is kept), and use the app at least weekly.
  - Deep links: refreshing a non-root path serves the app (rewrite in `vercel.json`), checked with a 200 on `/some/deep/path`.
- 2026-12-12 — Email (self-serve passwords).
  - Custom SMTP (Auth → Emails → SMTP Settings): Gmail with an app password. Host `smtp.gmail.com`, port 465, username and sender = the owner's Gmail address, sender name "Gym Tracker". The app password lives only in Supabase and the owner's Google account.
  - Gotcha: Supabase only lets you edit email templates once custom SMTP is set. Without it, emails use the default link, which the app ignores (it opens whatever session is already stored).
  - Templates: `supabase/templates/invite.html` (Invite user) and `recovery.html` (Reset Password), pasted into Auth → Emails → Templates; the subject line is in each file's first-line comment. Links go to `{{ .SiteURL }}/?token_hash=…&type=invite|recovery`.
  - Gmail caps sending at roughly 500 emails a day; Supabase also limits auth emails per hour (Auth → Rate Limits).

