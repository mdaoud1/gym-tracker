-- body_weights: the user's own measured weight, one entry per date, in pounds as entered (ADR-0001).
-- Logging again on the same date replaces that day's entry: clients upsert on (user_id, measured_on).
create table public.body_weights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  measured_on date not null,
  weight_lb numeric(6, 2) not null check (weight_lb > 0),
  unique (user_id, measured_on)
);

-- RLS on every table; the project does not auto-grant: signed-in users only, never anon.
alter table public.body_weights enable row level security;

revoke all on table public.body_weights from anon, public;
grant select, insert, update, delete on table public.body_weights to authenticated;

create policy "body_weights: all on own"
  on public.body_weights for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
