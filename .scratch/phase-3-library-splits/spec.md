# Spec: Phase 3 — Exercise library and split planner

Status: done (by-hand iPhone check pending)

## Problem Statement

After phase 2 the app can sign me in and the rules are written, but there is nothing to train with. The exercise library is empty, so I can't find Bench Press, let alone see how it's done. I can't build my splits (PPL, Arnold, Bro split), so the app can't tell me which split day is next. Until both exist, phase 4's logger has nothing to start a workout from, and I'm still planning in the Notes app.

## Solution

A seeded exercise library of several hundred built-in exercises from free-exercise-db, each with an image served from our own Supabase Storage, its primary muscles, equipment, instructions and a compound flag. I can search it by name and filter by muscle, open any exercise to read how it's done, add my own custom exercises, duplicate a built-in into an editable custom copy, and delete (archive) customs without losing history.

A split planner where I create splits, give each an ordered rotation of split days, put exercises on each split day with target sets and reps, reorder everything, and mark one split active. The Today screen shows the active split's next split day (from the phase 2 rotation rule) with its exercises and targets. Starting a workout from it is phase 4.

The app gets a bottom tab bar: Today, Exercises, Splits.

## User Stories

Exercise library: browsing

1. As a lifter, I want a library of several hundred built-in exercises already there on first sign-in, so that I don't have to type in every lift myself.
2. As a lifter, I want to search exercises by name, so that I can find Bench Press in a couple of keystrokes.
3. As a lifter, I want search to ignore case and match every word I type in any order, so that "press bench" and "Bench press" both find Barbell Bench Press.
4. As a lifter, I want names that start with what I typed listed first, then the rest alphabetically, so that the obvious match is at the top.
5. As a lifter, I want to filter the library by primary muscle, so that I can browse all chest exercises.
6. As a lifter, I want search and the muscle filter to work together, so that "curl" + biceps narrows to biceps curls.
7. As a lifter, I want search to respond instantly as I type, even on gym Wi-Fi, so that finding an exercise never slows me down.
8. As a lifter, I want each exercise in the list to show its name, a thumbnail and its primary muscles, so that I can tell similar exercises apart.
9. As a lifter, I want my custom exercises marked as mine in the list, so that I can tell them from built-ins.
10. As a lifter, I want a clear empty state when nothing matches, so that I know to change the search or add a custom exercise.
11. As a lifter, I want to open an exercise and see its image, primary muscles, equipment, whether it's compound, and step-by-step instructions, so that I can check my form.
12. As a lifter, I want exercise images to load from the app's own storage, so that the library keeps working if the source repo changes.
13. As a lifter, I want images to load only as they scroll into view, so that the library opens fast on a phone.
14. As a lifter, I want stretches and cardio left out of the library, so that it only lists lifts I can log as weight × reps.

Exercise library: custom exercises

15. As a lifter, I want to add a custom exercise with a name, primary muscles, equipment, compound toggle and optional instructions, so that machines at my gym that aren't in the library can be logged.
16. As a lifter, I want to pick muscles and equipment from the same lists the built-ins use, so that my customs show up under the same muscle filter.
17. As a lifter, I want a custom exercise to need a name and at least one primary muscle, so that it can always be found by name and by muscle.
18. As a lifter, I want to edit my custom exercises, so that I can fix a typo or change the compound flag.
19. As a lifter, I want built-in exercises to be read-only, so that the shared library can't be broken by mistake.
20. As a lifter, I want a "Duplicate" action on a built-in that creates an editable custom copy with the same muscles, equipment, instructions, compound flag and image, so that I can tweak a built-in without starting from scratch.
21. As a lifter, I want the duplicate to open straight into editing with a name that shows it's a copy, so that I can rename it right away.
22. As a lifter, I want to delete a custom exercise, so that it stops cluttering search.
23. As a lifter, I want deleting a custom exercise to archive it (hidden from search and the picker) rather than erase it, so that my past sets on it are kept.
24. As a lifter, I want to be asked to confirm before a custom exercise is deleted, so that I don't remove one by accident.
25. As a lifter, I want an archived exercise that is still on a split day to stay there marked as archived, so that my split doesn't silently change and I can remove it myself.
26. As a lifter, I want nobody else to see or edit my custom exercises, so that my library is private.

Split planner

27. As a lifter, I want to see all my splits with the active one marked, so that I know which plan I'm on.
28. As a lifter, I want to create a split by giving it a name, so that I can set up PPL, an Arnold split or a Bro split.
29. As a lifter, I want my first split to become active automatically, so that Today works without an extra step.
30. As a lifter, I want to rename a split, so that I can fix its name later.
31. As a lifter, I want to mark a different split active, which makes the previous one inactive in the same step, so that I can switch plans without ever having two active.
32. As a lifter, I want to be able to have no active split, so that Today can be empty while I'm between plans.
33. As a lifter, I want to delete a split after confirming, so that old plans don't pile up.
34. As a lifter, I want deleting a split or split day to keep my past workouts, so that history never depends on my current plans.
35. As a lifter, I want to add split days to a split with a name (Push, Pull, Legs), so that the split has a rotation.
36. As a lifter, I want to rename and delete split days, so that I can reshape the rotation.
37. As a lifter, I want to reorder split days, so that the rotation goes in the order I train.
38. As a lifter, I want to add exercises to a split day from a picker with the same search and muscle filter as the library, so that adding exercises is quick.
39. As a lifter, I want the picker to hide archived exercises, so that I don't plan with exercises I've deleted.
40. As a lifter, I want to create a custom exercise from the picker when search finds nothing, so that I don't lose my place in the split.
41. As a lifter, I want each split day exercise to have target sets and target reps, with sensible defaults (3 × 10), so that I only change them when they differ.
42. As a lifter, I want to edit target sets and reps inline, so that adjusting a target takes one or two taps.
43. As a lifter, I want target sets and reps to be whole numbers of at least 1, so that a target is always meaningful.
44. As a lifter, I want to reorder exercises within a split day, so that the list matches the order I lift.
45. As a lifter, I want to remove an exercise from a split day, so that I can drop a lift from my plan.
46. As a lifter, I want every change to save as I make it, with a clear message if a save fails, so that I never lose an edit or wonder whether it stuck.
47. As a lifter, I want nobody else to see or change my splits, so that my plans are private.

Today

48. As a lifter, I want the Today screen to show my active split's next split day (the one after my last finished workout's split day, wrapping around), so that I know what to train without counting.
49. As a lifter, I want Today to show that split day's exercises with their target sets × reps, so that I can see the plan at a glance.
50. As a lifter, I want Today to show the first split day when I haven't finished a workout on this split yet, so that a new split starts at the beginning.
51. As a lifter, I want Today to tell me when I have no splits, no active split, or an active split with no split days, and link me to the planner, so that I know what to do next.
52. As a lifter, I want to still be able to sign out, so that the phase 1 behaviour isn't lost behind the new navigation.

Navigation and feel

53. As a lifter, I want a bottom tab bar (Today, Exercises, Splits) sized for my thumb, so that I can move around one-handed.
54. As a lifter, I want each tab to keep its place (search text, open split) when I switch tabs, so that I don't redo work.
55. As a lifter, I want loading and error states on every screen that reads data, so that a slow connection never looks like an empty library.

Owner / operator

56. As the owner, I want a repeatable seed script that loads free-exercise-db into the hosted project, so that the library can be rebuilt or refreshed.
57. As the owner, I want re-running the seed to update built-ins in place rather than duplicate them, so that it's safe to run twice.
58. As the owner, I want the seed to copy each exercise's image into Supabase Storage, so that we never hotlink GitHub.
59. As the owner, I want the seed to print the compound flag of the main lifts, so that I can spot-check them by hand.
60. As the owner, I want the privileged key the seed needs kept out of the app bundle and out of git, so that it never leaks.

## Implementation Decisions

Schema (one new additive migration; pushing it needs the owner's approval)

- A public Storage bucket for exercise images. Only the service role writes to it (no insert/update/delete policies for `authenticated` or `anon`); reads are by public URL. Public is fine: the images are dataset images, not user data.
- A `set_active_split(split_id)` SQL function (security invoker, so RLS applies) that, in one transaction, makes the given split the user's only active split; passing null leaves none active. It fails if the split isn't the caller's. The partial unique index on active splits stays as the backstop. This is the one way clients change the active split, so the Swift client reuses it.
- No other table changes. `exercises`, `splits`, `split_days` and `split_day_exercises` already exist with RLS from phase 1.

Seed

- A one-off owner-run Node script (TypeScript run by Node's built-in type stripping, no new dependency), outside `src/`. It uses a service-role key read from `.env.local` under a non-`VITE_` name, so Vite never bundles it.
- It reads free-exercise-db's combined exercise JSON and images from a pinned commit (not a moving branch), so reruns are reproducible.
- Skipped categories: `stretching` and `cardio` (timed or not weight × reps; out of scope for v1). Everything else is seeded.
- Mapping (the pure, unit-tested part): name → `name`; `primaryMuscles` → `primary_muscles`; `equipment` → `equipment` (null stays null); `instructions` (array) → `instructions` joined with newlines; `mechanic` `compound` → `is_compound` true, anything else false, then a small hand-checked override table keyed by dataset id wins; `owner_id` null; `archived_at` null.
- Built-in ids are deterministic UUIDs derived from the dataset id (UUIDv5 under a fixed project namespace), so reruns upsert by id and never duplicate, and every client can name a built-in the same way. No `source_id` column.
- Images: only the dataset's first image per exercise is copied, at a path named by the built-in's id. `image_url` stores the full public URL. Uploads overwrite on rerun.
- After seeding, the script prints the compound flag for a fixed list of main lifts (squat, front squat, bench, incline bench, deadlift, Romanian deadlift, overhead press, barbell row, pull-up, chin-up, dip, hip thrust, lunge) for the owner to spot-check; any fix goes into the override table.
- The seed is outward-facing (writes to the hosted project): an agent runs it only with the owner's approval, or the owner runs it.

Domain (pure, under the existing single entry point)

- Muscle and equipment vocabularies as plain constant lists matching the dataset's values (17 muscles; equipment such as barbell, dumbbell, cable, machine, body only, kettlebells, bands, e-z curl bar, other). Custom exercises pick from these lists.
- `searchExercises(exercises, query, muscle | null)`: excludes archived exercises; case-insensitive; every whitespace-separated query word must appear somewhere in the name; with a muscle, keeps exercises whose primary muscles include it; orders names that start with the full query first, then alphabetically (case-insensitive), ties broken by id so the order never depends on input order. Empty query + no muscle returns all non-archived exercises alphabetically.
- Custom exercise input validation: trimmed name not empty, at least one primary muscle, muscles and equipment from the vocabularies. Returns field-level failures in the same style as phase 2's set input validation.
- Split day exercise target validation: target sets and target reps are whole numbers ≥ 1 (with a sensible upper bound, e.g. 99). Defaults 3 sets × 10 reps live in the domain.
- Today uses the existing `nextSplitDay`; no new rotation logic.

Data layer (UI never calls Supabase directly)

- `ExerciseRepository`:
  - `list()` → every exercise the user can read (built-ins + own customs, archived included so history and split days can still name them). Loaded once per signed-in session and searched in memory; several hundred rows is small.
  - `createCustom(input)`, `updateCustom(id, input)`, `duplicate(builtInId)` → the new custom, `archive(id)`.
  - Results follow the body weight repository's shape: `{ ok: true, ... } | { ok: false, error }` with errors such as `invalid-input`, `not-found` (missing, not mine, or built-in), `not-signed-in`, `unknown`. Reads throw on failure like the body weight `list()`.
  - Exercise type (plain, Swift-portable): id, name, primaryMuscles, equipment (nullable), imageUrl (nullable), instructions (nullable), isCompound, isBuiltIn, archivedAt (nullable).
- `SplitRepository`:
  - `list()` → the user's splits as plain trees: split (id, name, isActive) → split days ordered by position (id, name, position) → split day exercises ordered by position (id, exercise id, exercise name, exercise archived flag, position, targetSets, targetReps).
  - Writes: create/rename/delete split; `setActive(splitId | null)` via the SQL function; add/rename/delete split day; reorder split days; add/update targets/remove split day exercise; reorder split day exercises.
  - Creating a user's first split makes it active.
  - Reorders take the full new order of ids and rewrite positions as 0..n−1 in a single request. Adds append at the end. Deletes don't renumber (gaps are harmless; positions only sort).
  - Deleting a split or split day relies on existing cascades; past workouts keep their data and their `split_day_id` becomes null (existing `on delete set null`).
- `WorkoutRepository` (started now, grown in phase 4): one read, the user's finished workouts as rotation refs (split day id, ended at), for Today.
- All three are exported from the data layer's single public surface alongside the existing repositories.

UI

- Bottom tab bar: Today, Exercises, Splits. Navigation is plain React state (a small per-tab screen stack), no router dependency. Each tab keeps its state when switching.
- Exercises tab: search box + muscle filter chips + list (lazy-loaded thumbnails) → exercise detail → edit (customs) or Duplicate (built-ins) → archive with confirm. "New exercise" button.
- Splits tab: split list (active marked) → split editor: split days with move up/down, rename, delete; each day's exercises with inline target sets × reps steppers/inputs, move up/down, remove, and "Add exercise" opening the shared exercise picker. Move up/down buttons rather than drag-and-drop (reliable on iOS Safari, still 1 tap). Archived exercises on a split day show an "archived" marker.
- Today tab: active split name, next split day name, its exercises with targets, or the right empty state linking to Splits. Sign-out lives here (top-right account control). No Start button yet (phase 4).
- Saves happen per change; on failure the screen shows an inline error and the previous value is restored. No offline queue.

## Testing Decisions

- Good tests exercise external behaviour through a public interface: given inputs, assert outputs or observable database state. They never reach into private helpers, internal state or how a query is built, so a refactor that keeps behaviour keeps the tests green.
- Seam 1 — Domain (existing seam): Vitest tests through the domain's single entry point for `searchExercises` (word matching, case, muscle filter, archived exclusion, ordering and tie-breaks, empty query), custom exercise validation, and target validation/defaults. Prior art: the phase 2 domain tests and their test-data builders.
- Seam 2 — Data repositories (existing seam): contract tests against the hosted project through `ExerciseRepository`, `SplitRepository` and `WorkoutRepository`, signed in as test users A and B. Cover: built-ins readable and read-only; custom create/update/duplicate/archive; archived still returned by `list()`; B can't read or change A's customs or splits; `setActive` swaps atomically and rejects another user's split; first split becomes active; reorders produce the requested order; deleting a split day leaves a finished workout with a null split day. Prior art: the existing `*.contract.test.ts` files and their test-client helpers; tests create only test-user rows and clean them up. Tests needing a built-in use a seeded one by its deterministic id, so the seed must have run first.
- Seam 3 — Seed mapping: a Vitest unit test of the pure record → row mapping (category skip, mechanic → compound, override wins, instructions joined, null equipment, deterministic id is stable). The upload itself is verified by running the seed and spot-checking counts, a few images, and the printed compound list.
- UI is checked by hand on the laptop and on iPhone Safari over home Wi-Fi (`vite --host`); no component tests (no React testing library in the stack).
- Verify with `tsc --noEmit` and `vitest run`.

## Out of Scope

- Starting, logging or finishing workouts, the timer, Last time / Heaviest ever on screen: phase 4.
- PR badges, progress charts, body weight screens: phase 5.
- Uploading images for custom exercises (a duplicate reuses the built-in's image; other customs have none).
- Restoring (un-archiving) an archived exercise.
- Split templates or presets (PPL etc. pre-built); users build their own.
- Drag-and-drop reordering.
- Secondary muscles, exercise categories, force/level fields from the dataset.
- Stretching and cardio exercises.
- Copying or sharing splits between users.
- Offline caching of the library beyond the in-memory session load; JSON export (phase 6).

## Further Notes

- Owner actions this phase: add the service-role key to `.env.local` (and its name, empty, to `.env.example`); approve the migration push (`supabase db push --remote --yes`); approve or run the seed; spot-check the printed compound list.
- The deterministic built-in ids and `set_active_split` are part of the backend contract the Swift and Garmin clients will reuse.
- Carry-forward for phase 4 (in `.scratch/carry-forward.md`) still applies: set renumbering RPC, `completed_at` for sets added to old workouts, and timestamps from one clock.
- Archived exercises stay readable everywhere history or split days need their name; only search and the picker hide them.
