# 07: Split days: add, rename, delete, reorder

**What to build:** Opening a split shows its split days in rotation order. The lifter adds split days by name (appended at the end), renames them, deletes them after confirming, and reorders them with move up/down buttons. Past workouts survive a split day's deletion. See the spec (`../spec.md`): Data layer (`SplitRepository` split day writes), UI.

**Blocked by:** 06

**Status:** done (by-hand iPhone check pending)

- [x] `SplitRepository` add, rename, delete split day; reorder takes the full new order of ids and rewrites positions 0..n−1 in a single request; adds append at the end; deletes don't renumber.
- [x] Contract tests: reorder produces the requested order; deleting a split day leaves an existing finished workout in place with a null split day; B can't add to, reorder or delete A's split days.
- [x] Split editor screen lists split days in position order with rename, delete (with confirm), and move up/down (disabled at the ends).
- [x] Each change saves immediately; failures show an inline error and restore the previous state.
- [ ] `tsc --noEmit` and `vitest run` pass; checked by hand on iPhone Safari.
