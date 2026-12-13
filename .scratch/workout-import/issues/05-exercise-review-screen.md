# 05: Exercise review screen

Spec: `../spec.md`

**What to build:** After checking, the user sees each distinct exercise name in the file once, with its set count. Names that match a library exercise exactly are matched automatically. Every other name shows the closest suggestion, which the user confirms, or they search the library, create a custom exercise (the existing custom-exercise form, prefilled with the name), or skip the name (its sets are left out). Two spellings can be mapped to the same exercise. Import stays disabled until every name is resolved. This replaces 01's rule that every name must match exactly.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] The domain Suggest matches function, exported via the domain entry point, takes the distinct names and the user's searchable exercises (built-in and custom, archived excluded). For each name it returns an auto-match or a ranked suggestion, possibly none. Normalisation: case, punctuation, extra spaces, singularising, and an abbreviation table (DB → dumbbell, BB → barbell, EZ → ez bar, OHP → overhead press, …). Ranking by word overlap, ties by name, independent of input order.
- [ ] The domain Plan function accepts a `skip` resolution (those sets are dropped) and several names resolving to one exercise (merged into one workout exercise per workout, file order kept).
- [ ] Review step UI: one row per name with set count, state (auto / suggested / chosen / new custom / skipped), search picker, create custom, skip. Import disabled until all are resolved.
- [ ] A custom exercise created here is a normal custom exercise (stays after undo).
- [ ] Vitest: exact match after normalisation, abbreviations, plurals, custom ranked alongside built-ins, archived excluded, no suggestion, order independence, skip, two names → one exercise. Fixtures recreate real quirks ("Triceps Pushdowns" / "Triceps Push downs", "Dumbell Shoulder Press" / "DB Shoulder Press") with made-up data.
- [ ] `tsc --noEmit` and `vitest run` pass.
