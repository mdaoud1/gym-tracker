# 02: Search + muscle filter

**What to build:** On the Exercises tab the lifter types into a search box and/or taps a muscle chip, and the list narrows instantly. See the spec (`../spec.md`): Domain (`searchExercises`, vocabularies).

**Blocked by:** 01

**Status:** done (by-hand iPhone check pending)

- [x] Domain exports the muscle (17, dataset values) and equipment vocabularies as plain constant lists.
- [x] Domain `searchExercises(exercises, query, muscle | null)`: excludes archived; case-insensitive; every whitespace-separated word must appear in the name, any order; muscle filter keeps exercises whose primary muscles include it; names starting with the full query first, then alphabetical, ties by id; empty query + no muscle → all non-archived alphabetically.
- [x] Vitest tests through the domain entry point cover each rule above, including input-order independence.
- [x] Exercises tab has a search box and muscle filter chips that combine; results update as the user types.
- [x] Clear empty state when nothing matches.
- [x] Search text and selected muscle survive switching tabs.
- [ ] `tsc --noEmit` and `vitest run` pass; checked by hand on iPhone Safari.
