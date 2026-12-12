# 03: Install on iPhone and sign off v1

**What to build:** The owner runs the app from the iPhone home screen over HTTPS, the way it was designed, and signs off v1 there. Hand checks left open from phases 5 and 6 are closed on the installed app. See spec stories 6–11, 13–14, 26–27, 29–36.

**Blocked by:** 02 (First production deploy)

**Status:** ready-for-human

Any bug found gets its own small ticket in this folder; this ticket records results.

- [ ] Safari → Share → Add to Home Screen: "Gym" icon looks right; opens full screen, no Safari bars, dark launch (no white flash).
- [ ] Sign in inside the installed app (separate from Safari: expected); still signed in after killing the app and after a phone restart.
- [ ] Export my data opens the iOS share sheet (Save to Files / AirDrop); note whether a slow export still opens it or falls back to download.
- [ ] Chart tap-to-select works (exercise progress and body weight).
- [ ] Phase 6 checks: 375 pt layout on every tab, no input zoom, keyboard scroll-into-view, press-dim colours, drag reorder.
- [ ] Exercise images from Supabase Storage load.
- [ ] Timer totals correct after backgrounding, locking and killing the app mid-workout.
- [ ] In-progress workout resumes after swiping the app away.
- [ ] Bad signal (airplane mode / weak data): sets appear immediately, retry, "not saved" marker if it keeps failing.
- [ ] A trivial visible change pushed to `main` reaches the installed app on a later launch without reinstalling; an in-progress workout survives it.
- [ ] Optional: invite one friend from the Supabase dashboard; they install and sign in on their own phone and see only their own data.
- [ ] Results noted under `## Comments` below; carry-forward items from phases 5–6 marked closed in `.scratch/carry-forward.md`.
