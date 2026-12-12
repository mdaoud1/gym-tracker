# Spec: Phase 7 — Deploy to Vercel

Status: ready-for-agent

## Problem Statement

v1 is finished, but it only runs on the owner's laptop. The iPhone reaches it over plain http on home Wi-Fi, so it only works at home, only while the laptop is running `vite --host`, and Safari treats it as an insecure context. Without HTTPS the app can't be properly installed to the home screen as a PWA, the service worker doesn't run, `crypto.randomUUID` is missing, and the export share sheet can't open. At the gym, where the app is actually used, there's nothing to open. Invited people can't use it at all.

## Solution

Deploy the app to Vercel's free tier from the existing GitHub repo, over HTTPS, against the same hosted Supabase project the app already uses:

- A push to `main` deploys production. Other branches get preview URLs.
- Client-side state stays as it is (the app has no URL routes), but every path falls back to `index.html`, so a refresh or an odd deep link never shows a 404.
- The production URL is set as Supabase's Site URL, with the production URL and the preview pattern allowed as redirect URLs. Invite emails then point at the real app, not localhost.
- The owner installs the app from Safari (Share → Add to Home Screen). It opens full screen, signs in once, and from then on works like an app: at the gym, on mobile data, with the laptop off.
- The hand checks left open from phases 5 and 6 are run again on the installed HTTPS app, since that's the setup the app was built for.
- `HOSTING.md` gets a log of what was done and any gotchas.

No app features change, and the schema doesn't change.

## User Stories

### Reaching the app
1. As a lifter, I want the app at a public HTTPS URL, so that I can open it at the gym on mobile data.
2. As a lifter, I want the app to work with my laptop switched off, so that logging doesn't depend on my home setup.
3. As a lifter, I want the production URL to stay the same across deploys, so that my home-screen icon keeps working.
4. As a lifter, I want a refresh, or opening any path on the domain, to load the app and not a 404 page, so that a stray reload never strands me.
5. As a lifter, I want the app served over HTTPS, so that the browser treats it as a secure context and every API the app relies on is available.

### Installing to the home screen
6. As a lifter, I want to add the app to my iPhone home screen from Safari, so that it opens like a native app.
7. As a lifter, I want the installed app to open full screen with no Safari bars, so that the whole screen is used for logging.
8. As a lifter, I want the home-screen icon and name ("Gym") to look right, so that I can find it next to my other apps.
9. As a lifter, I want the launch background and status bar to match the app's dark theme, so that opening it doesn't flash white.
10. As a lifter, I want to sign in once in the installed app and stay signed in after it is killed or the phone restarts, so that logging stays 1–2 taps.
11. As a lifter, I want to be told that the installed app keeps its own sign-in separate from Safari, so that being asked to sign in again after installing doesn't look like a bug.

### Updates
12. As the owner, I want a push to `main` to deploy production automatically, so that shipping a fix needs no extra steps.
13. As the owner, I want the installed app to pick up a new deploy without reinstalling, so that fixes reach my phone on their own.
14. As the owner, I want a new deploy never to lose an in-progress workout, so that updating mid-session is safe.
15. As the owner, I want branches other than `main` to get their own preview URLs, so that I can try a change on my phone before it reaches production.
16. As the owner, I want preview deployments to have the same Supabase settings as production, so that a preview actually works when I open it.
17. As the owner, I want the deploy to fail if the type check fails, so that broken code never reaches production.
18. As the owner, I want the build on Vercel to use the same Node major version and the same locked dependency versions as my machine, so that "works locally" means "works deployed".

### Secrets and backend
19. As the owner, I want only the Supabase URL and the public anon key in the deployed bundle, so that the service role key never leaves my machine.
20. As the owner, I want the Supabase env vars set in Vercel for both production and preview, so that no build ships without a backend.
21. As the owner, I want Supabase's Site URL to be the production URL, so that invite emails link to the deployed app.
22. As the owner, I want the production URL and the preview URL pattern on Supabase's redirect allow-list, so that auth links from any deployment are accepted.
23. As the owner, I want public sign-up to stay off on the hosted project, so that a public URL doesn't let strangers create accounts.
24. As the owner, I want every pending migration confirmed as applied to the hosted project before the first deploy, so that the deployed code never meets an older schema.
25. As the owner, I want a deploy to need no schema change, so that phase 7 carries no database risk.

### Invited users
26. As the owner, I want to invite a friend from the Supabase dashboard and send them the production URL, so that they can install and use the app themselves.
27. As an invited user, I want to sign in on my own iPhone with the account the owner made for me, so that my data is mine and private.

### Checks on the real thing
28. As the owner, I want a short smoke test right after the first deploy (sign in, start a workout, log a set, finish, see it in History), so that I know the deployed app talks to the database.
29. As the owner, I want Export my data to open the iOS share sheet in the installed app, so that I can save the file to Files or AirDrop it.
30. As the owner, I want to know whether a slow export still opens the share sheet or falls back to a download, so that the fallback is confirmed on the real phone.
31. As the owner, I want the phase 6 hand checks repeated in the installed HTTPS app (375 pt layout on every tab, no input zoom, keyboard scroll-into-view, press-dim colours, drag reorder), so that v1 is signed off on the setup it was built for.
32. As the owner, I want chart tap-to-select checked on the installed app, so that the open item from phase 5 is closed.
33. As the owner, I want exercise images from Supabase Storage to load on the deployed app, so that the library looks the same as locally.
34. As the owner, I want the timer to keep correct totals after the installed app is backgrounded, locked or killed, so that timestamp-based timing is confirmed on the real setup.
35. As the owner, I want a workout started on the installed app to resume after the app is swiped away, so that the main reliability promise holds in production.
36. As the owner, I want bad-signal behaviour (sets shown immediately, retried, "not saved" marker) checked once on mobile data or in airplane mode, so that I trust it at the gym.

### Records and docs
37. As the owner, I want `HOSTING.md`'s log to record the production URL, the settings chosen and any gotchas, so that the next deploy or a future me doesn't have to rediscover them.
38. As the owner, I want the steps only I can do (GitHub push approval, Vercel import, env vars, Supabase dashboard settings, installing on the phone) listed clearly, so that I know when the agent is waiting on me.

## Implementation Decisions

### Repo changes (small)
- Add a Vercel config file at the repo root: rewrite every path to `/index.html`. Vercel serves real files first, so hashed assets, the service worker, the web manifest and icons are unaffected by the rewrite.
- Keep the Vercel config minimal: no custom build command (the existing `build` script already runs the type check, then the Vite build), output directory `dist`, framework preset Vite. No extra cache headers unless a check below shows the service worker or `index.html` being cached too long; Vercel's defaults revalidate both.
- Pin the Node major version via `engines` in the package manifest to the one used locally (22). This is metadata, not a dependency.
- The uncommitted `package-lock.json` change in the working tree (dropped `libc` fields) is an artifact of a different npm version. Discard it, so Vercel's `npm ci` uses the committed lockfile with per-platform optional binaries intact.
- No change to the PWA plugin config. It already declares `standalone`, `start_url`/`scope` `/`, the dark theme/background colour, maskable icons and `autoUpdate`. The default navigation fallback to `index.html` stays.
- `.env.example` and the Supabase client are unchanged. The app reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` at build time; those two are the only env vars set in Vercel, for both Production and Preview. `SUPABASE_SERVICE_ROLE_KEY` and the test-account vars are never added to Vercel.

### Owner-only steps (the agent pauses and lists these, doesn't work around them)
1. Approve pushing `main` to GitHub (the agent may push only when asked).
2. In Vercel: import the GitHub repo, confirm preset Vite / output `dist`, add the two env vars for Production and Preview, deploy.
3. In Supabase → Auth → URL Configuration: Site URL = production URL; Redirect URLs = production URL plus the Vercel preview pattern for this project. Confirm public sign-up is still off.
4. On the iPhone: open the production URL in Safari, Add to Home Screen, sign in inside the installed app, run the smoke test and hand checks.

### Schema
- No migrations in this phase. Before the first deploy, confirm the hosted project has every local migration applied (list remote migrations and compare). If anything is pending, stop and ask; a push needs the owner's approval.

### Update behaviour
- `autoUpdate` service worker: a new deploy is fetched in the background and takes over on a later launch. In-progress workouts live in the database and resume from there, so an update mid-session loses nothing. Verify once by deploying a trivial visible change and relaunching the installed app.

### Architecture
- No changes to `src/domain`, `src/data` or `src/ui` are expected. If a hand check finds a bug, fix it in the right layer as a separate small ticket, with tests where the layer has them.

## Testing Decisions

- A good test here checks what the user sees on the deployed app, not config internals. There is no useful unit seam: the work is config and dashboard settings.
- **Seam 1, before pushing: the production build, locally.** `tsc --noEmit`, `vitest run` (unit project), then `npm run build` and `vite preview`. Confirm the build output contains the web manifest, the service worker and the icons, and that the app loads from the preview server. This is the same artifact Vercel will serve.
- **Seam 2, after deploy: the deployed URL, by hand.** A short scripted smoke test (sign in, start workout, log a set, finish, History, Export) on desktop Safari/Chrome first, then the iPhone checklist from user stories 6–11 and 28–36 on the installed app. Results are recorded as checkboxes in the ticket.
- Contract tests (`vitest run --project contract`) are run once before deploying to confirm the hosted schema and RLS match the code. No new contract tests.
- No new automated tests. Prior art for hand checklists: the phase 5 and 6 tickets.

## Out of Scope

- Custom domain (optional later per `HOSTING.md`).
- Separate dev and prod Supabase projects; preview and production share the one hosted project.
- CI beyond Vercel's own build (GitHub Actions, running tests on Vercel).
- Push notifications, offline sync or a persistent offline queue.
- Analytics, error reporting or monitoring services.
- In-app sign-up, password reset or invite flows; invites stay in the Supabase dashboard.
- Any feature changes or new screens. Bugs found by the hand checks get their own small tickets.
- The native SwiftUI app and the Garmin watch app.

## Further Notes

- iOS gives a home-screen app its own storage, separate from Safari. Signing in in Safari doesn't sign in the installed app, and the remembered tab and workout view start fresh. Expected; say so in the hand-check notes.
- The memory note about plain-http phone testing (`randomUUID` missing, swipe the app away to reload) stops applying to the deployed app. The `newUuid` fallback stays for local `vite --host` testing.
- Supabase's free tier pauses a project after a period of inactivity. Regular logging keeps it awake. If it pauses, the deployed app will fail to load data until the project is resumed from the dashboard. Record this in the `HOSTING.md` log.
- Vercel preview URLs are public by default but point at the same database. RLS protects the data, and sign-up is off, so this is acceptable.
- Carry-forward items closed by this phase: export share sheet over HTTPS (phase 6), chart tap-to-select (phase 5), and the phase 6 iPhone standalone checks.
