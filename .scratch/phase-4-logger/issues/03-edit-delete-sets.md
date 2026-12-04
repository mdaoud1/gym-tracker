# 03: Edit and delete sets

**What to build:** Tapping a logged set opens an inline editor for weight, reps, RPE and the warm-up flag, with Delete inside it. After a delete, the remaining sets are renumbered 1..n on screen and in the database (via `delete_set`). Editing keeps the set's original `completed_at`.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] Domain `renumberSets(sets)` (1..n by current order), tested.
- [ ] `WorkoutRepository.updateSet` (never changes `completed_at`) and `deleteSet` (via `delete_set`).
- [ ] The session applies edits and deletes optimistically through the queue. A delete queued after a pending insert of the same set runs after it.
- [ ] Inline edit uses the same validation as the entry row.
- [ ] Session tests cover edit, delete, renumbering and ordering. Contract tests: `updateSet` keeps `completed_at`; `deleteSet` renumbers.
- [ ] `tsc --noEmit` and `vitest run` pass.
