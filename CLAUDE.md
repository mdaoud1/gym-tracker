# Gym Tracker — Project Brief

Personal workout logger. Replaces Notes app / spreadsheets. Speed of logging is the #1 requirement: logging a set should take 1–2 taps.

## Stack
- React + TypeScript (strict) + Vite
- PWA (vite-plugin-pwa): installable to iPhone home screen, full screen, iOS Safari first
- Supabase: Postgres, Auth (email), Storage (exercise images), Row Level Security on every table. One hosted project for dev and prod (no local Docker DB); migrations applied with the Supabase CLI (`supabase db push`).
- Tailwind CSS, Recharts for charts
- Vitest for domain logic tests
- Hosting: Vercel (free tier), deployed from GitHub; HTTPS is required for the PWA install
- No App Store for now (owner cannot publish). A native SwiftUI app is planned later.

## Architecture (Swift-port rules — follow strictly)
- `src/domain/` — pure TS: types, PR detection, timer math, "last time" lookup. No React, no Supabase imports. Must be unit tested. This is the logic a Swift app will reimplement 1:1.
- `src/data/` — repository interfaces + Supabase implementation. UI never calls Supabase directly.
- `src/ui/` — React components/screens. No business logic.
- Schema lives only in `supabase/migrations/*.sql`; it is the contract a Swift client will reuse.
- DB: snake_case, UUID ids, `timestamptz` UTC, all weights (lifted and body) are pounds everywhere: stored, computed and displayed in lb (`numeric(6,2)`). No kg, no unit conversion, no unit preference. See `docs/adr/0001-pounds-only.md`.
- Keep domain types plain (no classes, no framework types) so they map directly to Swift structs.

## Data model
- `profiles` (id = auth user id)
- `exercises` (id, owner_id null = built-in, name, primary_muscles[], equipment, image_url, instructions, is_compound, archived_at null). Built-ins are read-only ("Duplicate" makes an editable custom copy). Deleting a custom exercise archives it: hidden from search, history kept.
- `splits` (id, user_id, name, is_active) — e.g. PPL, Arnold split, Bro split
- `split_days` (id, split_id, name, position)
- `split_day_exercises` (id, split_day_id, exercise_id, position, target_sets, target_reps)
- `workouts` (id, user_id, split_day_id null, started_at, ended_at null = in progress, timer_phase 'idle'|'active'|'rest' (idle = not started yet), phase_started_at, active_seconds, rest_seconds, notes, import_id null = logged in the app). At most one in-progress workout per user (partial unique index). Starting from a split day copies its exercises; later split edits never change the workout.
- `imports` (id, user_id, source_name, workout_count, set_count): one CSV import; deleting it (Undo import) cascades to its workouts.
- `workout_exercises` (id, workout_id, exercise_id, position, notes null = no note; this workout only, shown under "Last time" next time)
- `sets` (id, workout_exercise_id, set_number, weight_lb, reps, rpe numeric 1–10 step 0.5 null, is_warmup, completed_at not null). A row exists only once a set is logged; no planned sets. Weight conventions: dumbbells = per dumbbell; bodyweight exercises = added load (0 = bodyweight only); no negative weights.
- `body_weights` (id, user_id, measured_on date, weight_lb, unique (user_id, measured_on)) — user's BODY weight, separate from lifted weight. Logging again on the same date replaces that day's entry.
- PRs are computed in `src/domain` from `sets`, not stored.

## v1 features
1. **Auth** — sign in; all data per user via RLS. Owner plus a few invited people: public sign-up off once the owner's account exists, email confirmation off.
2. **Exercise library** — seeded from free-exercise-db (Unlicense, 800+ exercises; image license not stated, accepted). Copy images into Supabase Storage, don't hotlink GitHub. `is_compound` on built-ins is the owner's hand-picked list of major lifts (`COMPOUND_LIFTS` in the seed), not the dataset's `mechanic` field. Users can add custom exercises (with a compound toggle) and duplicate built-ins. Search + filter by muscle.
3. **Split planner** — create/edit splits and their days and exercises; mark one split active; "Today" suggests the next split day in rotation (the one after the last finished workout's split day, wrapping around), not by weekday. A workout started from a split day (in progress or finished) can replace that day's exercises with its own via "Save exercises to {day}".
4. **Workout logger** — start from a split day or empty; add/reorder exercises; per set log weight, reps, RPE; quick inline edit/delete; prefill new set from previous set; split-day targets shown as a hint; weight −/+ buttons step 5 lb (any value can be typed). The in-progress workout resumes after the app is killed; it can be discarded. Finished workouts stay editable. Bad signal: sets show up immediately and retry saving in memory, with a "not saved" marker if it keeps failing (no persistent offline queue).
5. **Last time / Heaviest ever** — each exercise shows two lines: Last time (date + sets from the most recent finished workout with that exercise; warm-ups greyed) and Heaviest ever (heaviest working set, weight × reps + date).
6. **Rest/Active timer** — one button toggles between REST and ACTIVE phases; a workout starts in ACTIVE and Finish closes the current phase. Shows current phase elapsed time and running totals; totals saved to the workout. Phase and phase start are stored on the workout, and elapsed time is computed from timestamps (not setInterval counts), so it survives the app being backgrounded, locked or killed. No countdown or rest alerts in v1.
7. **Auto PR detection** — flag on save, working sets only: heaviest weight, most reps at a given weight, and 1RM (heaviest single, compared only with earlier singles). One badge per set (priority 1RM > heaviest > reps); tapping it lists every PR the set holds. Badges stay only on the set that currently holds the record, except 1RM PRs on compound exercises, which keep their badge as history. PR list per exercise: current best per type, plus a dated 1RM history for compound exercises. No estimated 1RM (e1RM) anywhere.
8. **Progress** — line chart per exercise of top set over time: one point per workout at the heaviest working set's weight (ties go to more reps); tapping a point shows weight × reps and the date. Warm-ups are excluded from all metrics. (Will be expanded later.)
9. **Body weight** — log weight with date; trend line chart.

## Hosting
Vercel, deployed in the final phase. Read `HOSTING.md` only then.

## Out of scope for v1
Social features, offline sync, Apple Health, wearables, nutrition, coaching, timed/cardio exercises, assisted (negative) weights.

## Future clients (don't build now; design so they can reuse the same Supabase backend + data model)
- Native SwiftUI iOS app (App Store).
- Garmin Connect IQ watch app (Monkey C): slim companion that shows today's split day, logs sets (weight/reps/RPE), runs the rest/active timer, and syncs via the phone to Supabase.

## Build order (one phase per session)
1. Scaffold, Tailwind, PWA manifest/icons, Supabase client, auth, migrations + RLS. Local only: test with `vite --host` on laptop and iPhone Safari over home Wi-Fi.
2. Domain layer + tests (PRs, timer, last-time).
3. Exercise library (seed + custom) and split planner.
4. Workout logger + last-time + timer.
5. PR badges, progress charts, body weight.
6. Polish: mobile UX, loading/empty states, JSON export of all user data.
7. Deploy to Vercel per `HOSTING.md` (only after v1 is finished and tested locally).

## Working rules (keep token use low)
- Work only on the current phase. Ask before starting the next.
- Read only the files needed; don't scan the whole repo.
- Keep replies short: what changed + anything I must do. No restating this file.
- Prefer small focused edits over rewriting files.
- Run `tsc --noEmit` and `vitest run` to verify; skip full builds unless needed.
- Don't add dependencies beyond this stack without asking.
- Secrets in `.env.local` (never committed).

## Agent skills

### Issue tracker

Issues and specs are local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-role vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.
