# 07: Rest/Active timer

**What to build:** A sticky header on the in-progress workout shows the current phase, how long it has run and the running Active and Rest totals, with one big button that flips between REST and ACTIVE. Every toggle saves the phase and phase start on the workout through the session queue. Elapsed time always comes from timestamps, so it is right after backgrounding, locking or killing the app.

**Blocked by:** 02

**Status:** done

- [x] Domain `formatDuration(seconds)`: `m:ss` under an hour, `h:mm:ss` from an hour. Tested.
- [x] `WorkoutRepository.saveTimer(workoutId, timerState)`.
- [x] The UI uses `toggleTimer`, `currentPhaseElapsed` and `runningTotals` with the device clock. A 1 s interval only triggers re-renders.
- [x] Session test: toggle is optimistic and queued. Contract test: saved timer state reads back.
- [ ] Hand check: lock the phone or kill the app during Rest, reopen, and the elapsed time is right. (Owner, on the iPhone.)
- [x] `tsc --noEmit` and `vitest run` pass.
