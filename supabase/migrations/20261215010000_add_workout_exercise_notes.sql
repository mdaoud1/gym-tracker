-- Per-exercise notes: free text on one workout's exercise (this workout only, not carried over).
-- Null = no note. Covered by the existing workout_exercises grants and RLS. Additive only.
alter table public.workout_exercises
  add column notes text;
