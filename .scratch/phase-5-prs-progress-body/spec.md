# Spec: Phase 5 — PR badges, progress charts and body weight

Status: ready-for-agent

## Problem Statement

The owner can log workouts, but the app still says nothing about how they're doing. When they hit a PR mid-workout, the app doesn't mark it, so they have to remember their records or dig through History. They can't see whether an exercise is trending up without reading old workouts one by one. Body weight is stored in the backend, but there is no screen to log it or see its trend, so it still lives in the Notes app.

## Solution

- **PR badges**: every working set that currently holds a PR gets one badge as soon as it's logged, in the in-progress workout and in finished workouts opened from History. Tapping the badge lists every PR the set holds.
- **Exercise PRs and progress**: an exercise's detail screen gains a PR list (current best per PR type, plus a dated 1RM history for compound exercises) and a line chart of the top set from each finished workout. Tapping a chart point shows weight × reps and the date.
- **Body weight**: a new Body tab to log body weight for a date (logging again on a date replaces that entry), see past entries, delete a mistaken one, and view a trend line chart.

All of this is computed from logged sets with the phase 2 domain rules (`setPrs`, `prList`, `progressSeries`). PRs are never stored and the schema doesn't change.

## User Stories

### PR badges while logging
1. As a lifter, I want a badge to appear on a set the moment I log it if it's a PR, so that I get instant feedback without checking anything.
2. As a lifter, I want the badge to show even while the set is still saving or marked "not saved", so that bad signal doesn't hide a PR.
3. As a lifter, I want only working sets to get badges, so that warm-ups never count as records.
4. As a lifter, I want one badge per set, chosen by priority 1RM > Heaviest > Most reps, so that the set list stays readable.
5. As a lifter, I want each badge type to look distinct (label and colour), so that I can tell a 1RM from a reps PR at a glance.
6. As a lifter, I want to tap a badge and see every PR that set holds (for example "Heaviest: 225 lb" and "Most reps at 225 lb: 5"), so that I know exactly what I beat.
7. As a lifter, I want a set to lose its badge when a later set beats its record, so that badges point at my current bests.
8. As a lifter, I want a 1RM on a compound exercise to keep its badge after a later heavier single, so that my 1RM history on the main lifts stays visible.
9. As a lifter, when I tap a compound 1RM badge that has since been beaten, I want it shown as a past 1RM, so that I don't mistake it for my current best.
10. As a lifter, I want badges to update right away when I edit a set's weight, reps or warm-up flag, or delete a set, so that badges always match what's logged.
11. As a lifter, I want ties to never earn a badge, so that matching a record isn't treated as beating it.
12. As a lifter, I want my first ever working set on an exercise to show as a Heaviest PR and my first single as a 1RM, so that a new exercise starts its records straight away.
13. As a lifter, I want a Most reps PR only when I beat an earlier working set at exactly that weight, so that a first set at a new weight isn't called a reps PR.
14. As a lifter, I want badges computed against my whole history of that exercise across all workouts, so that a PR means an all-time PR.
15. As a lifter, I want a set I add to an old finished workout to be judged as of that workout's end time, so that back-filling an old workout doesn't steal PRs from newer workouts.
16. As a lifter, I want finished workouts opened from History to show badges the same way, so that I can look back at where my records were set.
17. As a lifter, I want badges to be small and to stay out of the way of logging, so that logging a set still takes one or two taps.

### Exercise PR list
18. As a lifter, I want an exercise's detail screen to list my current Heaviest PR (weight × reps, date), so that I know the number to beat.
19. As a lifter, I want the current 1RM (weight, date) on the PR list, so that I know my heaviest single.
20. As a lifter, I want the current Most reps record at each weight I've lifted, heaviest weight first, so that I can pick a weight and try to beat its reps.
21. As a lifter, I want a dated 1RM history on compound exercises, oldest first, so that I can see my main lifts climbing over time.
22. As a lifter, I want isolation exercises to show no 1RM history, so that the list stays short where it doesn't matter.
23. As a lifter, I want the PR list to agree exactly with the badges in my workouts, so that I can trust both.
24. As a lifter, I want a clear empty state when an exercise has no working sets yet, so that I know why the list is blank.
25. As a lifter, I want the PR list to include sets from my in-progress workout, so that a PR I just hit shows up right away.
26. As a lifter, I want the PR list and chart to load fresh each time I open the exercise, so that new sets show up without restarting the app.
27. As a lifter, I want a load error with a retry button if the history can't be fetched, so that a bad connection doesn't leave a blank screen.
28. As a lifter, I want PRs and progress on built-in and custom exercises alike, so that every exercise I log is tracked.

### Progress chart
29. As a lifter, I want a line chart of each exercise's top set over time, so that I can see whether I'm progressing.
30. As a lifter, I want one point per finished workout, at that workout's heaviest working set (ties go to more reps), so that each point shows that day's best effort.
31. As a lifter, I want warm-ups left out of the chart, so that light sets don't drag the line down.
32. As a lifter, I want the in-progress workout left out of the chart, so that a half-done workout doesn't show as a point.
33. As a lifter, I want to tap a point and see weight × reps and the date, so that I can read exact values on a phone.
34. As a lifter, I want the x-axis spaced by date, so that gaps between training blocks show up honestly.
35. As a lifter, I want the y-axis in pounds and fitted to my weights, so that small gains are visible.
36. As a lifter, I want a chart with one workout to show a single point, and an empty state with none, so that new exercises don't show a broken chart.
37. As a lifter, I want the chart to fit an iPhone screen in portrait and respond to touch, so that I can use it at the gym.

### Body weight
38. As a user, I want a Body tab in the bottom bar, so that logging body weight is one tap from anywhere.
39. As a user, I want to log my body weight in pounds for a date, defaulting to today, so that a daily weigh-in is quick.
40. As a user, I want the weight field prefilled with my latest entry, so that I usually change only a decimal or two.
41. As a user, I want to pick an earlier date, so that I can back-fill weigh-ins I missed.
42. As a user, I want future dates refused, so that I can't log a weigh-in that hasn't happened.
43. As a user, I want weights that are zero, negative, too big or have more than two decimals refused with a clear message, so that bad entries never reach my history.
44. As a user, I want logging on a date that already has an entry to replace it, so that correcting today's weigh-in is just logging again.
45. As a user, I want to be told when a save will replace an existing entry on that date, so that I don't overwrite something by accident.
46. As a user, I want a list of my entries, newest first, with date and weight, so that I can review recent weigh-ins.
47. As a user, I want to delete a mistaken entry, after confirmation, so that a typo doesn't stay in my trend.
48. As a user, I want a trend line chart of my body weight over time, spaced by date, so that I can see where it's heading.
49. As a user, I want to tap a chart point to see its weight and date, so that I can read exact values.
50. As a user, I want empty states for no entries (and a single point for one entry), so that the screen makes sense on day one.
51. As a user, I want a save error to keep what I typed and offer a retry, so that a bad connection doesn't lose my entry.
52. As a user, I want body weight kept completely separate from lifted weights and never used in lift metrics, so that the two never get mixed up.
53. As a user, I want only my own body weight visible to me, so that the invited people and I each see only our own data.

### Future clients
54. As the future Swift and Garmin developer, I want PR detail, body-weight validation and the body-weight series in the pure domain layer, so that the native apps can reimplement them 1:1.
55. As the future Swift developer, I want body-weight delete on the same table with the existing RLS, so that no backend change is needed for native clients.

## Implementation Decisions

### Domain (pure TS, single entry point; existing rules unchanged)
- **Set PRs gain a "current" view.** `SetPrs` gains `current: PrType[]`: the held types this set is still the current record for. It differs from `held` only for compound 1RMs that a later heavier single beat (still held as history, no longer current). The badge stays `held[0]`. The tap-to-list sheet shows each held type, marks past compound 1RMs as past, and labels Most reps with its weight. `prList` keeps its current behaviour and must still agree with `setPrs`.
- **Body-weight input validation (new).** `validateBodyWeightInput({ measuredOn, weightLb }, today)` returns a validation result shaped like the existing set-input and split-target validations (ok, or failures per field with a reason). Rules: weight > 0, ≤ `MAX_WEIGHT_LB`, at most two decimals; `measuredOn` is a real `YYYY-MM-DD` calendar date not after `today`. The caller passes `today` as a local `YYYY-MM-DD` string (the domain has no clock).
- **Body-weight series (new).** `bodyWeightSeries(entries)` returns chart points `{ measuredOn, weightLb }`, oldest date first, one per date. It is the single place that decides chart order, so the UI doesn't depend on the repository's sort order.
- Existing `setPrs`, `prList`, `progressSeries`, `topSet` and `historyWithViewedWorkout` are reused as they are. Badges in a workout come from `setPrs(historyWithViewedWorkout(loadedHistory, workout, exerciseId), isCompound)`, so pending and "not saved" sets get badges too, and edits and deletes recompute them immediately.
- A set added to a finished workout already gets that workout's `ended_at` as its `completed_at` (phase 4, `newSetCompletedAt`). PR ordering uses this, which settles the carry-forward question. No change needed.

### Data layer
- `BodyWeightRepository` gains `delete(id)` → ok or an error (`not-found` | `not-signed-in` | `unknown`). It's idempotent: deleting an entry that's already gone is ok. The existing `save` (upsert on user + date) and `list` don't change. The UI still never calls Supabase directly.
- Exercise PRs and progress load through the existing `WorkoutRepository.exerciseHistory([exerciseId])`, which returns finished and in-progress sets with workout context. No new workout repository methods.
- **No migration.** `body_weights` already allows delete on the user's own rows under RLS; PRs stay computed, not stored. The phase needs no `supabase db push`.

### UI
- **Workout screen** (in-progress and finished): each set row shows at most one PR badge (1RM / Heaviest / Reps, distinct colours) and never on warm-ups. Tapping it opens a small sheet listing the set's PRs from the domain view above. The card already loads exercise history; badges reuse it and need no extra fetch. Badge taps must not get in the way of the row's inline edit tap target.
- **Exercise detail screen**: new PR list section (Heaviest, 1RM, Most reps per weight, and for compound exercises a dated 1RM history) and a Progress chart section, fed by a hook that loads that one exercise's history each time the screen opens. Loading, error-with-retry and empty states are included.
- **Body tab**: a fifth bottom tab (Today, History, Exercises, Splits, Body). It has a log form (date input defaulting to the device's local today, weight prefilled from the latest entry, inline validation from the domain, and a "replaces the entry on <date>" note when that date already has one), the trend chart, and the entry list newest first with delete behind an in-app confirmation (no browser `confirm()`). Saving updates the list and chart in place.
- **Charts**: Recharts (already in the stack brief, added as a dependency this phase). Line charts with a time-scaled x-axis (dates), y-axis in lb fitted to the data, and tap-to-select a point that shows its values in a fixed readout above the chart (not a hover-only tooltip, since iOS has no hover). They are sized for portrait iPhone. One shared chart component serves both charts, given points plus label formatters.
- Weights are displayed in lb everywhere, with no unit setting (ADR-0001).

## Testing Decisions

- Good tests exercise external behaviour through a public interface: given inputs, assert outputs or observable results. They never reach into private helpers or how a query is built, so a refactor that keeps behaviour keeps the tests green.
- **Seam 1 — Domain (existing):** Vitest through the domain's single entry point.
  - `setPrs` `current`: it equals `held` except for a compound 1RM beaten by a later single; isolation 1RMs drop out of `held` when beaten; and it updates when sets are edited, warm-up flagged or removed in the history passed in.
  - `validateBodyWeightInput`: zero, negative, over max, three decimals, malformed date, impossible date (Feb 30), future date, `today` itself ok.
  - `bodyWeightSeries`: unsorted input comes out oldest first.
  - Keep a test that `prList` agrees with the badges after the change.
  - Prior art: the existing `prs`, `prList`, `progress`, `setInput` and `splitTargets` tests and the test-data builders in the domain testing folder.
- **Seam 2 — `BodyWeightRepository` contract tests against the hosted project (existing):** extend the existing body weight contract tests with: delete removes the entry from `list`; deleting twice is ok; B can't delete A's entry through the repository (A's entry is still there afterwards); a signed-out client can't delete. Prior art: the existing body weight contract tests and the contract test client helpers. Tests create and clean up only test-user rows.
- No component tests. Badges, the PR list, both charts and the Body tab are checked by hand on the laptop and iPhone Safari over home Wi-Fi (`vite --host`): log a PR mid-workout (including in airplane mode), edit and delete sets and watch badges move, open a finished workout from History, tap chart points, log, replace and delete body weights.
- Verify with `tsc --noEmit` and `vitest run`.

## Out of Scope

- Estimated 1RM (e1RM) anywhere.
- Storing PRs, PR notifications, celebrations or sounds.
- Other progress metrics (volume, reps over time, per-muscle summaries), chart zoom or date-range filters: "will be expanded later".
- Body-weight goals, moving averages, body-fat or other measurements, and Apple Health import.
- Opening an exercise's PRs and progress straight from the workout screen (detail screen only, via the Exercises tab).
- Loading and empty-state polish beyond what these screens need, and JSON export: phase 6.
- Any schema change or migration.

## Further Notes

- Owner actions this phase: approve adding the `recharts` dependency (listed in the stack brief but not yet installed), then the hand check on the iPhone. No database push is needed.
- Past compound 1RMs keeping their badges is intentional (CLAUDE.md feature 7). The tap sheet is where "past" vs "current" is made clear.
- Body-weight `today` is the device's local calendar date, while workout timestamps stay UTC `timestamptz`. `measured_on` is a plain date with no timezone.
