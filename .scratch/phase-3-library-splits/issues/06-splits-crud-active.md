# 06: Splits: create, rename, delete, set active

**What to build:** On the Splits tab the lifter sees their splits with the active one marked, creates a split by name (the first becomes active automatically), renames it, deletes it after confirming, and switches which split is active (or none) in one step. See the spec (`../spec.md`): Schema (`set_active_split`), Data layer (`SplitRepository`).

**Blocked by:** 01

**Status:** done (by-hand iPhone check pending)

- [x] Additive migration adds `set_active_split(split_id)` (security invoker): in one transaction makes the given split the caller's only active split; null leaves none active; fails for another user's split. Pushed only after the owner approves.
- [x] `SplitRepository.list()` returns plain split trees (split → split days by position → split day exercises by position, with exercise name and archived flag); exported from the data layer's public surface.
- [x] `SplitRepository` create, rename, delete, `setActive(splitId | null)` with result types like the other repositories; creating the user's first split makes it active.
- [x] Contract tests (users A and B): first split becomes active; `setActive` swaps so exactly one split is active; `setActive(null)` leaves none; B can't activate, rename, delete or read A's split.
- [x] Splits tab lists splits with the active one marked, a "New split" action, rename, delete (with confirm), and set active / make inactive.
- [x] Each change saves immediately; failures show an inline error and restore the previous value.
- [ ] `tsc --noEmit` and `vitest run` pass; checked by hand on iPhone Safari.

## Comments

Implemented. Migration `supabase/migrations/20261205010000_add_set_active_split.sql` is written but not pushed (needs owner approval). Until it is pushed, three contract tests in `src/data/supabase/splitRepository.contract.test.ts` fail as expected (both `setActive` tests and "B cannot activate A's split"), and Set active / Make inactive in the app shows "Couldn't save" and rolls back.
- Orchestrator (2026-12-04): owner approved; migration pushed. `vitest run` on the integration branch: 274/274 pass. iPhone check pending.
