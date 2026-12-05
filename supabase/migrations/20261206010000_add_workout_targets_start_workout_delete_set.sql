-- Phase 4 (workout logger). Additive only.

-- workout_exercises: the split day's target sets × reps, copied when the workout starts, so later split
-- edits never change the hint. Null for exercises added during or after the workout.
-- Same 1–99 whole-number range the app enforces for split day targets.
alter table public.workout_exercises
  add column target_sets integer check (target_sets between 1 and 99),
  add column target_reps integer check (target_reps between 1 and 99);

-- start_workout: the one way clients start a workout.
-- In one transaction, inserts the caller's workout in the Active phase (phase start = started_at, zero
-- totals) and, when a split day is given, copies its exercises with their positions and targets
-- (archived exercises included). Returns the new workout's id.
-- Raises unique_violation (23505) when the caller already has a workout in progress (the partial unique
-- index workouts_one_in_progress_per_user_idx) and no_data_found (P0002) for a split day that isn't the
-- caller's. Security invoker, so RLS still applies.
create function public.start_workout(split_day_id uuid, started_at timestamptz)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  new_workout_id uuid;
begin
  if caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  if start_workout.split_day_id is not null and not exists (
    select 1 from public.split_days d
    join public.splits s on s.id = d.split_id
    where d.id = start_workout.split_day_id and s.user_id = caller
  ) then
    raise exception 'split day not found' using errcode = 'P0002';
  end if;

  insert into public.workouts
    (user_id, split_day_id, started_at, timer_phase, phase_started_at, active_seconds, rest_seconds)
  values
    (caller, start_workout.split_day_id, start_workout.started_at, 'active', start_workout.started_at, 0, 0)
  returning id into new_workout_id;

  if start_workout.split_day_id is not null then
    insert into public.workout_exercises (workout_id, exercise_id, position, target_sets, target_reps)
    select new_workout_id, sde.exercise_id, sde.position, sde.target_sets, sde.target_reps
    from public.split_day_exercises sde
    where sde.split_day_id = start_workout.split_day_id;
  end if;

  return new_workout_id;
end;
$$;

-- delete_set: the one way clients delete a set.
-- In one transaction, deletes the set and renumbers the remaining sets of its workout exercise 1..n in
-- their existing order. Set number uniqueness is deferred to commit so the renumbering can pass through
-- duplicates. A set that doesn't exist (already deleted, or not the caller's) is a no-op, so retries
-- succeed. Security invoker, so RLS still applies.
create function public.delete_set(set_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  parent_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  set constraints public.sets_workout_exercise_id_set_number_key deferred;

  delete from public.sets s
  where s.id = delete_set.set_id
  returning s.workout_exercise_id into parent_id;

  if parent_id is null then
    return;
  end if;

  update public.sets s
  set set_number = numbered.n
  from (
    select x.id, row_number() over (order by x.set_number, x.id) as n
    from public.sets x
    where x.workout_exercise_id = parent_id
  ) numbered
  where s.id = numbered.id and s.set_number <> numbered.n;
end;
$$;

-- The project does not auto-grant: signed-in users only, never anon.
revoke all on function public.start_workout(uuid, timestamptz) from public, anon;
grant execute on function public.start_workout(uuid, timestamptz) to authenticated;
revoke all on function public.delete_set(uuid) from public, anon;
grant execute on function public.delete_set(uuid) to authenticated;
