-- log_set: the one way clients log a set, so a warm-up can go before the working sets.
-- In one transaction, moves the workout exercise's sets numbered at or after `set_number` down one and
-- inserts the set at `set_number` (a number past the end is clamped to the end, so no gaps). Set number
-- uniqueness is deferred to commit so the shift can pass through duplicates. A set whose id already
-- exists is a no-op, so retries never shift twice. Security invoker, so RLS still applies: a workout
-- exercise that isn't the caller's moves nothing and the insert is refused. Additive only.
create function public.log_set(
  set_id uuid,
  workout_exercise_id uuid,
  set_number integer,
  weight_lb numeric,
  reps integer,
  rpe numeric,
  is_warmup boolean,
  completed_at timestamptz
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  at_number integer;
begin
  if (select auth.uid()) is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  if exists (select 1 from public.sets s where s.id = log_set.set_id) then
    return;
  end if;

  select least(log_set.set_number, coalesce(max(s.set_number), 0) + 1)
  into at_number
  from public.sets s
  where s.workout_exercise_id = log_set.workout_exercise_id;

  set constraints public.sets_workout_exercise_id_set_number_key deferred;

  update public.sets s
  set set_number = s.set_number + 1
  where s.workout_exercise_id = log_set.workout_exercise_id and s.set_number >= at_number;

  insert into public.sets (id, workout_exercise_id, set_number, weight_lb, reps, rpe, is_warmup, completed_at)
  values (
    log_set.set_id,
    log_set.workout_exercise_id,
    at_number,
    log_set.weight_lb,
    log_set.reps,
    log_set.rpe,
    log_set.is_warmup,
    log_set.completed_at
  );
end;
$$;

-- The project does not auto-grant: signed-in users only, never anon.
revoke all on function public.log_set(uuid, uuid, integer, numeric, integer, numeric, boolean, timestamptz) from public, anon;
grant execute on function public.log_set(uuid, uuid, integer, numeric, integer, numeric, boolean, timestamptz) to authenticated;
