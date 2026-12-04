# 04: Custom exercises: create, edit, archive

**What to build:** The lifter adds a custom exercise (name, primary muscles, equipment, compound toggle, optional instructions), edits it later, and deletes it, which archives it: hidden from search, history kept. Customs are marked as "mine" and private to the user; built-ins stay read-only. See the spec (`../spec.md`): Domain (custom exercise validation), Data layer (`ExerciseRepository` writes).

**Blocked by:** 02, 03

**Status:** done (by-hand iPhone check pending)

- [x] Domain custom exercise input validation: trimmed name not empty, at least one primary muscle, muscles and equipment from the vocabularies; field-level failures in the style of phase 2's set input validation. Vitest tests through the entry point.
- [x] `ExerciseRepository.createCustom`, `updateCustom`, `archive` with `{ ok, ... } | { ok: false, error }` results (`invalid-input`, `not-found` for missing/not mine/built-in, `not-signed-in`, `unknown`).
- [x] Contract tests (users A and B): create/update/archive own custom; archived still returned by `list()`; B can't read, update or archive A's custom; updating or archiving a built-in fails with `not-found`.
- [x] "New exercise" button opens a form picking muscles and equipment from the vocabularies, with inline validation errors.
- [x] Custom detail screen has Edit and Delete; built-in detail has neither.
- [x] Delete asks for confirmation, then archives; the exercise disappears from search.
- [x] Customs show a "mine" marker in the list; the in-memory library updates after each change without a full reload.
- [x] Save failures show an inline error and keep the form's values.
- [ ] `tsc --noEmit` and `vitest run` pass; checked by hand on iPhone Safari. (tsc and vitest pass; iPhone check still to do by hand.)
