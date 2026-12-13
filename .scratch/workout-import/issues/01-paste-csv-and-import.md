# 01: Paste a CSV and import it (tracer bullet)

Spec: `../spec.md`

**What to build:** A user opens **Import workouts** from Account, pastes a CSV in the import format (`date,exercise,weight,reps,rpe,warmup,notes`), sees a summary (workouts, sets, exercises, date range) and taps Import. Each date becomes one finished workout that appears in History, Last time, Heaviest ever, PRs and progress like any other. In this slice only exercise names that match a library exercise exactly (ignoring case, spacing and punctuation) are accepted; any other name blocks the import with a message naming it (ticket 05 replaces this with the review screen). Rows that fail basic checks are listed and skipped.

Covers the thin path through every layer: additive migration, the `import_workouts` database function, ImportRepository `importWorkouts`, the domain Read and Plan functions (basic cases), and a minimal screen.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Additive migration: `imports` table (id, user_id defaulting to the caller, source_name null when pasted, workout_count, set_count, created_at) with owner-only RLS (select, delete; no direct insert), and `workouts.import_id` nullable FK on delete cascade. Owner approves the push before `supabase db push --remote --yes`.
- [x] `import_workouts(source_name, time_zone, workouts jsonb)` runs as the caller in one transaction: inserts the imports row, the workouts (`started_at` = date 12:00 in `time_zone`, `ended_at = started_at`, phase start = `started_at`, zero timer totals, `split_day_id` null, notes), the workout exercises and the sets (`completed_at = started_at + n seconds` for the workout's n-th set). It rejects exercise ids that aren't built-in or owned by the caller, saving nothing, and returns the import id and counts.
- [x] The domain Read function, exported via the domain entry point, takes CSV text and today's local date. It finds columns by header name in any order (date, exercise, weight, reps required; rpe, warmup, notes optional) and returns the valid rows, the bad rows (line number + reason: bad date, future date, missing exercise, bad weight, bad reps, bad RPE, bad warmup) and the distinct names with set counts. A missing required column is a file-level failure.
- [x] The domain Plan function takes the checked rows plus a name → exercise id resolution and returns one workout per date in date order, exercises in first-appearance order (an exercise that comes back later the same day keeps one entry), sets in file order numbered 1..n, warm-up flag from `warmup = yes`, set notes combined into workout notes (one line per exercise, de-duplicated), and the summary.
- [x] ImportRepository interface + Supabase implementation `importWorkouts(plan, sourceName, timeZone)` with the usual ok / failure (incl. network) result; UI never calls Supabase directly.
- [x] Account has an **Import workouts** row → screen with a paste box, the bad-row list, the summary and Import (sends the device's IANA time zone). Success shows counts and a link to History; failure keeps the pasted text and shows the error.
- [x] Vitest: Read and Plan through the domain entry point with small made-up CSVs (header order, optional columns missing, each basic bad-row reason, grouping, non-contiguous exercise, set numbering, warm-ups, notes).
- [x] Domain test pinning that workouts with no split day (imports) never change the next split day.
- [ ] Contract tests: an import creates the expected workouts, workout exercises and sets with noon-local start and ordered `completed_at`; imported workouts show in finished summaries and exercise history; a plan with another user's custom exercise id saves nothing.
- [ ] `tsc --noEmit` and `vitest run` pass.
