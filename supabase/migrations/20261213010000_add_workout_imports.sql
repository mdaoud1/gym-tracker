-- Workout import: an imports row per CSV import, imported workouts point at it, and import_workouts
-- creates a whole import in one transaction. Undo = delete the imports row (cascades to its workouts,
-- their workout exercises and sets). Additive only.

-- imports: one per import. Owner can read and delete (undo); rows are only created by import_workouts.
create table public.imports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- The chosen file's name; null when the CSV was pasted.
  source_name text,
  workout_count integer not null check (workout_count >= 0),
  set_count integer not null check (set_count >= 0),
  created_at timestamptz not null default now()
);

create index imports_user_id_idx on public.imports (user_id);

alter table public.imports enable row level security;

-- The project does not auto-grant: signed-in users only, never anon. No insert or update grant.
revoke all on table public.imports from anon, public;
grant select, delete on table public.imports to authenticated;

create policy "imports: select own"
  on public.imports for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "imports: delete own"
  on public.imports for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- workouts.import_id: the import that created the workout; null for logged workouts.
alter table public.workouts
  add column import_id uuid references public.imports (id) on delete cascade;

create index workouts_import_id_idx on public.workouts (import_id);

-- Schema for internals the API must not expose (PostgREST serves public only).
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- Inserts the caller's imports row. Security definer because authenticated has no insert grant on
-- imports; it lives in `private` so clients can't call it directly, only through import_workouts.
create function private.insert_import(source_name text, workout_count integer, set_count integer)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  insert into public.imports (user_id, source_name, workout_count, set_count)
  values ((select auth.uid()), insert_import.source_name, insert_import.workout_count, insert_import.set_count)
  returning id into new_id;
  return new_id;
end;
$$;

revoke all on function private.insert_import(text, integer, integer) from public, anon;
grant execute on function private.insert_import(text, integer, integer) to authenticated;

-- import_workouts: creates a whole import in one transaction, as the caller (RLS applies).
-- `workouts` is a JSON array, one element per workout in date order:
--   { "date": "YYYY-MM-DD", "notes": text | null,
--     "exercises": [ { "exercise_id": uuid,
--                      "sets": [ { "set_number", "weight_lb", "reps", "rpe", "is_warmup" } ] } ] }
-- Each workout starts and ends at noon on its date in `time_zone` (IANA), with no timer totals and no
-- split day. The workout's n-th set (in array order) completes n seconds after the start, so PR order
-- follows file order. Any exercise id that isn't built-in or the caller's own fails the whole import.
create function public.import_workouts(source_name text, time_zone text, workouts jsonb)
returns table (import_id uuid, workout_count integer, set_count integer)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  new_import_id uuid;
  total_workouts integer;
  total_sets integer;
  workout jsonb;
  item jsonb;
  set_row jsonb;
  workout_started_at timestamptz;
  new_workout_id uuid;
  new_item_id uuid;
  item_position integer;
  set_index integer;
begin
  if (select auth.uid()) is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  if jsonb_typeof(import_workouts.workouts) is distinct from 'array'
    or jsonb_array_length(import_workouts.workouts) = 0 then
    raise exception 'no workouts to import' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(import_workouts.workouts) w,
      jsonb_array_elements(w.value -> 'exercises') e
    where not exists (
      select 1 from public.exercises x
      where x.id = (e.value ->> 'exercise_id')::uuid
        and (x.owner_id is null or x.owner_id = (select auth.uid()))
    )
  ) then
    raise exception 'unknown exercise' using errcode = '23503';
  end if;

  total_workouts := jsonb_array_length(import_workouts.workouts);
  select count(*)::integer into total_sets
  from jsonb_array_elements(import_workouts.workouts) w,
    jsonb_array_elements(w.value -> 'exercises') e,
    jsonb_array_elements(e.value -> 'sets') s;

  new_import_id := private.insert_import(import_workouts.source_name, total_workouts, total_sets);

  for workout in select w.value from jsonb_array_elements(import_workouts.workouts) w loop
    workout_started_at := ((workout ->> 'date')::date + time '12:00') at time zone import_workouts.time_zone;

    insert into public.workouts (
      user_id, split_day_id, started_at, ended_at, timer_phase, phase_started_at,
      active_seconds, rest_seconds, notes, import_id
    )
    values (
      (select auth.uid()), null, workout_started_at, workout_started_at, 'idle', workout_started_at,
      0, 0, workout ->> 'notes', new_import_id
    )
    returning id into new_workout_id;

    item_position := 0;
    set_index := 0;
    for item in select e.value from jsonb_array_elements(workout -> 'exercises') e loop
      insert into public.workout_exercises (workout_id, exercise_id, position)
      values (new_workout_id, (item ->> 'exercise_id')::uuid, item_position)
      returning id into new_item_id;
      item_position := item_position + 1;

      for set_row in select s.value from jsonb_array_elements(item -> 'sets') s loop
        set_index := set_index + 1;
        insert into public.sets (workout_exercise_id, set_number, weight_lb, reps, rpe, is_warmup, completed_at)
        values (
          new_item_id,
          (set_row ->> 'set_number')::integer,
          (set_row ->> 'weight_lb')::numeric,
          (set_row ->> 'reps')::integer,
          (set_row ->> 'rpe')::numeric,
          coalesce((set_row ->> 'is_warmup')::boolean, false),
          workout_started_at + make_interval(secs => set_index)
        );
      end loop;
    end loop;
  end loop;

  return query select new_import_id, total_workouts, total_sets;
end;
$$;

revoke all on function public.import_workouts(text, text, jsonb) from public, anon;
grant execute on function public.import_workouts(text, text, jsonb) to authenticated;
