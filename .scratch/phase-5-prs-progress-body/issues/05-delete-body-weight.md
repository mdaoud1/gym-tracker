# 05: Delete body weight entries

**What to build:** Each entry in the Body tab list can be deleted after an in-app confirmation (no browser `confirm()`), and the list updates in place. `BodyWeightRepository` gains `delete(id)`, which returns ok or an error (`not-found` | `not-signed-in` | `unknown`) and is idempotent (deleting an entry that's already gone is ok). No migration: existing RLS already allows deleting your own rows. See spec: Data layer.

**Blocked by:** 04 (Body tab: log and list body weight)

**Status:** ready-for-agent

- [ ] Contract tests against the hosted project (extend the existing body weight contract tests): delete removes the entry from `list`; deleting twice is ok; B can't delete A's entry through the repository (A's entry remains); a signed-out client can't delete; tests clean up only test-user rows
- [ ] In-app confirmation before delete; delete error shown with retry
- [ ] No schema change
- [ ] `tsc --noEmit` and `vitest run` pass; owner hand-checks on iPhone
