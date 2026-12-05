import { useEffect, useState } from 'react'
import { currentPhaseElapsed, formatDuration, runningTotals, type TimerState } from '../domain/index.ts'
import { deviceClock } from './deviceClock.ts'

/** The device clock as an ISO string, refreshed once a second. The interval only triggers re-renders. */
function useNow(running: boolean): string {
  const [now, setNow] = useState(() => deviceClock().toISOString())
  useEffect(() => {
    if (!running) return
    const tick = () => setNow(deviceClock().toISOString())
    const handle = window.setInterval(tick, 1000)
    // Catch up at once when the app comes back from the background or the phone unlocks.
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(handle)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [running])
  return now
}

/**
 * The sticky Rest/Active timer: current phase and how long it has run, running Active and Rest totals,
 * START while a new workout's timer hasn't begun,
 * the phase toggle and Finish. Values come from the timer functions and the stored state. `onToggle` null
 * shows the timer read-only (a finished workout's totals). `onFinish` asks to finish (the caller confirms).
 */
export function TimerHeader({
  timer,
  onToggle,
  onFinish,
}: {
  timer: TimerState
  onToggle: (() => void) | null
  onFinish?: () => void
}) {
  const now = useNow(onToggle !== null)
  const totals = runningTotals(timer, now)
  const resting = timer.phase === 'rest'
  const notStarted = timer.phase === 'idle'

  if (onToggle === null) {
    return (
      <div className="flex gap-4 text-sm text-zinc-400">
        <span>Active {formatDuration(timer.activeSeconds)}</span>
        <span>Rest {formatDuration(timer.restSeconds)}</span>
      </div>
    )
  }
  return (
    <div className="sticky top-0 z-10 -mx-4 flex items-center gap-3 bg-zinc-950/95 px-4 py-3 backdrop-blur">
      <div className="flex min-w-0 flex-1 flex-col">
        <span
          className={`text-xs font-semibold tracking-wide ${notStarted ? 'text-zinc-400' : resting ? 'text-sky-400' : 'text-emerald-400'}`}
        >
          {notStarted ? 'NOT STARTED' : resting ? 'RESTING' : 'ACTIVE'}
        </span>
        <span className="text-3xl font-bold tabular-nums" aria-label="Current phase elapsed">
          {formatDuration(currentPhaseElapsed(timer, now))}
        </span>
        <span className="text-xs text-zinc-400 tabular-nums">
          Active {formatDuration(totals.activeSeconds)} · Rest {formatDuration(totals.restSeconds)}
        </span>
      </div>
      <button
        type="button"
        onClick={onToggle}
        className={`min-h-16 min-w-28 rounded-xl px-5 text-lg font-bold text-zinc-950 ${resting || notStarted ? 'bg-emerald-500' : 'bg-sky-500'}`}
      >
        {notStarted ? 'START' : resting ? 'ACTIVE' : 'REST'}
      </button>
      {onFinish && (
        <button type="button" onClick={onFinish} className="min-h-16 rounded-xl bg-zinc-800 px-4 font-semibold">
          Finish
        </button>
      )}
    </div>
  )
}
