-- Exercise library (built-in + custom) and splits with their split days and exercise lists.

-- exercises: owner_id null = built-in (shared, read-only); otherwise a custom exercise owned by one user.
-- Custom exercises that have been used are archived (archived_at), never deleted: the foreign keys
-- from rows that reference an exercise refuse the delete. They are NO ACTION, not the RESTRICT written
-- below: 20261204040000_create_workouts_and_sets.sql changed split_day_exercises.exercise_id to NO ACTION.
create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  primary_muscles text[] not null default '{}',
  equipment text,
  image_url text,
  instructions text,
  is_compound boolean not null default false,
  archived_at timestamptz
);

create index exercises_owner_id_idx on public.exercises (owner_id);

-- splits: at most one active split per user.
create table public.splits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  is_active boolean not null default false
);

create index splits_user_id_idx on public.splits (user_id);
create unique index splits_one_active_per_user_idx on public.splits (user_id) where is_active;

create table public.split_days (
  id uuid primary key default gen_random_uuid(),
  split_id uuid not null references public.splits (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  position integer not null check (position >= 0)
);

create index split_days_split_id_idx on public.split_days (split_id);

create table public.split_day_exercises (
  id uuid primary key default gen_random_uuid(),
  split_day_id uuid not null references public.split_days (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete restrict,
  position integer not null check (position >= 0),
  target_sets integer not null check (target_sets > 0),
  target_reps integer not null check (target_reps > 0)
);

create index split_day_exercises_split_day_id_idx on public.split_day_exercises (split_day_id);
create index split_day_exercises_exercise_id_idx on public.split_day_exercises (exercise_id);

-- RLS on every table; the project does not auto-grant: signed-in users only, never anon.
alter table public.exercises enable row level security;
alter table public.splits enable row level security;
alter table public.split_days enable row level security;
alter table public.split_day_exercises enable row level security;

revoke all on table public.exercises, public.splits, public.split_days, public.split_day_exercises
  from anon, public;
grant select, insert, update, delete
  on table public.exercises, public.splits, public.split_days, public.split_day_exercises
  to authenticated;

-- exercises: read built-ins and own customs; write only own customs (built-ins have no owner, so never match).
create policy "exercises: read built-ins and own"
  on public.exercises for select
  to authenticated
  using (owner_id is null or owner_id = (select auth.uid()));

create policy "exercises: insert own"
  on public.exercises for insert
  to authenticated
  with check (owner_id = (select auth.uid()));

create policy "exercises: update own"
  on public.exercises for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "exercises: delete own"
  on public.exercises for delete
  to authenticated
  using (owner_id = (select auth.uid()));

-- splits: full access to own rows.
create policy "splits: all on own"
  on public.splits for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- split_days: only through a split the user owns.
create policy "split_days: all through own split"
  on public.split_days for all
  to authenticated
  using (exists (
    select 1 from public.splits s
    where s.id = split_id and s.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.splits s
    where s.id = split_id and s.user_id = (select auth.uid())
  ));

-- split_day_exercises: only through a split day of a split the user owns,
-- and may only reference an exercise the user can read (built-in or own custom).
create policy "split_day_exercises: all through own split"
  on public.split_day_exercises for all
  to authenticated
  using (exists (
    select 1 from public.split_days d
    join public.splits s on s.id = d.split_id
    where d.id = split_day_id and s.user_id = (select auth.uid())
  ))
  with check (
    exists (
      select 1 from public.split_days d
      join public.splits s on s.id = d.split_id
      where d.id = split_day_id and s.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.exercises e
      where e.id = exercise_id and (e.owner_id is null or e.owner_id = (select auth.uid()))
    )
  );
