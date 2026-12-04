# 03: Exercise detail screen

**What to build:** Tapping an exercise in the library opens its detail screen: image, primary muscles, equipment, whether it's compound, and step-by-step instructions. Back returns to the list with its scroll/search intact. See the spec (`../spec.md`): UI.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Detail screen shows image (or a placeholder when there is none), name, primary muscles, equipment (omitted when null), compound/isolation, and instructions as numbered steps (omitted when null).
- [ ] Back returns to the Exercises list in the same state.
- [ ] Works from data already loaded by `ExerciseRepository.list()` (no extra fetch needed).
- [ ] `tsc --noEmit` and `vitest run` pass; checked by hand on iPhone Safari.
