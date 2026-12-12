# 03: Install on iPhone and sign off v1

**What to build:** The owner runs the app from the iPhone home screen over HTTPS, the way it was designed, and signs off v1 there. Hand checks left open from phases 5 and 6 are closed on the installed app. See spec stories 6–11, 13–14, 26–27, 29–36.

**Blocked by:** 02 (First production deploy)

**Status:** done

Any bug found gets its own small ticket in this folder; this ticket records results.

- [x] Safari → Share → Add to Home Screen: "Gym" icon looks right; opens full screen, no Safari bars, dark launch (no white flash).
- [x] Sign in inside the installed app (separate from Safari: expected); still signed in after killing the app and after a phone restart.
- [x] Export my data opens the iOS share sheet (Save to Files / AirDrop); note whether a slow export still opens it or falls back to download.
- [x] Chart tap-to-select works (exercise progress and body weight).
- [x] Phase 6 checks: 375 pt layout on every tab, no input zoom, keyboard scroll-into-view, press-dim colours, drag reorder.
- [x] Exercise images from Supabase Storage load.
- [x] Timer totals correct after backgrounding, locking and killing the app mid-workout.
- [x] In-progress workout resumes after swiping the app away.
- [x] Bad signal (airplane mode / weak data): sets appear immediately, retry, "not saved" marker if it keeps failing.
- [x] A trivial visible change pushed to `main` reaches the installed app on a later launch without reinstalling; an in-progress workout survives it.
- [ ] Optional: invite one friend from the Supabase dashboard; they install and sign in on their own phone and see only their own data.
- [x] Results noted under `## Comments` below; carry-forward items from phases 5–6 marked closed in `.scratch/carry-forward.md`.

## Comments

- 2026-12-12: Owner ran the iPhone checks on `https://gym-tracker-ruddy-tau.vercel.app` (installed PWA) and reported that all passed: install and launch, sign-in persistence, export share sheet, chart tap-to-select, phase 6 layout and touch checks, exercise images, timer after background/lock/kill, workout resume, bad-signal retry. No bugs found.
- Update check passed: the "v1.0" label (`d15e3ed`) reached the installed app without reinstalling, and an in-progress workout survived it.
- Optional friend invite: skipped for now. Friends are added with Supabase "Add user → Create new user" until self-serve passwords (`.scratch/self-serve-passwords/brief.md`) ships.
