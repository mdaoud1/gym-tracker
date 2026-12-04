# 02: Top set and progress series

**What to build:** For an exercise, the domain gives each workout's top set and a progress series (one point per finished workout) that the phase 5 chart will plot, each point carrying weight, reps and date for the tap detail. See spec: "Last time, Heaviest ever, top set".

**Blocked by:** 01 (Domain entry point, history types, Last time and Heaviest ever)

**Status:** ready-for-agent

- [ ] Top set: a workout's heaviest working set for the exercise; ties to more reps, then earlier
- [ ] Progress series: one point per finished workout with at least one working set of the exercise, ordered by workout started-at; each point has workout id, started-at, weight and reps of the top set
- [ ] Tests: tie-breaks; warm-ups never chosen as top set; a workout with only warm-ups is left out; in-progress workout left out; the same exercise added twice in one workout gives one point; empty history gives an empty series
- [ ] `tsc --noEmit` and `vitest run` pass
