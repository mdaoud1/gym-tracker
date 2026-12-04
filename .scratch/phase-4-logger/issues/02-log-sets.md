# 02: Log sets through the workout session

**What to build:** Each exercise card has a set entry row: weight with −/+ 5 lb, reps, optional RPE (1–10 in half steps), a warm-up toggle and "Log set". When the prefill is right, logging a set is one tap. The set appears in the list straight away with its set number and is saved in the background. This ticket introduces the framework-free workout session module (optimistic state plus a serial write queue, no retries yet; ticket 04 adds them) and a thin React hook over it. See the spec.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Domain `nextSetNumber(sets)` (max + 1; 1 when there are none), tested through the domain entry point.
- [ ] `WorkoutRepository.logSet` inserts with a client-generated id. A duplicate-id error counts as success.
- [ ] The workout session applies a logged set at once and enqueues writes that run one at a time, in the order made. It takes an injected clock and scheduler.
- [ ] Prefill uses `prefillSet`: the previous set in this workout, else Last time's first set (when available; ticket 06 provides history, until then none), else the workout exercise's copied target reps with an empty weight. RPE is never prefilled.
- [ ] `validateSetInput` errors show on the field, and invalid input is never queued. 0 lb is valid. The weight hint says "per dumbbell" or "added load" according to equipment.
- [ ] Warm-up sets are greyed. A "n / target" sets count shows when the exercise has a target.
- [ ] Session tests (fake repository, fake timers): optimistic append, in-order writes, set numbers. Contract test: `logSet` with a repeated id doesn't duplicate.
- [ ] `tsc --noEmit` and `vitest run` pass.
