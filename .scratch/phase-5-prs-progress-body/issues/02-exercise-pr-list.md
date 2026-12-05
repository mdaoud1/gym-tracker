# 02: Exercise PR list

**What to build:** The exercise detail screen (from the Exercises tab, built-in and custom) loads that exercise's full history through the existing `exerciseHistory`, fresh each time it opens, in-progress workout included. It shows a PR list from `prList`: current Heaviest (weight × reps, date), current 1RM (weight, date), current Most reps at each weight (heaviest weight first), and for compound exercises a dated 1RM history, oldest first. It has loading, error-with-retry and empty ("no working sets yet") states. See spec: Exercise PR list.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] PR list section on the exercise detail screen with all four parts; no 1RM history on isolation exercises
- [ ] History reloads each time the screen opens; a set logged in the current workout shows up
- [ ] Loading, error-with-retry and empty states
- [ ] No business logic in the UI: values come from `prList`
- [ ] `tsc --noEmit` and `vitest run` pass; owner hand-checks on iPhone
