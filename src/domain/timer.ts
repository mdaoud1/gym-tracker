// Rest/Active timer math. Elapsed time is always computed from the stored phase start and
// the caller's `now`, so it stays correct after the app is backgrounded, locked or killed.
import { epochMs } from './ordering.ts'
import type { TimerPhase, TimerState, TimerTotals } from './types.ts'

/** A new workout's timer: not started (idle) until the first tap, zero totals. */
export function startTimer(now: string): TimerState {
  return { phase: 'idle', phaseStartedAt: now, activeSeconds: 0, restSeconds: 0 }
}

/** Whole seconds the current phase has run, rounded down; never below 0 (clock skew). 0 while idle. */
export function currentPhaseElapsed(state: TimerState, now: string): number {
  if (state.phase === 'idle') return 0
  const ms = epochMs(now) - epochMs(state.phaseStartedAt)
  return Math.max(0, Math.floor(ms / 1000))
}

/** Live totals: the stored totals plus the open phase's elapsed time on its own total. */
export function runningTotals(state: TimerState, now: string): TimerTotals {
  return closePhase(state, now)
}

/** Closes the current phase into its total, flips the phase and starts it at now. Idle (not started) goes to Active. */
export function toggleTimer(state: TimerState, now: string): TimerState {
  return {
    ...closePhase(state, now),
    phase: otherPhase(state.phase),
    phaseStartedAt: now,
  }
}

/**
 * Closes the current phase and returns the final totals to save. The caller sets the
 * workout's ended-at from the same `now`.
 */
export function finishTimer(state: TimerState, now: string): TimerTotals {
  return closePhase(state, now)
}

/** Whole seconds as `m:ss` under an hour, `h:mm:ss` from an hour. */
export function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = String(seconds % 60).padStart(2, '0')
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${secs}` : `${minutes}:${secs}`
}

function closePhase(state: TimerState, now: string): TimerTotals {
  const elapsed = currentPhaseElapsed(state, now)
  const { activeSeconds, restSeconds } = state
  if (state.phase === 'active') return { activeSeconds: activeSeconds + elapsed, restSeconds }
  if (state.phase === 'rest') return { activeSeconds, restSeconds: restSeconds + elapsed }
  return { activeSeconds, restSeconds }
}

function otherPhase(phase: TimerPhase): TimerPhase {
  return phase === 'active' ? 'rest' : 'active'
}
