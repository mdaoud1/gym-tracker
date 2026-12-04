import { describe, expect, it } from 'vitest'
import { nextSplitDay } from './index.ts'
import { finishedWorkout, splitDay } from './testing/builders.ts'

describe('Next split day', () => {
  it('is nothing when there is no active split or it has no days', () => {
    expect(nextSplitDay([], [])).toBeNull()
    expect(nextSplitDay([], [finishedWorkout('push', '2026-03-01T11:00:00.000Z')])).toBeNull()
  })

  it('is the first day by position when no workout from the active split was finished', () => {
    const days = [splitDay('legs', 2), splitDay('push', 0), splitDay('pull', 1)]

    expect(nextSplitDay(days, [])).toEqual(splitDay('push', 0))
  })

  it('is the day after the split day of the last finished workout', () => {
    const days = [splitDay('push', 0), splitDay('pull', 1), splitDay('legs', 2)]
    const workouts = [finishedWorkout('push', '2026-03-01T11:00:00.000Z')]

    expect(nextSplitDay(days, workouts)).toEqual(splitDay('pull', 1))
  })

  it('wraps from the last day to the first', () => {
    const days = [splitDay('push', 0), splitDay('pull', 1), splitDay('legs', 2)]
    const workouts = [finishedWorkout('legs', '2026-03-01T11:00:00.000Z')]

    expect(nextSplitDay(days, workouts)).toEqual(splitDay('push', 0))
  })

  it('follows position, not the order the days are given in', () => {
    const days = [splitDay('legs', 2), splitDay('push', 0), splitDay('pull', 1)]
    const workouts = [finishedWorkout('pull', '2026-03-01T11:00:00.000Z')]

    expect(nextSplitDay(days, workouts)).toEqual(splitDay('legs', 2))
  })

  it('steps over gaps in positions', () => {
    const days = [splitDay('push', 3), splitDay('pull', 10), splitDay('legs', 40)]

    expect(nextSplitDay(days, [finishedWorkout('push', '2026-03-01T11:00:00.000Z')])).toEqual(
      splitDay('pull', 10),
    )
    expect(nextSplitDay(days, [finishedWorkout('legs', '2026-03-01T11:00:00.000Z')])).toEqual(
      splitDay('push', 3),
    )
  })

  it('uses the most recently ended workout, whatever order workouts are given in', () => {
    const days = [splitDay('push', 0), splitDay('pull', 1), splitDay('legs', 2)]
    const workouts = [
      finishedWorkout('push', '2026-03-01T11:00:00.000Z'),
      finishedWorkout('pull', '2026-03-05T11:00:00.000Z'),
      finishedWorkout('legs', '2026-03-03T11:00:00.000Z'),
    ]

    expect(nextSplitDay(days, workouts)).toEqual(splitDay('legs', 2))
  })

  it('ignores a later empty workout (no split day)', () => {
    const days = [splitDay('push', 0), splitDay('pull', 1), splitDay('legs', 2)]
    const workouts = [
      finishedWorkout('push', '2026-03-01T11:00:00.000Z'),
      finishedWorkout(null, '2026-03-02T11:00:00.000Z'),
    ]

    expect(nextSplitDay(days, workouts)).toEqual(splitDay('pull', 1))
  })

  it('ignores a later workout from another split', () => {
    const days = [splitDay('push', 0), splitDay('pull', 1), splitDay('legs', 2)]
    const workouts = [
      finishedWorkout('push', '2026-03-01T11:00:00.000Z'),
      finishedWorkout('arms-of-other-split', '2026-03-02T11:00:00.000Z'),
    ]

    expect(nextSplitDay(days, workouts)).toEqual(splitDay('pull', 1))
  })

  it('ignores a later workout whose split day was deleted', () => {
    const days = [splitDay('push', 0), splitDay('legs', 2)]
    const workouts = [
      finishedWorkout('push', '2026-03-01T11:00:00.000Z'),
      // 'pull' (position 1) was deleted from the split, so its workout arrives with a null day.
      finishedWorkout(null, '2026-03-02T11:00:00.000Z'),
    ]

    expect(nextSplitDay(days, workouts)).toEqual(splitDay('legs', 2))
  })

  it('is the first day when only empty or other-split workouts were finished', () => {
    const days = [splitDay('push', 0), splitDay('pull', 1)]
    const workouts = [
      finishedWorkout(null, '2026-03-01T11:00:00.000Z'),
      finishedWorkout('other', '2026-03-02T11:00:00.000Z'),
    ]

    expect(nextSplitDay(days, workouts)).toEqual(splitDay('push', 0))
  })
})
