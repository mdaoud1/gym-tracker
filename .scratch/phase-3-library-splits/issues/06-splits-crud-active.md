# 06: Splits: create, rename, delete, set active

**What to build:** On the Splits tab the lifter sees their splits with the active one marked, creates a split by name (the first becomes active automatically), renames it, deletes it after confirming, and switches which split is active (or none) in one step. See the spec (`../spec.md`): Schema (`set_active_split`), Data layer (`SplitRepository`).

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Additive migration adds `set_active_split(split_id)` (security invoker): in one transaction makes the given split the caller's only active split; null leaves none active; fails for another user's split. Pushed only after the owner approves.
- [ ] `SplitRepository.list()` returns plain split trees (split → split days by position → split day exercises by position, with exercise name and archived flag); exported from the data layer's public surface.
- [ ] `SplitRepository` create, rename, delete, `setActive(splitId | null)` with result types like the other repositories; creating the user's first split makes it active.
- [ ] Contract tests (users A and B): first split becomes active; `setActive` swaps so exactly one split is active; `setActive(null)` leaves none; B can't activate, rename, delete or read A's split.
- [ ] Splits tab lists splits with the active one marked, a "New split" action, rename, delete (with confirm), and set active / make inactive.
- [ ] Each change saves immediately; failures show an inline error and restore the previous value.
- [ ] `tsc --noEmit` and `vitest run` pass; checked by hand on iPhone Safari.
