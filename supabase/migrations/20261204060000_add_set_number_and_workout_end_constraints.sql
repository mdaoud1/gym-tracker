-- Integrity constraints found in the phase 1 review. Additive only.

-- sets: one row per set number within a workout exercise.
-- Deferrable so a client can renumber sets (e.g. after deleting set 2 of 4) in one transaction,
-- checking uniqueness at commit with `set constraints ... deferred`. Initially immediate, so a plain
-- insert of a duplicate fails straight away. Note: ON CONFLICT cannot use a deferrable constraint as
-- its arbiter, so clients must not upsert sets on (workout_exercise_id, set_number).
alter table public.sets
  add constraint sets_workout_exercise_id_set_number_key
    unique (workout_exercise_id, set_number) deferrable initially immediate;

-- workouts: a finished workout cannot end before it started.
alter table public.workouts
  add constraint workouts_ended_at_after_started_at_check
    check (ended_at is null or ended_at >= started_at);
