-- profiles: one row per auth user, created automatically.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- The project does not auto-grant: signed-in users only, never anon.
-- No insert/delete: rows are created by the trigger below and removed with the auth user.
revoke all on table public.profiles from anon, public;
grant select, update on table public.profiles to authenticated;

create policy "profiles: read own row"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "profiles: update own row"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Create the profile when an auth user is created.
create function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

revoke execute on function public.handle_new_auth_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- Backfill accounts created before this migration.
insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;
