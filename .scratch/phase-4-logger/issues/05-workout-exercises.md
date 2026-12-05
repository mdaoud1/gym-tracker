# 05: Add, remove and reorder exercises in a workout

**What to build:** In a workout I can add any non-archived exercise through the shared exercise picker (it goes to the end, with no target), move exercises up or down, and remove one. Removing asks for confirmation first if the exercise has logged sets.

**Blocked by:** 02

**Status:** done

- [x] `WorkoutRepository.addExercise` (client id, end position, null targets), `removeExercise` and `reorderExercises` (full order, positions 0..n−1 in one write; anything other than exactly the current ids is `invalid-input`).
- [x] All three go through the session queue optimistically.
- [x] Session tests and contract tests for add, remove and reorder, including B being unable to change A's workout.
- [x] `tsc --noEmit` and `vitest run` pass.
