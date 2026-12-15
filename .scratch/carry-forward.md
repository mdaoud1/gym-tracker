# Carry-forward notes (read when speccing later phases)

## Phase 4 (logger)
- Renumbering sets after a delete: `sets (workout_exercise_id, set_number)` is unique DEFERRABLE INITIALLY IMMEDIATE. supabase-js can't run a multi-statement transaction, so renumbering needs a small SQL function (RPC) that runs `set constraints ... deferred` and updates in one transaction. Never upsert sets on (workout_exercise_id, set_number): ON CONFLICT can't use a deferrable constraint.
- PRs order sets by `completed_at` (phase 2 domain). Decide what `completed_at` a set added later to an old finished workout gets; with `now()` it counts as newer than everything logged since.
- `workouts` checks `ended_at >= started_at`. `started_at` defaults to the server's `now()`; this Mac's clock runs slightly behind it. Set both timestamps from the same clock (both server-side, or both client-side).

## Every phase that changes the schema
- Push with `supabase db push --remote --yes`. The CLI refuses hosted changes from an agent without `--yes`, and the owner must approve each push. Review the migration first: additive only unless the owner agrees otherwise.
- Worktree agents need the git-ignored `.env.local` and `supabase/.temp/` copied from the main checkout.

## From phase 3
- Finished workouts for Today's rotation are loaded once per session (`useFinishedWorkouts`); refresh them when a workout is finished in phase 4.
- Split day / split day exercise reorders read then upsert (not atomic). Fine for one user; an RPC would make them atomic if it ever matters.
- Built-in exercise ids are UUIDv5 of the free-exercise-db id (seed: `node scripts/seed-exercises/seed.ts`, needs `SUPABASE_SERVICE_ROLE_KEY`).

## From phase 5
- Body weight delete by another user's id returns ok (RLS makes it look already gone); A's row is untouched. Accepted.
- Review judgement calls left for later: `measuredOn` as a plain string everywhere; body weight reuses the lifted-weight `MAX_WEIGHT_LB`; `WorkoutRepository` threaded AppShell → ExercisesTab → ExerciseDetailScreen.
- ~~Chart tap-to-select (recharts) not yet checked on a real iPhone at merge time.~~ Closed 2026-12-12: passed on iPhone (phase 7).

## From phase 6
- Closed 2026-12-12 (phase 7, all passed on iPhone): ~~Hand checks still open (iPhone standalone): 375 pt on every tab, no input zoom, chart tap-to-select (carried from phase 5), keyboard scroll-into-view, press-dim vs `active:` colours, drag reorder with global `touch-action: manipulation`, export counts match app, download fallback over http.~~
- Closed 2026-12-12: share sheet works over HTTPS on iPhone. ~~Export share sheet needs HTTPS: check in phase 7 whether a slow export still opens the share sheet on iPhone or falls back to download (non-Abort share errors download).~~
- Export row order for exercises/splits/built-ins is name then id (no time column); renames move rows in the file.
- Review judgement calls left: `pageSize` option on the export repo is test-only; export network detection (`code === ''` / TypeError) differs from the auth repo's helper; AccountScreen's two busy/error handlers left duplicated.

## From workout import (review 2026-12-13, left as is)
- History shows "0:00" timer totals for imported workouts (spec story 48 wants none shown).
- Import choices are kept by name across text changes, so a new file inherits earlier skips and picks (visible on screen).
- Clash dates are converted to local dates in AppShell (spec: "converted by the caller"); a Swift client repeats that conversion.
- Judgement calls: repeated retry-or-refresh in AppShell, the `'' → network` error mapping copied across repositories, `sourceName as string` cast for the RPC's null source name.
- CLAUDE.md's data model still lists timer_phase as 'active'|'rest'; 'idle' exists since 20261207010000.
