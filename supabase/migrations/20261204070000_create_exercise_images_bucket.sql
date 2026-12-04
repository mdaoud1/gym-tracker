-- Built-in exercise images, copied from free-exercise-db by the owner-run seed
-- (scripts/seed-exercises/seed.ts). Additive only.

-- Public bucket: images are read by public URL, which needs no policy. Dataset images, not user data.
-- No storage.objects policies for anon or authenticated, so with RLS on only the service role can write.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('exercise-images', 'exercise-images', true, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

-- The project does not auto-grant, so the seed's service role needs explicit rights to upsert built-ins.
-- The service role bypasses RLS; anon and authenticated rights are unchanged.
grant select, insert, update on table public.exercises to service_role;
