# 05: Duplicate a built-in

**What to build:** On a built-in exercise's detail screen the lifter taps Duplicate and gets an editable custom copy (same muscles, equipment, instructions, compound flag and image) with a name showing it's a copy, opened straight into editing. See the spec (`../spec.md`): Data layer (`ExerciseRepository.duplicate`).

**Blocked by:** 04

**Status:** done (by-hand iPhone check pending)

- [x] `ExerciseRepository.duplicate(builtInId)` returns the new custom, owned by the user, copying muscles, equipment, instructions, `is_compound` and `image_url`; name marks it as a copy (e.g. "<name> (copy)").
- [x] Contract test: duplicating a seeded built-in creates the custom with copied fields; the built-in is unchanged; duplicating a missing id fails with `not-found`.
- [x] Duplicate button on built-in detail only; it opens the edit form for the new custom.
- [x] The copy appears in the library marked "mine".
- [ ] `tsc --noEmit` and `vitest run` pass; checked by hand on iPhone Safari.
