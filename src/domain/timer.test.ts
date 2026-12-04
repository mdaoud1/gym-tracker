import { describe, expect, it } from 'vitest'
import { currentPhaseElapsed, finishTimer, formatDuration, runningTotals, startTimer, toggleTimer } from './index.ts'

const T0 = '2026-06-01T10:00:00.000Z'

describe('Rest/Active timer', () => {
  it('starts in Active at now with zero totals', () => {
    expect(startTimer(T0)).toEqual({
      phase: 'active',
      phaseStartedAt: T0,
      activeSeconds: 0,
      restSeconds: 0,
    })
  })

  describe('current phase elapsed', () => {
    it('is the whole seconds from the phase start to now', () => {
      expect(currentPhaseElapsed(startTimer(T0), '2026-06-01T10:01:30.000Z')).toBe(90)
    })

    it('rounds sub-second remainders down', () => {
      expect(currentPhaseElapsed(startTimer(T0), '2026-06-01T10:00:04.999Z')).toBe(4)
    })

    it('counts a multi-hour gap, as when the app was killed', () => {
      expect(currentPhaseElapsed(startTimer(T0), '2026-06-01T13:00:00.000Z')).toBe(3 * 3600)
    })

    it('is 0 when now is before the phase start (clock skew)', () => {
      expect(currentPhaseElapsed(startTimer(T0), '2026-06-01T09:59:57.000Z')).toBe(0)
    })
  })

  describe('toggle', () => {
    it('closes Active into its total and starts Rest at now', () => {
      expect(toggleTimer(startTimer(T0), '2026-06-01T10:02:00.000Z')).toEqual({
        phase: 'rest',
        phaseStartedAt: '2026-06-01T10:02:00.000Z',
        activeSeconds: 120,
        restSeconds: 0,
      })
    })

    it('adds up correctly over several toggles', () => {
      let state = startTimer(T0)
      state = toggleTimer(state, '2026-06-01T10:00:40.000Z') // active 40
      state = toggleTimer(state, '2026-06-01T10:02:10.000Z') // rest 90
      state = toggleTimer(state, '2026-06-01T10:03:00.000Z') // active 50
      state = toggleTimer(state, '2026-06-01T10:05:00.000Z') // rest 120

      expect(state).toEqual({
        phase: 'active',
        phaseStartedAt: '2026-06-01T10:05:00.000Z',
        activeSeconds: 90,
        restSeconds: 210,
      })
    })

    it('adds nothing to the totals when now is before the phase start (clock skew)', () => {
      const resting = { phase: 'rest', phaseStartedAt: T0, activeSeconds: 300, restSeconds: 60 } as const

      expect(toggleTimer(resting, '2026-06-01T09:59:50.000Z')).toEqual({
        phase: 'active',
        phaseStartedAt: '2026-06-01T09:59:50.000Z',
        activeSeconds: 300,
        restSeconds: 60,
      })
    })
  })

  describe('running totals', () => {
    const resting = { phase: 'rest', phaseStartedAt: T0, activeSeconds: 300, restSeconds: 60 } as const

    it('add the open phase so far to its stored total', () => {
      expect(runningTotals(resting, '2026-06-01T10:00:45.000Z')).toEqual({
        activeSeconds: 300,
        restSeconds: 105,
      })
    })

    it('are the stored totals when now is before the phase start (clock skew)', () => {
      expect(runningTotals(resting, '2026-06-01T09:59:00.000Z')).toEqual({
        activeSeconds: 300,
        restSeconds: 60,
      })
    })
  })

  describe('finish', () => {
    it('closes an open Active phase into the final totals', () => {
      const active = { phase: 'active', phaseStartedAt: T0, activeSeconds: 300, restSeconds: 60 } as const

      expect(finishTimer(active, '2026-06-01T10:01:00.000Z')).toEqual({
        activeSeconds: 360,
        restSeconds: 60,
      })
    })

    it('closes an open Rest phase into the final totals', () => {
      const resting = { phase: 'rest', phaseStartedAt: T0, activeSeconds: 300, restSeconds: 60 } as const

      expect(finishTimer(resting, '2026-06-01T10:01:00.000Z')).toEqual({
        activeSeconds: 300,
        restSeconds: 120,
      })
    })

    it('counts a multi-hour gap in the open phase, as when the app was killed', () => {
      let state = startTimer(T0)
      state = toggleTimer(state, '2026-06-01T10:10:00.000Z') // active 600, then rest

      expect(finishTimer(state, '2026-06-01T12:10:00.000Z')).toEqual({
        activeSeconds: 600,
        restSeconds: 7200,
      })
    })
  })
})

describe('formatDuration', () => {
  it('shows m:ss under an hour, seconds zero-padded', () => {
    expect(formatDuration(0)).toBe('0:00')
    expect(formatDuration(5)).toBe('0:05')
    expect(formatDuration(90)).toBe('1:30')
    expect(formatDuration(3599)).toBe('59:59')
  })

  it('shows h:mm:ss from an hour, minutes and seconds zero-padded', () => {
    expect(formatDuration(3600)).toBe('1:00:00')
    expect(formatDuration(3 * 3600 + 5 * 60 + 7)).toBe('3:05:07')
    expect(formatDuration(12 * 3600 + 34 * 60 + 56)).toBe('12:34:56')
  })
})
