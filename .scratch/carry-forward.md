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
- Chart tap-to-select (recharts) not yet checked on a real iPhone at merge time.
