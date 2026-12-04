# 06: Workouts & sets schema

**What to build:** The database can hold workouts, the exercises in them and their sets, with all the rules from GLOSSARY.md enforced: at most one workout in progress, the timer phase saved on the workout, sets that always have a logged time, and weights in pounds (ADR-0001) that can't be negative. Proven by contract tests.

**Blocked by:** 05 (Exercises & splits schema)

**Status:** done

Note: exercise foreign keys (`workout_exercises.exercise_id`, and `split_day_exercises.exercise_id` altered here) use `ON DELETE NO ACTION` instead of RESTRICT, so deleting an auth user still cascades; a direct delete of a referenced exercise is still refused. Also, a workout may only point at the user's own split day.

- [x] Migration adds `workouts` (user_id, split_day_id nullable with set null on split day delete, started_at, ended_at null = in progress, timer_phase checked to 'active' or 'rest', phase_started_at, active_seconds and rest_seconds integer >= 0 default 0, notes) with a partial unique index for at most one in-progress workout per user
- [x] Migration adds `workout_exercises` (workout_id cascade, exercise_id restrict, position)
- [x] Migration adds `sets` (workout_exercise_id cascade, set_number, weight_lb numeric(6,2) >= 0, reps > 0, rpe nullable 1–10 in steps of 0.5, is_warmup default false, completed_at not null)
- [x] RLS: workouts only for their owner; workout exercises and sets only through the owner's workout; workout exercises may only reference exercises the user can read
- [x] Types regenerated
- [x] Contract tests: B can't read or modify A's workout, workout exercise or set; second in-progress workout rejected (a finished one plus a new one is fine); invalid timer phase rejected; negative weight, zero reps, RPE out of range or not a half step, and missing completed_at rejected; 225 lb reads back as exactly 225; deleting a workout removes its sets; deleting a split day leaves the workout with no split day
- [x] `tsc --noEmit` and `vitest run` pass
