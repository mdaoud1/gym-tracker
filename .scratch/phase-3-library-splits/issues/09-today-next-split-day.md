# 09: Today: next split day

**What to build:** The Today tab shows the active split's name, its next split day (the one after the last finished workout's split day, wrapping; the first when none) and that day's exercises with target sets × reps. When there are no splits, no active split, or an active split with no split days, Today says so and links to the Splits tab. Sign-out stays available. No Start button yet (phase 4). See the spec (`../spec.md`): Data layer (`WorkoutRepository`), UI.

**Blocked by:** 08

**Status:** done (by-hand iPhone check pending)

- [x] `WorkoutRepository` (new, exported from the data layer's public surface) with one read: the user's finished workouts as rotation refs (split day id, ended at).
- [x] Contract tests: returns only finished workouts of the signed-in user (in-progress excluded); B never sees A's workouts.
- [x] Today computes the next split day with the existing domain `nextSplitDay`; no new rotation logic in the UI.
- [x] Shows active split name, next split day name, and its exercises with targets (archived marked).
- [x] Empty states for no splits / no active split / no split days, each linking to Splits.
- [x] Loading and error states; sign-out control kept on Today.
- [x] `tsc --noEmit` and `vitest run` pass
- [ ] Checked by hand on iPhone Safari.
