# 05: Rest/Active timer math

**What to build:** The domain runs the Rest/Active timer from saved timestamps, so the timer is correct after the phone is locked, backgrounded or the app killed: start, current phase elapsed, running totals, toggle and finish. See spec: Types (timer state), "Timer".

**Blocked by:** 01 (Domain entry point, history types, Last time and Heaviest ever) — only for the shared entry point and test conventions

**Status:** ready-for-agent

- [ ] Timer state type mirrors the workout columns: phase (active/rest), phase started-at, active seconds, rest seconds (closed phases only)
- [ ] Start: active, phase started-at = now, totals 0
- [ ] Current phase elapsed: whole seconds from phase started-at to now, rounded down, never below 0
- [ ] Running totals: stored totals plus current elapsed on the current phase
- [ ] Toggle: closes the current phase into its total, flips the phase, phase started-at = now; returns the new state
- [ ] Finish: closes the current phase and returns final active and rest seconds
- [ ] Every function takes `now`; none reads the clock
- [ ] Tests: several toggles add up correctly; a multi-hour gap (app killed) is counted; sub-second remainders round down; `now` before phase started-at gives 0 and leaves totals unchanged; finish from rest and from active
- [ ] `tsc --noEmit` and `vitest run` pass
