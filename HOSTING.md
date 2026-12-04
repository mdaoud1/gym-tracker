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
