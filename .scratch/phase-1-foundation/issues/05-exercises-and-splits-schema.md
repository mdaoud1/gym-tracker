# 05: Exercises & splits schema

**What to build:** The database can hold the exercise library (built-in and custom) and my splits with their split days and exercise lists. Built-ins are shared and read-only, custom exercises are private, only one split can be active, and an exercise that's been used can't be deleted (it gets archived instead). Proven by contract tests.

**Blocked by:** 04 (Sign in / sign out)

**Status:** ready-for-agent

- [ ] Migration adds `exercises` (owner_id null = built-in, name, primary_muscles text[], equipment, image_url, instructions, is_compound default false, archived_at nullable)
- [ ] Migration adds `splits` (user_id, name, is_active) with a partial unique index for at most one active split per user
- [ ] Migration adds `split_days` (split_id cascade, name, position) and `split_day_exercises` (split_day_id cascade, exercise_id restrict, position, target_sets, target_reps)
- [ ] RLS: signed-in users read built-ins and their own customs; only owners write their customs; built-ins never writable by clients; splits and children accessible only through the owner's split; split day exercises may only reference exercises the user can read
- [ ] Types regenerated
- [ ] Contract tests: B can't read or modify A's custom exercise, split, split day or split day exercise; neither user can insert, update or delete a built-in; B can't reference A's custom exercise from B's split day; second active split rejected; deleting a split removes its split days and their exercise lists; deleting a referenced exercise is refused
- [ ] `tsc --noEmit` and `vitest run` pass
