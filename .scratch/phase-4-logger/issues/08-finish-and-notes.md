# 08: Finish a workout, and notes

**What to build:** Finish (with a confirm) first waits for unsaved changes. If some still fail, it says so and doesn't finish. Otherwise it closes the current phase with `finishTimer`, saves the end time (client clock) and final totals, and ends the workout. Today then refreshes its finished workouts and moves on to the next split day, and the workout's sets become Last time for the next workout. The workout also gets a free-text notes field, saved through the queue.

**Blocked by:** 04, 07

**Status:** ready-for-agent

- [ ] `WorkoutRepository.finish(workoutId, endedAt, totals)` and `saveNotes`.
- [ ] Session `finish` drains the queue or refuses with a reason.
- [ ] After finishing, the rotation refs reload (`useFinishedWorkouts` refresh), so Today shows the next split day and the Start buttons again.
- [ ] Session tests: finish drains then finishes; finish refuses while writes keep failing; notes are queued. Contract tests: finish sets ended-at and totals and the workout appears in `listFinished`.
- [ ] `tsc --noEmit` and `vitest run` pass.
