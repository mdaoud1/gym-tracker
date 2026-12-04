# Spec: Phase 4 — Workout logger, Last time and timer

Status: ready-for-agent

## Problem Statement

After phase 3 I have a library and splits, and Today tells me which split day is next, but I still can't log anything. At the gym I'm back to the Notes app: typing weights and reps by hand, scrolling to find what I lifted last time, and timing rests on my watch. The whole point of the app (logging a set in 1–2 taps) doesn't exist yet.

## Solution

From Today I start the next split day (its exercises and targets are copied into the workout) or an empty workout. The workout screen lists its exercises. Each one shows **Last time** and **Heaviest ever**, the split day's target as a hint, the sets I've logged, and an entry row prefilled from my previous set (or Last time). Logging a set is one tap on "Log set" when the prefill is right; −/+ change the weight by 5 lb, and reps, RPE and the warm-up flag are one tap away. Logged sets can be edited or deleted inline. I can add, remove and reorder exercises.

A Rest/Active timer sits at the top: one big button flips the phase, showing the current phase's elapsed time and the running Active and Rest totals. Everything is computed from stored timestamps, so killing the app or locking the phone never loses time. Finish closes the current phase, saves the totals and ends the workout, and Today moves on to the next split day. Discard throws an in-progress workout away.

If I kill the app mid-workout, reopening it resumes the workout. On bad gym signal, sets appear at once and keep retrying in the background; a set that keeps failing shows a "not saved" marker.

A new History tab lists my finished workouts; opening one shows the same screen, where I can still fix sets and exercises.

## User Stories

Starting a workout

1. As a lifter, I want a "Start" button for the next split day on Today, so that I can begin my planned workout in one tap.
2. As a lifter, I want the workout to get a copy of the split day's exercises in order with their target sets × reps, so that I don't have to add them by hand.
3. As a lifter, I want later edits to my split not to change a workout already started or finished, so that my history shows what I actually planned and did.
4. As a lifter, I want to start an empty workout, so that I can train off-plan or without any split.
5. As a lifter, I want an empty workout to be possible even when I have no splits or no active split, so that the app is useful before I plan anything.
6. As a lifter, I want an archived exercise still on the split day to be copied into the workout with its archived marker, so that what I see matches my split and I can remove it myself.
7. As a lifter, I want only one workout in progress at a time, so that I never log into the wrong one.
8. As a lifter, I want Today to show my in-progress workout instead of the Start buttons, so that I always land on the workout I'm in the middle of.
9. As a lifter, I want a workout to start in the Active phase with zero totals, so that the timer is running from the moment I begin.

Resuming and discarding

10. As a lifter, I want my in-progress workout to reopen exactly as I left it after the app is killed or the phone restarts, so that I never lose a session.
11. As a lifter, I want the timer to show the right elapsed time after resuming, so that time while the app was closed still counts.
12. As a lifter, I want to discard an in-progress workout after confirming, so that a workout started by mistake leaves no trace.
13. As a lifter, I want a discarded workout not to affect Today's next split day, so that the rotation doesn't skip a day.

Exercises in a workout

14. As a lifter, I want to add any non-archived exercise to the workout from the same picker the split planner uses, so that I can do extra work.
15. As a lifter, I want exercises added during the workout to go at the end, so that the planned order is kept.
16. As a lifter, I want to move an exercise up or down, so that the list matches the order I'm actually doing things in.
17. As a lifter, I want to remove an exercise from the workout, confirming first if it has logged sets, so that I can drop something I'm skipping without losing sets by accident.
18. As a lifter, I want each exercise to show its name, and its archived marker when archived, so that I know what I'm logging.

Logging sets

19. As a lifter, I want a set entry row under each exercise with weight, reps, optional RPE and a warm-up toggle, so that I can log the set right where I see the exercise.
20. As a lifter, I want the entry row prefilled from my previous set of that exercise in this workout, so that logging the same weight and reps again is one tap.
21. As a lifter, I want the first set of an exercise prefilled from Last time's first set, so that I start from what I did before.
22. As a lifter, I want an exercise with no previous set and no Last time to prefill the split day's target reps with an empty weight, so that I only have to type the weight.
23. As a lifter, I want RPE never prefilled, so that I don't log an effort rating I didn't actually feel.
24. As a lifter, I want −/+ buttons that change the weight by 5 lb from whatever is entered, so that small jumps are one tap.
25. As a lifter, I want to type any weight (up to two decimals), so that 2.5 lb plates and odd machine stacks work.
26. As a lifter, I want 0 lb to be valid, so that bodyweight exercises log as added load 0.
27. As a lifter, I want the weight field labelled in lb with a per-dumbbell hint on dumbbell exercises and an added-load hint on bodyweight exercises, so that I log weights the same way every time.
28. As a lifter, I want RPE limited to 1–10 in half steps, so that I can't log a meaningless value.
29. As a lifter, I want invalid input (negative weight, zero reps, bad RPE) to be refused with a short message on the field, so that nothing the database would reject is ever queued.
30. As a lifter, I want a logged set to appear in the list instantly with its set number, so that logging feels immediate even on bad signal.
31. As a lifter, I want warm-up sets shown greyed, so that I can tell them from working sets at a glance.
32. As a lifter, I want to see "2 / 3 sets" against the split day's target, so that I know how many sets are left.
33. As a lifter, I want the split day's target shown as a hint (e.g. "Target 3 × 10"), so that I remember the plan without leaving the screen.

Editing and deleting sets

34. As a lifter, I want to tap a logged set to edit its weight, reps, RPE or warm-up flag inline, so that typos are a quick fix.
35. As a lifter, I want to delete a logged set from its inline editor, so that a set logged by mistake goes away.
36. As a lifter, I want the remaining sets renumbered 1..n after a delete, so that set numbers never have gaps.
37. As a lifter, I want editing a set to keep its original logged time, so that fixing a typo never changes PR order.

Bad signal

38. As a lifter, I want every change (log, edit, delete set; add, remove, reorder exercise; timer toggle; notes) saved in the background in the order I made it, so that the database ends up exactly as I see it.
39. As a lifter, I want failed saves retried automatically, so that a few seconds without signal fix themselves.
40. As a lifter, I want a set (or other change) that keeps failing to show a "not saved" marker, so that I know it isn't stored yet.
41. As a lifter, I want to tap "not saved" to retry immediately, so that I can push it through once I have signal.
42. As a lifter, I want a retried save never to create a duplicate set, so that a save that actually reached the server isn't logged twice.
43. As a lifter, I want a banner while changes are unsaved, so that I know not to kill the app yet.

Last time and Heaviest ever

44. As a lifter, I want each exercise to show a "Last time" line with the date and the sets from the most recent earlier finished workout that included it, so that I know what to beat.
45. As a lifter, I want Last time's warm-ups greyed, so that I focus on the working sets.
46. As a lifter, I want a "Heaviest ever" line with weight × reps and date of my heaviest working set, so that I know my best.
47. As a lifter, I want Heaviest ever to update as soon as I log a heavier set in this workout, so that I see when I've just beaten it.
48. As a lifter, I want both lines hidden or saying "First time" when there is no history, so that a new exercise isn't confusing.
49. As a lifter, I want Last time and Heaviest ever to work for archived exercises too, so that history is never hidden.

Timer

50. As a lifter, I want one big button that flips between REST and ACTIVE, so that switching phase is one tap with sweaty hands.
51. As a lifter, I want to see the current phase and how long it has run (m:ss, h:mm:ss past an hour), so that I know how long I've rested.
52. As a lifter, I want running Active and Rest totals shown, so that I see how the session is going.
53. As a lifter, I want the phase and its start saved on the workout at each toggle, so that the timer survives the app being backgrounded, locked or killed.
54. As a lifter, I want elapsed time computed from timestamps, not a counter, so that it is always correct after the phone wakes up.
55. As a lifter, I want the timer to keep showing on screen while I scroll the exercises, so that it's always one tap away.

Finishing

56. As a lifter, I want a Finish button that asks me to confirm, so that I don't end a workout by accident.
57. As a lifter, I want Finish to close the current phase into its total and save the final Active and Rest totals and end time, so that the workout's timing is complete.
58. As a lifter, I want Finish to wait for unsaved changes and tell me if some still can't be saved, so that I never finish a workout with missing sets.
59. As a lifter, I want Today to move on to the next split day straight after I finish, so that tomorrow's plan is ready.
60. As a lifter, I want the finished workout's sets to show up as Last time in my next workout, so that progression works from day one.

History and editing finished workouts

61. As a lifter, I want a History tab listing my finished workouts newest first with date, split day name (or "Workout"), duration and set count, so that I can find a past session.
62. As a lifter, I want to open a finished workout and see its exercises, sets, notes and timer totals, so that I can review it.
63. As a lifter, I want to edit, add and delete sets and add, remove and reorder exercises in a finished workout, so that I can fix mistakes after the fact.
64. As a lifter, I want a set added to a finished workout to count as logged at that workout's end, so that it never looks newer than sets I've logged since and PRs stay in the right order.
65. As a lifter, I want a finished workout's timer to be shown but not editable, so that totals stay honest.
66. As a lifter, I want a finished workout's Last time to be the workout before it, so that reviewing an old session shows what I was trying to beat back then.

Notes

67. As a lifter, I want a free-text notes field on the workout, so that I can write how it felt or what hurt.

Privacy

68. As a lifter, I want nobody else to see or change my workouts, sets or timer, so that my training log is private.

## Implementation Decisions

Decisions on the phase 4 carry-forward notes

- **One clock.** Every workout and set timestamp (`started_at`, `phase_started_at`, `ended_at`, `completed_at`) is set by the client from the device clock and sent explicitly; the database defaults are never relied on for new rows. The timer's `now` comes from the same clock, so elapsed time is never skewed against the server and `ended_at >= started_at` always holds.
- **`completed_at` for sets.** A set logged in an in-progress workout gets the client's now. A set added to a finished workout gets that workout's `ended_at`, so it sorts inside that workout (ties broken by set number, then id) and never counts as newer than later workouts. Editing a set never changes its `completed_at`.
- **Set renumbering.** Deleting a set goes through a SQL function that, in one transaction, defers the set number uniqueness constraint, deletes the set and renumbers that workout exercise's remaining sets 1..n in their existing order. Sets are never upserted on (workout exercise, set number).
- **Rotation refresh.** Today's finished workouts are refreshed after Finish (and after Discard, harmlessly).

Schema (one new additive migration; pushing it needs the owner's approval)

- `workout_exercises` gains nullable `target_sets` and `target_reps` (same 1–99 whole-number checks as split day exercises). Copied from the split day when the workout starts; null for exercises added during or after the workout. This keeps the target hint stable when the split is later edited.
- `start_workout(split_day_id uuid null, started_at timestamptz)` SQL function (security invoker, so RLS applies): in one transaction inserts the caller's workout (Active phase, phase start = started_at, zero totals) and, when a split day is given, copies its exercises with positions and targets. Fails when the caller already has a workout in progress (existing partial unique index) or the split day isn't theirs. Returns the new workout id.
- `delete_set(set_id uuid)` SQL function (security invoker): as above. Deleting a set that no longer exists succeeds (idempotent for retries) and still leaves the remaining sets numbered 1..n.
- No other table changes. Both functions are part of the backend contract the Swift and Garmin clients reuse.

Domain (pure, under the existing single entry point)

- Existing and reused as is: `startTimer`, `toggleTimer`, `finishTimer`, `currentPhaseElapsed`, `runningTotals`, `lastTime`, `heaviestEver`, `validateSetInput`, `stepWeight`, `prefillSet`.
- New: `nextSetNumber(sets)` (max + 1, 1 when none); `renumberSets(sets)` (1..n by current order, mirrors `delete_set` so the optimistic list matches the database); `newSetCompletedAt(workout, now)` (now when in progress, else the workout's ended-at); `formatDuration(seconds)` (`m:ss` under an hour, `h:mm:ss` from an hour).
- `prefillSet` takes the workout exercise's copied `target_reps`, not the split day's current value.

Data layer

- `WorkoutRepository` grows (plain, Swift-portable types; results follow the existing `{ ok: true, … } | { ok: false, error }` shape with errors `invalid-input`, `not-found`, `conflict` (a workout already in progress), `not-signed-in`, `unknown`; reads throw):
  - `listFinished()` (existing, rotation refs).
  - `getInProgress()` → the in-progress workout or null.
  - `get(workoutId)` → a workout tree: id, split day id and current split day name (null if deleted or empty), started-at, ended-at, timer state, notes, and workout exercises by position (id, exercise id, name, archived flag, is-compound, equipment, position, target sets/reps or null, and sets by set number).
  - `listFinishedSummaries()` → for History: id, started-at, ended-at, split day name or null, active + rest seconds, working and warm-up set count; newest first.
  - `exerciseHistory(exerciseIds)` → every logged set of those exercises across the user's workouts as `HistorySet`s, for Last time and Heaviest ever.
  - `start(splitDayId | null, startedAt)` via `start_workout`.
  - `addExercise(workoutId, exerciseId, id)`, `removeExercise(workoutExerciseId)`, `reorderExercises(workoutId, ids)` (full new order, positions 0..n−1 in one write, like phase 3).
  - `logSet(set)` with a client-generated id; a duplicate-id error on retry counts as success. `updateSet(id, input)`; `deleteSet(id)` via `delete_set`.
  - `saveTimer(workoutId, timerState)`, `saveNotes(workoutId, notes)`.
  - `finish(workoutId, endedAt, totals)` sets ended-at and final totals, closing the phase; `discard(workoutId)` deletes an in-progress workout (cascades).
- Client-generated UUIDs for new workout exercises and sets make every insert safely retryable.

Workout session (new framework-free module, used by the UI through a thin React hook)

- Holds the open workout's state and applies every change optimistically, then enqueues the write.
- One serial write queue per open workout: writes run in the order made, so a delete never overtakes the insert it depends on.
- A failing write is retried with backoff (about 1 s doubling to a 30 s cap) for as long as the app is open. After 3 failed attempts the item it belongs to (set, exercise, timer, notes) is marked "not saved"; "retry now" restarts the backoff immediately. A write the server rejects as invalid (not a network failure) is not retried: the change is rolled back and an error shown.
- Exposes whether anything is unsaved, for the banner. Nothing is persisted locally: unsaved changes are lost if the app is killed (accepted, per the brief).
- `finish` first drains the queue; if writes are still failing it reports that and does not finish. `discard` drops pending writes and deletes the workout.
- Takes a clock and a scheduler so tests can control time.

UI

- Tabs become Today, History, Exercises, Splits.
- Today: with no workout in progress, "Start {split day}" under the next split day and "Start empty workout" (also shown in the no-splits / no-active-split / no-days states). With a workout in progress, Today shows the workout screen.
- Workout screen: sticky header with phase, current phase elapsed, Active and Rest totals, the phase toggle button, and Finish. Display refreshes once a second for rendering only; values always come from the timer functions and the stored state. Then the exercise cards, "Add exercise", notes, and Discard (in progress only, with confirm).
- Exercise card: name (+ archived marker), move up/down, remove, Last time line (warm-ups greyed), Heaviest ever line, target hint with "n / target sets", logged sets (warm-ups greyed, tap to edit inline, delete inside the editor, "not saved" marker when failing), and the entry row: weight with −/+, reps, RPE (optional, 1–10 in half steps), warm-up toggle, "Log set". Weight hint per dumbbell / added load by equipment.
- History: finished workouts newest first → the same workout screen in finished mode (timer read-only, no Discard, no Finish).
- Last time and Heaviest ever are computed in the domain from `exerciseHistory` merged with the session's own sets, so they update as sets are logged.

## Testing Decisions

- Good tests exercise external behaviour through a public interface: given inputs, assert outputs or observable state. They never reach into private helpers, internal state or how a query is built, so a refactor that keeps behaviour keeps the tests green.
- Seam 1 — Domain (existing): Vitest through the domain's single entry point for `nextSetNumber`, `renumberSets`, `newSetCompletedAt` and `formatDuration`, plus any changed prefill behaviour. Prior art: the phase 2 and 3 domain tests and the test-data builders.
- Seam 2 — `WorkoutRepository` contract tests against the hosted project (existing), signed in as test users A and B: start from a split day copies exercises, order and targets, and later split edits don't change it; start empty; a second start is a `conflict`; start with B's split day fails; log/edit sets; a retried `logSet` with the same id doesn't duplicate; `deleteSet` renumbers 1..n and is idempotent; add/remove/reorder exercises; save timer and notes; finish sets ended-at and totals and the workout appears in `listFinished` and `listFinishedSummaries`; discard removes everything; `getInProgress` and `get` return the tree; `exerciseHistory` returns `HistorySet`s with the right workout context; B can't read or change any of A's. Prior art: the existing `*.contract.test.ts` files and their test-client helpers; tests create only test-user rows and clean them up.
- Seam 3 — Workout session (new), Vitest with a fake in-memory `WorkoutRepository`, fake timers and a fake clock: changes appear immediately; writes run in order; retry with backoff; "not saved" after 3 failures; retry now; rejected writes roll back; unsaved flag; finish drains or refuses; discard; a set added to a finished workout gets its ended-at.
- UI is checked by hand on the laptop and iPhone Safari over home Wi-Fi (`vite --host`), including killing the app mid-workout and toggling airplane mode while logging. No component tests.
- Verify with `tsc --noEmit` and `vitest run`.

## Out of Scope

- PR badges, PR lists, progress charts, body weight screens: phase 5.
- Countdown timers, rest alerts, notifications, editing a finished workout's timer or start/end times.
- A persistent offline queue (unsaved changes don't survive the app being killed).
- Deleting a finished workout; un-finishing a workout.
- Supersets, drag-and-drop reordering, per-set notes, plate calculator.
- Auto-switching the timer phase when a set is logged.
- Timed or cardio exercises, assisted (negative) weights.
- JSON export and loading/empty-state polish: phase 6.

## Further Notes

- Owner actions this phase: approve the migration push (`supabase db push --remote --yes`), then the hand check on the iPhone.
- The device clock is the source of truth for workout timestamps; a phone with a badly wrong clock would log wrong dates (acceptable for a personal app).
- `start_workout`, `delete_set` and the copied targets on `workout_exercises` are the backend contract the Swift and Garmin clients reuse; the Garmin app's timer and set logging map onto the same calls.
