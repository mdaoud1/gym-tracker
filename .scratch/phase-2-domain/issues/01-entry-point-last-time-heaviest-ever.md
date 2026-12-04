# 01: Domain entry point, history types, Last time and Heaviest ever

**What to build:** The domain layer gets its single public entry point and plain history types, and can answer the two lines each exercise shows: Last time (sets from the most recent finished workout before the one being viewed) and Heaviest ever (heaviest working set with reps and date). See spec: Types, Ordering, "Last time, Heaviest ever, top set".

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] One public entry point for the domain; nothing in the domain imports React, Supabase or the data layer, and no function reads the clock
- [ ] Plain camelCase types for a history set (with workout id, started-at, ended-at, workout-exercise id and position, set number, weight lb, reps, RPE, is-warm-up, completed-at) and for a workout ref (id, started-at); timestamps are ISO-8601 UTC strings
- [ ] Shared test-data builders that fill in defaults, so each test states only what matters
- [ ] Last time: latest finished workout, other than the viewed one and started before it, with at least one logged set of the exercise; returns its started-at and all its sets (warm-ups flagged) ordered by workout-exercise position then set number; nothing when there is none
- [ ] Last time tests: skips in-progress, viewed and later workouts; skips workouts with no sets of the exercise; a workout with only warm-ups still counts; the same exercise added twice is ordered by position; empty history gives nothing
- [ ] Heaviest ever: over all working sets including the in-progress workout; heaviest weight, ties to more reps then earlier; returns weight, reps, completed-at, or nothing
- [ ] Heaviest ever tests: warm-ups ignored (even if heavier), tie-breaks, in-progress sets count, only warm-ups gives nothing
- [ ] Phase 1 smoke test removed
- [ ] `tsc --noEmit` and `vitest run` pass
