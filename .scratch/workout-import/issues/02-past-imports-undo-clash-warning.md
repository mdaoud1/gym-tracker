# 02: Past imports, undo and the clash warning

Spec: `../spec.md`

**What to build:** Below the import steps the user sees **Past imports**, newest first: file name or "Pasted", when, workouts and sets. Each has **Undo**: after a confirmation that says every workout from that import is deleted, including any edits made to them since, the workouts and their sets are gone. Custom exercises created along the way stay. Before importing, the preview warns about dates that already have a workout in the app and lists them; the user can import anyway. The JSON export includes imports and each workout's import id.

**Blocked by:** 01

**Status:** done

- [x] ImportRepository `list()` (newest first, with counts) and `undo(importId)` (deletes the imports row; cascades remove workouts, workout exercises and sets).
- [x] Undo confirmation copy mentions lost edits; custom exercises are kept.
- [x] The domain Plan function reports clash dates given the local dates of existing finished workouts (from the workout repository's finished summaries, converted by the caller).
- [x] The preview shows the clash warning with the dates and still allows Import.
- [x] The finished-workout list (Today, History, exercise history) refreshes after an import and after an undo.
- [x] Export includes the `imports` table and `workouts.import_id`; the export's domain row types and tests are updated.
- [x] Contract tests: list shows counts newest first; undo removes every created workout and set but keeps custom exercises; user B can't list, see or undo A's imports (undo by B leaves A's import intact); export includes imports.
- [x] Vitest: clash dates (none, some, the same date twice in the file).
- [x] `tsc --noEmit` and `vitest run` pass.
