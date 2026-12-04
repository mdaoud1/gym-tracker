# 06: Last time and Heaviest ever

**What to build:** Each exercise card shows a "Last time" line (the date and sets from the most recent earlier finished workout with that exercise, warm-ups greyed) and a "Heaviest ever" line (weight × reps and date of the heaviest working set). Both lines show "First time" when there's no history. Heaviest ever updates as soon as a heavier set is logged in this workout. Last time also feeds the first set's prefill.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] `WorkoutRepository.exerciseHistory(exerciseIds)` returns `HistorySet`s with the correct workout context (started-at, ended-at, position), including archived exercises.
- [ ] Lines are computed with the domain `lastTime` and `heaviestEver` over the loaded history merged with the session's own sets, relative to the viewed workout.
- [ ] The first-set prefill uses Last time when there's no previous set in this workout.
- [ ] Contract test: `exerciseHistory` shape and isolation (B never sees A's sets).
- [ ] `tsc --noEmit` and `vitest run` pass.
