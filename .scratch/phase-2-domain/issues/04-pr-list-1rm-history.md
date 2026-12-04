# 04: PR list and 1RM history

**What to build:** For an exercise, the domain gives the PR list: current best per PR type and, for compound exercises, a dated 1RM history, matching exactly the sets that wear badges. See spec: "PR rules" (PR list).

**Blocked by:** 03 (PR detection and badges)

**Status:** done

- [x] Current heaviest holder and current 1RM holder (each or nothing)
- [x] Current most-reps holders, one per weight, heaviest weight first
- [x] Compound exercises only: every 1RM PR set, oldest first; isolation exercises get no history
- [x] Every entry carries weight, reps and completed-at
- [x] Built on the ticket 03 rules (no second implementation of PR logic)
- [x] Tests: a beaten heaviest is replaced; weights done only once have no most-reps entry; compound 1RM history keeps beaten maxes in order; isolation has no history; warm-ups never appear; empty history gives an empty list
- [x] `tsc --noEmit` and `vitest run` pass
