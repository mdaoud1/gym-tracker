-- set_active_split: the one way clients change which split is active. Additive only.
-- In one transaction, makes the given split the caller's only active split; null (or no argument)
-- leaves the caller with no active split. Raises not-found (P0002) for a split that isn't the
-- caller's. Security invoker, so RLS on splits still applies; the partial unique index
-- splits_one_active_per_user_idx stays as the backstop.
create function public.set_active_split(split_id uuid default null)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
begin
  if caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  -- Lock the caller's splits so concurrent calls run one after another.
  perform 1 from public.splits s where s.user_id = caller for update;

  if set_active_split.split_id is not null and not exists (
    select 1 from public.splits s where s.id = set_active_split.split_id and s.user_id = caller
  ) then
    raise exception 'split not found' using errcode = 'P0002';
  end if;

  -- Deactivate first, so the one-active-split index never sees two active rows.
  update public.splits s
  set is_active = false
  where s.user_id = caller and s.is_active and s.id is distinct from set_active_split.split_id;

  if set_active_split.split_id is not null then
    update public.splits s set is_active = true where s.id = set_active_split.split_id;
  end if;
end;
$$;

-- The project does not auto-grant: signed-in users only, never anon.
revoke all on function public.set_active_split(uuid) from public, anon;
grant execute on function public.set_active_split(uuid) to authenticated;
