# 03: PR detection and badges

**What to build:** Given an exercise's set history and whether it is a compound exercise, the domain says which PRs each set currently holds and which single badge it shows, so the logger can flag PRs the moment a set is saved and badges stay correct after any edit or delete. See spec: Ordering, "PR rules".

**Blocked by:** 01 (Domain entry point, history types, Last time and Heaviest ever)

**Status:** ready-for-agent

- [ ] Heaviest: weight strictly greater than every earlier working set; the first working set ever qualifies
- [ ] Most reps: reps strictly greater than every earlier working set at exactly the same weight, and at least one such earlier set must exist
- [ ] 1RM: a single strictly heavier than every earlier single; the first single ever qualifies; non-singles are never compared
- [ ] "Earlier" = completed-at, then set number, then set id; ties never qualify and the earlier set keeps the record
- [ ] Warm-ups are never candidates and never block a record
- [ ] Held: a set holds a PR type until a later working set sets that type (most reps: at the same weight); 1RM PRs on compound exercises stay held as history; on isolation exercises they are lost when beaten
- [ ] Per set: all held types, and one badge chosen 1RM > heaviest > most reps (none if nothing held)
- [ ] Sets in an in-progress workout are included
- [ ] Tests cover every rule above, plus: a heavy triple doesn't count or block for 1RM; a set holding both heaviest and 1RM shows the 1RM badge and lists both; editing or deleting a set (passing a changed history) moves the badge
- [ ] Glossary PR entry gains the first-time rule
- [ ] `tsc --noEmit` and `vitest run` pass
