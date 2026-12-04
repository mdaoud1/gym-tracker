# 07: Set input rules

**What to build:** The domain checks a set before it is saved, steps the weight with the −/+ buttons, and prefills a new set, so logging a repeat set is one tap and nothing the database would refuse gets queued. See spec: Types (set input), "Set input".

**Blocked by:** 01 (Domain entry point, history types, Last time and Heaviest ever) — prefill uses Last time

**Status:** ready-for-agent

- [ ] Validation returns ok or a list of failures, each naming the field (weight, reps, RPE) and reason
- [ ] Weight 0–9999.99 with at most 2 decimals; reps integer ≥ 1; RPE null or 1–10 in 0.5 steps (mirrors the `sets` table)
- [ ] Weight step: ±5 lb from the value as entered (no snapping), clamped to 0–9999.99, rounded to 2 decimals
- [ ] Prefill: previous set of this workout exercise (weight, reps, is-warm-up); else Last time's first set; else no weight, the split day's target reps if given, not a warm-up; RPE never prefilled
- [ ] Tests: validation boundaries (0, 9999.99, 10000, 3 decimals, reps 0 and 1.5, RPE 0.5, 1, 7.5, 7.3, 10, 10.5); several failures reported together; stepping from 137.5, from 2 down to 0, near the max; floating-point (e.g. 0.1 + 5) stays exact to 2 decimals; each prefill fallback
- [ ] `tsc --noEmit` and `vitest run` pass
