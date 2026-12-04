# 06: Next split day

**What to build:** The domain suggests the next split day for "Today": the day after the most recently finished workout's split day in the active split's rotation, wrapping around. See spec: "Next split day".

**Blocked by:** 01 (Domain entry point, history types, Last time and Heaviest ever) — only for the shared entry point and test conventions

**Status:** ready-for-agent

- [ ] Inputs: the active split's days (id, position; any order) and finished workout refs (split day id nullable, ended-at)
- [ ] Uses the most recently ended workout whose split day belongs to the active split; suggests the next day by position, wrapping from last to first
- [ ] No such workout: first day by position
- [ ] No days (no active split or empty split): nothing
- [ ] Tests: wrap-around; days given out of order; positions with gaps; empty workouts, other splits' workouts and deleted-day workouts (null split day) are ignored; most recent by ended-at wins
- [ ] `tsc --noEmit` and `vitest run` pass
