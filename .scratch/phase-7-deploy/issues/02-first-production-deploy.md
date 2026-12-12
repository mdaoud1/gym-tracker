# 02: First production deploy

**What to build:** The app is live at a stable Vercel HTTPS URL, talking to the hosted Supabase project. Pushes to `main` deploy production; other branches get working preview URLs. Invite emails point at the production URL. See spec stories 1–5, 12, 15–16, 19–23, 28, 37–38 and "Owner-only steps".

**Blocked by:** 01 (Make the repo ready to deploy)

**Status:** done

The agent pauses and lists each owner step, then continues when told it's done.

- [x] Owner approves pushing `main` to GitHub; agent pushes.
- [x] Owner: Vercel imports the repo, preset Vite, output `dist`; `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` set for Production and Preview (nothing else).
- [x] First production build succeeds on Vercel (type check included).
- [x] Owner: Supabase Auth URL Configuration: Site URL = production URL; Redirect URLs = production URL + this project's Vercel preview pattern. Public sign-up confirmed off.
- [x] Desktop smoke test on the production URL: sign in, start a workout, log a set, finish, see it in History, Export my data downloads a file.
- [x] Refreshing on a non-root path loads the app, not a 404.
- [x] `HOSTING.md` log records the production URL, settings chosen, the Supabase free-tier pause gotcha and anything else learned.
