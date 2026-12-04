# 01: Start, resume and discard a workout

**What to build:** From Today I can start the next split day or an empty workout. Starting from a split day copies its exercises, in order and with their target sets × reps, into the workout. The in-progress workout then shows on Today in place of the Start buttons, still lists its exercises after the app is killed, and can be discarded after a confirm. Includes the additive migration: nullable `target_sets`/`target_reps` on `workout_exercises`, the `start_workout` function and the `delete_set` function (`delete_set` is used from ticket 03, but ship it in the same migration). Pushing the migration needs the owner's approval. See `.scratch/phase-4-logger/spec.md`.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Migration is additive only. Targets use the same 1–99 whole-number checks as split day exercises. Both functions are security invoker.
- [ ] `start_workout(split_day_id | null, started_at)` creates the workout in the Active phase with phase start = started_at and zero totals, copies the split day's exercises with positions and targets (archived ones included), and returns the id. It fails when a workout is already in progress or the split day isn't the caller's.
- [ ] `delete_set(set_id)` deletes the set and renumbers the remaining sets of that workout exercise 1..n in one transaction (deferred uniqueness). A missing set succeeds.
- [ ] `WorkoutRepository` gains `start`, `getInProgress`, `get` (the workout tree in the spec) and `discard`. `start` returns `conflict` when a workout is already in progress. All timestamps come from the client clock.
- [ ] Today with no workout in progress: "Start {split day}" under the next split day, and "Start empty workout" in every state, including no splits, no active split and no split days.
- [ ] Today with a workout in progress: the workout screen listing its exercises (name, archived marker, target hint). It comes back as it was after the app is reloaded.
- [ ] Discard (in progress only) asks for confirmation, deletes the workout and returns Today to the Start state. The rotation is unaffected.
- [ ] Contract tests (users A/B): start from a split day copies order and targets; later split edits don't change the workout; start empty works; a second start is `conflict`; starting with B's split day fails; `delete_set` renumbers and is idempotent; `getInProgress` and `get` return the tree; discard removes everything; B can't read or change A's.
- [ ] `tsc --noEmit` and `vitest run` pass.
