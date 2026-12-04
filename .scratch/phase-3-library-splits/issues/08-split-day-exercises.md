# 08: Exercises on split days

**What to build:** In the split editor each split day lists its exercises with target sets × reps. The lifter adds exercises from a picker (same search and muscle filter as the library, archived hidden, with "create custom exercise" when nothing matches), edits targets inline, reorders with move up/down, and removes exercises. Archived exercises already on a split day stay, marked "archived". See the spec (`../spec.md`): Domain (target validation/defaults), Data layer (`SplitRepository` split day exercise writes), UI.

**Blocked by:** 02, 04, 07

**Status:** done (by-hand iPhone check pending)

- [x] Domain target validation: target sets and reps are whole numbers from 1 to an upper bound (e.g. 99); defaults 3 sets × 10 reps live in the domain. Vitest tests through the entry point.
- [x] `SplitRepository` add (appended, default targets), update targets, remove, reorder split day exercises (full id order, positions 0..n−1, one request).
- [x] Contract tests: add/update/remove/reorder; an archived custom on a split day is still listed with its archived flag; B can't add to or change A's split day exercises.
- [x] Exercise picker reuses `searchExercises` and the muscle chips; archived exercises hidden; "Create custom exercise" opens the custom form and returns to the split day with the new exercise added.
- [x] Inline target sets × reps editing (steppers or numeric input) with validation; one or two taps for common changes.
- [x] Move up/down and remove per exercise; archived exercises show an "archived" marker.
- [x] Each change saves immediately; failures show an inline error and restore the previous state.
- [ ] `tsc --noEmit` and `vitest run` pass; checked by hand on iPhone Safari.
