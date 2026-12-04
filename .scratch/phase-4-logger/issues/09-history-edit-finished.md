# 09: History tab and editing finished workouts

**What to build:** A new History tab (tabs: Today, History, Exercises, Splits) lists finished workouts newest first, with date, split day name (or "Workout"), duration (active + rest) and set count. Opening one shows the same workout screen in finished mode: the timer totals are read-only and there's no Discard or Finish, but sets can be edited, added and deleted and exercises added, removed and reordered, all through the same session. A set added to a finished workout gets the workout's `ended_at` as its `completed_at`. Last time on a finished workout is the workout before it.

**Blocked by:** 03, 05, 08

**Status:** ready-for-agent

- [ ] Domain `newSetCompletedAt(workout, now)`: now when in progress, ended-at when finished. Tested.
- [ ] `WorkoutRepository.listFinishedSummaries()` newest first, with split day name or null, active + rest seconds, and working and warm-up set counts.
- [ ] History list → workout screen in finished mode. History reloads after a workout is finished.
- [ ] Session test: a set added to a finished workout gets its ended-at. Contract test: the summaries' content and order, and isolation between A and B.
- [ ] `tsc --noEmit` and `vitest run` pass.
