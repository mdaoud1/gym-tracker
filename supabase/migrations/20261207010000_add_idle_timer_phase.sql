-- A new workout's timer waits for Start: a third timer phase, 'idle' (not started).
-- Widens the timer_phase check (every existing row stays valid) and makes start_workout begin idle.
-- The column default stays 'active' for any client inserting workouts directly.

alter table public.workouts
  drop constraint workouts_timer_phase_check,
  add constraint workouts_timer_phase_check check (timer_phase in ('idle', 'active', 'rest'));

-- start_workout: as before (see 20261206010000), except the timer starts idle. The client's first tap
-- moves it to Active and sets phase_started_at then.
create or replace function public.start_workout(split_day_id uuid, started_at timestamptz)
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
    (caller, start_workout.split_day_id, start_workout.started_at, 'idle', start_workout.started_at, 0, 0)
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
