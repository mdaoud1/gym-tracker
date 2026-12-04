# 01: Tab bar + seeded built-in library list

**What to build:** After signing in, the lifter sees a bottom tab bar (Today, Exercises, Splits). The Exercises tab lists several hundred built-in exercises from free-exercise-db, alphabetically, each with a thumbnail served from our own Supabase Storage and its primary muscles. Today is a placeholder that keeps sign-out; Splits is an empty placeholder. The owner has a repeatable seed script that loads the library. See the spec (`../spec.md`): Seed, Schema, Data layer (`ExerciseRepository.list`), UI.

**Blocked by:** None (can start immediately)

**Status:** done (by-hand iPhone check pending)

- [x] Additive migration creates a public exercise-images Storage bucket; only the service role can write to it (no write policies for `authenticated`/`anon`). Pushed only after the owner approves.
- [x] Owner-run seed script (Node TypeScript, no new dependency, outside `src/`) reads free-exercise-db from a pinned commit using a service-role key from `.env.local` under a non-`VITE_` name; the empty key name is added to `.env.example`.
- [x] Seed skips `stretching` and `cardio`; maps name, primary muscles, equipment (null stays null), instructions (joined with newlines), `mechanic` → `is_compound` with a hand-checked override table by dataset id winning; `owner_id` null.
- [x] Built-in ids are deterministic UUIDv5s from the dataset id under a fixed namespace; rerunning the seed upserts and never duplicates.
- [x] Only the first image per exercise is uploaded, at a path named by the built-in id, overwriting on rerun; `image_url` holds the public URL.
- [x] Seed prints the compound flag of the main-lift list in the spec for the owner to spot-check.
- [x] Vitest unit test of the pure record → row mapping: category skip, mechanic → compound, override wins, instructions joined, null equipment, stable deterministic id.
- [x] `ExerciseRepository.list()` returns every exercise the user can read (built-ins + own customs, archived included) as plain Swift-portable objects, exported from the data layer's public surface; reads throw on failure.
- [x] Contract test: a signed-in test user reads a seeded built-in by its deterministic id; built-ins can't be updated or deleted by that user.
- [x] Bottom tab bar, thumb-sized, plain React state navigation (no router); each tab keeps its state when switching.
- [x] Exercises tab loads the library once per session, shows loading and error states, lists alphabetically with lazy-loaded thumbnails and primary muscles.
- [x] Seed run with owner approval; row count and a few images spot-checked.
- [ ] `tsc --noEmit` and `vitest run` pass; checked by hand on laptop and iPhone Safari.

## Comments

- Implementer: migration (`supabase/migrations/20261204070000_create_exercise_images_bucket.sql`) written, not pushed. It also grants `select, insert, update` on `exercises` to `service_role`, since the project doesn't auto-grant. Contract test `src/data/supabase/exerciseRepository.contract.test.ts` is written; its two seeded-built-in tests fail until the migration is pushed and the seed has run. Seed: `node scripts/seed-exercises/seed.ts` from the repo root, after `SUPABASE_SERVICE_ROLE_KEY` is in `.env.local`. Not yet checked by hand on laptop/iPhone.
- Orchestrator (2026-12-03): owner approved; migration pushed, seed run (739 built-ins, images 200 OK, all 13 main lifts compound). `vitest run`: 211/211 pass. By-hand laptop/iPhone check still pending.
