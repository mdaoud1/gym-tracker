# 02: Search + muscle filter

**What to build:** On the Exercises tab the lifter types into a search box and/or taps a muscle chip, and the list narrows instantly. See the spec (`../spec.md`): Domain (`searchExercises`, vocabularies).

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Domain exports the muscle (17, dataset values) and equipment vocabularies as plain constant lists.
- [ ] Domain `searchExercises(exercises, query, muscle | null)`: excludes archived; case-insensitive; every whitespace-separated word must appear in the name, any order; muscle filter keeps exercises whose primary muscles include it; names starting with the full query first, then alphabetical, ties by id; empty query + no muscle → all non-archived alphabetically.
- [ ] Vitest tests through the domain entry point cover each rule above, including input-order independence.
- [ ] Exercises tab has a search box and muscle filter chips that combine; results update as the user types.
- [ ] Clear empty state when nothing matches.
- [ ] Search text and selected muscle survive switching tabs.
- [ ] `tsc --noEmit` and `vitest run` pass; checked by hand on iPhone Safari.
