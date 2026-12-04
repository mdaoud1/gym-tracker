# Spec: Phase 2 — Domain layer (PRs, timer, last time, top set, rotation, set input)

Status: ready-for-agent

## Problem Statement

The rules that make the app worth using are still undefined in code: what counts as a PR, what Last time and Heaviest ever show, how the Rest/Active timer adds up time after the phone has been locked or the app killed, which split day is next, and what a valid set looks like. If those rules end up scattered through React screens and Supabase queries, they will drift, be hard to trust, and have to be rediscovered when the native Swift app and the Garmin watch app reimplement them. I need these rules written once, in plain TypeScript, with tests that pin down every edge case before any screen depends on them.

## Solution

A pure domain layer that takes plain data (sets, workouts, split days, timer state, the current time) and returns plain answers. It has no React, no Supabase and no clock of its own: callers pass `now` in. Every rule is covered by Vitest tests through the domain's single public entry point, so the tests double as the specification a Swift port reimplements 1:1. After this phase nothing new is visible in the app; phases 3–5 wire these functions into screens.

## User Stories

PRs

1. As a lifter, I want a working set flagged as a heaviest PR when its weight is more than every earlier working set on that exercise, so that I notice when I've lifted more than ever.
2. As a lifter, I want my first-ever working set on an exercise to count as a heaviest PR, so that a new exercise starts with a record to beat.
3. As a lifter, I want a working set flagged as a most-reps PR when it has more reps than every earlier working set at exactly the same weight, so that rep progress at a weight is recognised.
4. As a lifter, I want the first set I ever do at a new weight not to be a most-reps PR, so that my history isn't covered in meaningless badges.
5. As a lifter, I want a single flagged as a 1RM PR when it is heavier than every earlier single on that exercise, so that real one-rep maxes are tracked.
6. As a lifter, I want my first-ever single on an exercise to count as a 1RM PR, so that my first max test is recorded.
7. As a lifter, I want 1RM compared only with earlier singles, so that a heavy triple never blocks or fakes a 1RM.
8. As a lifter, I want warm-up sets ignored by every PR rule, both as candidates and as the records to beat, so that light warm-ups never count and never block.
9. As a lifter, I want a set that only ties a record not to be a PR, so that matching my best isn't reported as beating it.
10. As a lifter, I want, when two sets tie a record, the earlier one to keep it, so that the record belongs to whoever did it first.
11. As a lifter, I want sets in my in-progress workout to be checked for PRs as soon as they're logged, so that I see the badge at the gym.
12. As a lifter, I want PRs recomputed from my sets every time rather than stored, so that editing or deleting a set (even in an old finished workout) always leaves the badges correct.
13. As a lifter, I want each set to show at most one badge, chosen 1RM > heaviest > most reps, so that the list stays readable.
14. As a lifter, I want to see every PR a set holds when I tap its badge, so that a set that is both a heaviest and a 1RM PR shows both.
15. As a lifter, I want a badge to stay only on the set that currently holds that record, so that old, beaten records stop shouting.
16. As a lifter, I want 1RM PRs on compound exercises to keep their badge even after being beaten, so that my history of maxes on the big lifts stays visible.
17. As a lifter, I want 1RM PRs on isolation exercises to lose their badge once beaten, like every other PR type, so that only compound lifts keep a max history.
18. As a lifter, I want a PR list per exercise with the current best for each PR type, so that I can see my records in one place.
19. As a lifter, I want the PR list to show my current most-reps records, one per weight, heaviest weight first, so that I can see what to beat at each weight.
20. As a lifter, I want a dated 1RM history for compound exercises, oldest first, so that I can see how my max has grown.
21. As a lifter, I want no estimated 1RM anywhere, so that every number I see is a set I actually did.

Last time and Heaviest ever

22. As a lifter, I want Last time to show the sets from the most recent finished workout before this one that included the exercise, so that I know what to beat today.
23. As a lifter, I want Last time to include the workout's date, so that I know how long ago it was.
24. As a lifter, I want Last time to include warm-up sets marked as warm-ups, so that the UI can show them greyed out.
25. As a lifter, I want Last time to skip my in-progress workout and any workout that started after the one I'm viewing, so that opening an old workout shows what came before it, not after.
26. As a lifter, I want Last time to skip workouts where the exercise was added but no sets were logged, so that I never see an empty "last time".
27. As a lifter, I want Last time to list sets in the order I did them, even if I added the same exercise twice to that workout, so that the history reads naturally.
28. As a lifter, I want Last time to be empty when I've never finished a workout with that exercise, so that the UI can say so.
29. As a lifter, I want Heaviest ever to show my heaviest working set with weight × reps and date, so that I know my all-time best load.
30. As a lifter, I want ties for Heaviest ever to go to the set with more reps, then the earlier set, so that the most impressive set is shown.
31. As a lifter, I want Heaviest ever to count sets in my in-progress workout, so that it updates the moment I beat it.

Top set and progress

32. As a lifter, I want each workout's top set for an exercise to be its heaviest working set, with ties going to more reps, so that one number sums up that day.
33. As a lifter, I want a progress series with one point per finished workout that has a working set of the exercise, ordered by date, so that the chart shows my trend.
34. As a lifter, I want each progress point to carry weight, reps and date, so that tapping a point can show weight × reps and when.
35. As a lifter, I want workouts with only warm-ups for an exercise left out of its progress, so that warm-ups never distort the chart.

Timer

36. As a lifter, I want a new workout's timer to start in Active with zero totals, so that timing begins when I start.
37. As a lifter, I want one toggle to close the current phase, add its time to that phase's total and start the other phase, so that Rest and Active are tracked with one tap.
38. As a lifter, I want the current phase's elapsed time computed from its saved start timestamp and the current time, so that it stays correct after the phone is locked, the app is backgrounded or killed.
39. As a lifter, I want running totals that include the open phase's time so far, so that the totals tick live.
40. As a lifter, I want Finish to close the current phase and give the final Active and Rest totals, so that the saved workout has complete totals.
41. As a lifter, I want all timer values in whole seconds, so that they match what the database stores.
42. As a lifter, I want a negative elapsed time (device clock behind the server) treated as zero, so that clock skew never shows "-3s" or corrupts totals.

Split rotation

43. As a lifter, I want the next split day to be the one after the split day of my most recently finished workout in the active split, wrapping to the first day after the last, so that Today follows my rotation rather than the weekday.
44. As a lifter, I want the first split day suggested when I've never finished a workout from the active split, so that a new split starts at the beginning.
45. As a lifter, I want empty workouts and workouts from other splits ignored when finding my place in the rotation, so that an extra arm day doesn't reset my rotation.
46. As a lifter, I want a finished workout whose split day was later deleted ignored for rotation, so that a deleted day doesn't break Today.
47. As a lifter, I want no suggestion when there is no active split or it has no days, so that the UI can prompt me to set one up.

Set input

48. As a lifter, I want a set rejected unless weight is between 0 and 9999.99 lb with at most two decimals, so that nothing the database would refuse gets queued.
49. As a lifter, I want a set rejected unless reps is a whole number of at least 1, so that typos are caught on my phone, not by the server.
50. As a lifter, I want RPE to be optional, and when given, between 1 and 10 in steps of 0.5, so that my effort notes stay consistent.
51. As a lifter, I want each validation failure to name the field that is wrong, so that the UI can highlight it.
52. As a lifter, I want the + and − weight buttons to add or subtract 5 lb from whatever is entered, so that I can adjust quickly even from an odd value like 137.5.
53. As a lifter, I want − never to go below 0 lb and + never above 9999.99 lb, so that the buttons can't produce an invalid weight.
54. As a lifter, I want a new set prefilled with the weight, reps and warm-up flag of the previous set of that exercise in this workout, so that logging a repeat set is one tap.
55. As a lifter, I want the first set of an exercise prefilled from Last time's first set when there's no earlier set today, so that I start from what I did before.
56. As a lifter, I want the first set prefilled with the split day's target reps and no weight when there's no Last time, so that a brand-new exercise still gets a sensible start.
57. As a lifter, I want RPE never prefilled, so that I rate each set's effort fresh.

Swift port

58. As the future Swift developer, I want every domain rule to be a pure function over plain data with an explicit `now`, so that I can port it 1:1 and reuse the tests as a checklist.
59. As the future Swift developer, I want domain types that are plain records with no classes or framework types, so that they map straight to Swift structs.

## Implementation Decisions

Module boundaries

- All rules live in the domain layer and are exported through one public entry point. Screens and the data layer import only from that entry point. The domain imports nothing from React, Supabase or the data layer, and never reads the clock: every time-dependent function takes `now`.
- Internally the domain may be split by area (types, PRs, history lookups, timer, rotation, set input); that split is private and free to change.
- The phase 1 smoke test is replaced by the real domain tests.

Types (plain records, camelCase, mirroring the schema columns they come from)

- Timestamps are ISO-8601 UTC strings, exactly as the database returns them. Weights are pounds (ADR-0001). Ids are strings.
- **History set**: one logged set of one exercise with the context the rules need: set id, workout id, workout started-at, workout ended-at (null = in progress), workout-exercise id, workout-exercise position, set number, weight lb, reps, RPE (null allowed), is-warm-up, completed-at. The data layer will build this from a single join in phase 4; the domain works on an array of them for one exercise.
- **Timer state**: phase (`'active' | 'rest'`), phase started-at, active seconds, rest seconds (totals of closed phases only), matching the `workouts` timer columns.
- **Split day** (for rotation): id and position. **Finished workout ref** (for rotation): split day id (nullable) and ended-at.
- **Set input**: weight lb, reps, RPE (nullable), is-warm-up.

Ordering

- "Earlier" for PRs and ties means ordered by the set's completed-at, then set number, then set id, so results are deterministic. Ordering of workouts (Last time, progress) uses workout started-at.

PR rules

- Only working sets are candidates and only earlier working sets are compared against.
- Heaviest: weight strictly greater than every earlier working set's weight. The first working set ever on the exercise qualifies.
- Most reps: reps strictly greater than every earlier working set at exactly the same weight, and at least one such earlier set must exist. The first set at a new weight never qualifies.
- 1RM: a single (reps = 1) with weight strictly greater than every earlier single. The first single ever qualifies.
- Ties never qualify; the earlier set keeps the record.
- A set "holds" a PR type when it set that PR and no later working set has since set a PR of the same type (for most reps, at the same weight). Badges show only held PRs, except 1RM PRs on compound exercises, which stay held permanently as history.
- Badge: one per set, highest priority held type: 1RM > heaviest > most reps. The full list of held types per set is also returned for the tap-to-see-all view.
- PR list per exercise: the current holder of heaviest, the current holder of 1RM, the current most-reps holders (one per weight, heaviest weight first) and, for compound exercises only, every 1RM PR set in date order as the 1RM history. Every entry carries weight, reps and completed-at.
- Whether an exercise is compound is an input to the PR functions, not looked up.
- PRs are always recomputed from the full set history of the exercise; nothing is stored.

Last time, Heaviest ever, top set

- Last time takes the exercise's history and the workout being viewed (id and started-at). It considers finished workouts other than that one, started before it, with at least one logged set of the exercise (warm-ups count for inclusion). It returns the latest such workout's started-at and all its sets for the exercise, warm-ups flagged, ordered by workout-exercise position then set number; or nothing.
- Heaviest ever: over all working sets including the in-progress workout; heaviest weight, ties to more reps, then earliest. Returns weight, reps, completed-at, or nothing.
- Top set: a workout's heaviest working set for the exercise, ties to more reps, then earliest.
- Progress series: one point per finished workout with at least one working set of the exercise, ordered by workout started-at; each point is that workout's top set (weight, reps) plus the workout's started-at and id.

Timer

- Start: phase active, phase started-at = now, both totals 0.
- Current phase elapsed: whole seconds from phase started-at to now, rounded down, never below 0.
- Running totals: the stored totals plus the current phase elapsed added to the current phase's total.
- Toggle: adds current phase elapsed to that phase's total, flips the phase, sets phase started-at = now. Returns the new timer state to save.
- Finish: adds current phase elapsed to that phase's total and returns final active and rest seconds. The caller sets the workout's ended-at from the same `now` (see carry-forward note on clock skew).

Next split day

- Inputs: the active split's days (any order; rotation is by position) and the user's finished workouts as refs. Find the most recently ended finished workout whose split day id is one of the active split's days; suggest the day after it by position, wrapping. If none, suggest the first day. No active split or no days → nothing.

Set input

- Validation returns either ok or a list of failures, each naming the field (weight, reps, RPE) and the reason. Rules mirror the `sets` table: weight 0–9999.99 with at most 2 decimals; reps integer ≥ 1; RPE null or 1–10 in 0.5 steps.
- Weight step: ±5 lb added to the current value exactly as entered (no snapping to multiples of 5), clamped to 0–9999.99. Floating-point results are rounded to 2 decimals.
- Prefill for a new set: from the previous set of this workout exercise (weight, reps, is-warm-up); else from Last time's first set (same fields); else no weight, the split day's target reps if given (else no reps), not a warm-up. RPE is never prefilled.

## Testing Decisions

- One seam: the domain's public entry point. Tests call the exported functions with plain objects and assert on the returned values. They never import internal files, so the internal module split can change freely.
- A good test states one rule in its name (e.g. "a tie with the heaviest weight is not a PR; the earlier set keeps the badge"), builds the smallest history that shows it, and asserts only on output. Test data is built with small helpers that fill in defaults, so each test spells out only what matters.
- Every edge case listed in the user stories gets a test, in particular: first-ever set, ties, warm-ups ignored both ways, a heavy non-single not counting for 1RM, a beaten PR losing its badge, compound vs isolation 1RM history, badge priority, sets edited or deleted (by passing a changed history), Last time skipping the viewed and later workouts and empty exercise entries, timer across a long gap and with negative skew, rotation wrap-around and skipping empty or other-split workouts, validation boundaries (0, 9999.99, 3 decimals, RPE 0.5 steps), step clamping, and each prefill fallback.
- Prior art: phase 1's unit tests under the default Vitest project (the auth repository test) for style; contract tests against Supabase are not touched. Verify with `tsc --noEmit` and `vitest run` (the default project excludes contract tests).

## Out of Scope

- Any UI, screen or React hook; any Supabase query, repository or migration (the history join arrives with the logger in phase 4).
- Persisting timer state or PRs; formatting dates, durations or weights for display.
- Estimated 1RM, rest countdowns or alerts, volume or tonnage metrics, kg.
- Body weight trend logic beyond what phase 1 already has.
- Renumbering sets after a delete (phase 4; see carry-forward).

## Further Notes

- The glossary's **PR** entry should gain the first-time rule (heaviest and 1RM count on the first set; most reps needs an earlier set at that weight) when this is implemented.
- Ordering by completed-at means a set added later to an old finished workout counts as "later" for PRs. Phase 4 should decide what completed-at such a set gets; record it in carry-forward if it matters.
- The domain tests are the checklist for the Swift port: keep test names readable as rules.
