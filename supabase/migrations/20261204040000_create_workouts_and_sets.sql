-- Workouts, the exercises in them and their logged sets.

-- Exercise references use NO ACTION rather than RESTRICT. Both refuse deleting an exercise that is
-- still referenced, but NO ACTION is checked at the end of the statement, so deleting an auth user
-- (which cascades to their exercises and to the rows referencing them) still works.
alter table public.split_day_exercises
  drop constraint split_day_exercises_exercise_id_fkey,
  add constraint split_day_exercises_exercise_id_fkey
    foreign key (exercise_id) references public.exercises (id) on delete no action;

-- workouts: ended_at null = in progress; at most one in progress per user.
-- The timer phase and when it started are saved so the timer survives the app being killed.
create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  split_day_id uuid references public.split_days (id) on delete set null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  timer_phase text not null default 'active' check (timer_phase in ('active', 'rest')),
  phase_started_at timestamptz not null default now(),
  active_seconds integer not null default 0 check (active_seconds >= 0),
  rest_seconds integer not null default 0 check (rest_seconds >= 0),
  notes text
);

create index workouts_user_id_idx on public.workouts (user_id);
create index workouts_split_day_id_idx on public.workouts (split_day_id);
create unique index workouts_one_in_progress_per_user_idx on public.workouts (user_id) where ended_at is null;

create table public.workout_exercises (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null references public.workouts (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete no action,
  position integer not null check (position >= 0)
);

create index workout_exercises_workout_id_idx on public.workout_exercises (workout_id);
create index workout_exercises_exercise_id_idx on public.workout_exercises (exercise_id);

-- sets: a set exists only once logged, so completed_at is required. Weights in pounds as entered (ADR-0001).
-- rpe is unscaled numeric so a value like 7.95 is rejected rather than rounded onto a half step.
create table public.sets (
  id uuid primary key default gen_random_uuid(),
  workout_exercise_id uuid not null references public.workout_exercises (id) on delete cascade,
  set_number integer not null check (set_number > 0),
  weight_lb numeric(6, 2) not null check (weight_lb >= 0),
  reps integer not null check (reps > 0),
  rpe numeric check (rpe >= 1 and rpe <= 10 and mod(rpe * 2, 1) = 0),
  is_warmup boolean not null default false,
  completed_at timestamptz not null
);

create index sets_workout_exercise_id_idx on public.sets (workout_exercise_id);

-- RLS on every table; the project does not auto-grant: signed-in users only, never anon.
alter table public.workouts enable row level security;
alter table public.workout_exercises enable row level security;
alter table public.sets enable row level security;

revoke all on table public.workouts, public.workout_exercises, public.sets from anon, public;
grant select, insert, update, delete
  on table public.workouts, public.workout_exercises, public.sets
  to authenticated;

-- workouts: full access to own rows; a workout may only point at the user's own split day.
create policy "workouts: all on own"
  on public.workouts for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (split_day_id is null or exists (
      select 1 from public.split_days d
      join public.splits s on s.id = d.split_id
      where d.id = split_day_id and s.user_id = (select auth.uid())
    ))
  );

-- workout_exercises: only through a workout the user owns,
-- and may only reference an exercise the user can read (built-in or own custom).
create policy "workout_exercises: all through own workout"
  on public.workout_exercises for all
  to authenticated
  using (exists (
    select 1 from public.workouts w
    where w.id = workout_id and w.user_id = (select auth.uid())
  ))
  with check (
    exists (
      select 1 from public.workouts w
      where w.id = workout_id and w.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.exercises e
      where e.id = exercise_id and (e.owner_id is null or e.owner_id = (select auth.uid()))
    )
  );

-- sets: only through a workout exercise of a workout the user owns.
create policy "sets: all through own workout"
  on public.sets for all
  to authenticated
  using (exists (
    select 1 from public.workout_exercises we
    join public.workouts w on w.id = we.workout_id
    where we.id = workout_exercise_id and w.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.workout_exercises we
    join public.workouts w on w.id = we.workout_id
    where we.id = workout_exercise_id and w.user_id = (select auth.uid())
  ));
