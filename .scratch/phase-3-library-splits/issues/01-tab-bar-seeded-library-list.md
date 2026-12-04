# 01: Tab bar + seeded built-in library list

**What to build:** After signing in, the lifter sees a bottom tab bar (Today, Exercises, Splits). The Exercises tab lists several hundred built-in exercises from free-exercise-db, alphabetically, each with a thumbnail served from our own Supabase Storage and its primary muscles. Today is a placeholder that keeps sign-out; Splits is an empty placeholder. The owner has a repeatable seed script that loads the library. See the spec (`../spec.md`): Seed, Schema, Data layer (`ExerciseRepository.list`), UI.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Additive migration creates a public exercise-images Storage bucket; only the service role can write to it (no write policies for `authenticated`/`anon`). Pushed only after the owner approves.
- [ ] Owner-run seed script (Node TypeScript, no new dependency, outside `src/`) reads free-exercise-db from a pinned commit using a service-role key from `.env.local` under a non-`VITE_` name; the empty key name is added to `.env.example`.
- [ ] Seed skips `stretching` and `cardio`; maps name, primary muscles, equipment (null stays null), instructions (joined with newlines), `mechanic` → `is_compound` with a hand-checked override table by dataset id winning; `owner_id` null.
- [ ] Built-in ids are deterministic UUIDv5s from the dataset id under a fixed namespace; rerunning the seed upserts and never duplicates.
- [ ] Only the first image per exercise is uploaded, at a path named by the built-in id, overwriting on rerun; `image_url` holds the public URL.
- [ ] Seed prints the compound flag of the main-lift list in the spec for the owner to spot-check.
- [ ] Vitest unit test of the pure record → row mapping: category skip, mechanic → compound, override wins, instructions joined, null equipment, stable deterministic id.
- [ ] `ExerciseRepository.list()` returns every exercise the user can read (built-ins + own customs, archived included) as plain Swift-portable objects, exported from the data layer's public surface; reads throw on failure.
- [ ] Contract test: a signed-in test user reads a seeded built-in by its deterministic id; built-ins can't be updated or deleted by that user.
- [ ] Bottom tab bar, thumb-sized, plain React state navigation (no router); each tab keeps its state when switching.
- [ ] Exercises tab loads the library once per session, shows loading and error states, lists alphabetically with lazy-loaded thumbnails and primary muscles.
- [ ] Seed run with owner approval; row count and a few images spot-checked.
- [ ] `tsc --noEmit` and `vitest run` pass; checked by hand on laptop and iPhone Safari.
