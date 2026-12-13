import { describe, expect, it } from 'vitest'
import { nextSplitDay } from './index.ts'
import { finishedWorkout, splitDay } from './testing/builders.ts'

describe('Next split day', () => {
  it('is nothing when there is no active split or it has no split days', () => {
    expect(nextSplitDay([], [])).toBeNull()
    expect(nextSplitDay([], [finishedWorkout('push', '2026-03-01T11:00:00.000Z')])).toBeNull()
  })

  it('is the first split day by position when no workout from the active split was finished', () => {
    const splitDays = [splitDay('legs', 2), splitDay('push', 0), splitDay('pull', 1)]

    expect(nextSplitDay(splitDays, [])).toEqual(splitDay('push', 0))
  })

  it('is the split day after the split day of the last finished workout', () => {
    const splitDays = [splitDay('push', 0), splitDay('pull', 1), splitDay('legs', 2)]
    const workouts = [finishedWorkout('push', '2026-03-01T11:00:00.000Z')]

    expect(nextSplitDay(splitDays, workouts)).toEqual(splitDay('pull', 1))
  })

  it('wraps from the last split day to the first', () => {
    const splitDays = [splitDay('push', 0), splitDay('pull', 1), splitDay('legs', 2)]
    const workouts = [finishedWorkout('legs', '2026-03-01T11:00:00.000Z')]

    expect(nextSplitDay(splitDays, workouts)).toEqual(splitDay('push', 0))
  })

  it('follows position, not the order the split days are given in', () => {
    const splitDays = [splitDay('legs', 2), splitDay('push', 0), splitDay('pull', 1)]
    const workouts = [finishedWorkout('pull', '2026-03-01T11:00:00.000Z')]

    expect(nextSplitDay(splitDays, workouts)).toEqual(splitDay('legs', 2))
  })

  it('steps over gaps in positions', () => {
    const splitDays = [splitDay('push', 3), splitDay('pull', 10), splitDay('legs', 40)]

    expect(nextSplitDay(splitDays, [finishedWorkout('push', '2026-03-01T11:00:00.000Z')])).toEqual(
      splitDay('pull', 10),
    )
    expect(nextSplitDay(splitDays, [finishedWorkout('legs', '2026-03-01T11:00:00.000Z')])).toEqual(
      splitDay('push', 3),
    )
  })

  it('uses the most recently ended workout, whatever order workouts are given in', () => {
    const splitDays = [splitDay('push', 0), splitDay('pull', 1), splitDay('legs', 2)]
    const workouts = [
      finishedWorkout('push', '2026-03-01T11:00:00.000Z'),
      finishedWorkout('pull', '2026-03-05T11:00:00.000Z'),
      finishedWorkout('legs', '2026-03-03T11:00:00.000Z'),
    ]

    expect(nextSplitDay(splitDays, workouts)).toEqual(splitDay('legs', 2))
  })

  it('breaks a same-ended-at tie by the later split day in rotation, whatever the input order', () => {
    const splitDays = [splitDay('push', 0), splitDay('pull', 1), splitDay('legs', 2)]
    const endedAt = '2026-03-01T11:00:00.000Z'
    const pull = finishedWorkout('pull', endedAt)
    const push = finishedWorkout('push', endedAt)

    expect(nextSplitDay(splitDays, [pull, push])).toEqual(splitDay('legs', 2))
    expect(nextSplitDay(splitDays, [push, pull])).toEqual(splitDay('legs', 2))
  })

  it('ignores a later empty workout (no split day)', () => {
    const splitDays = [splitDay('push', 0), splitDay('pull', 1), splitDay('legs', 2)]
    const workouts = [
      finishedWorkout('push', '2026-03-01T11:00:00.000Z'),
      finishedWorkout(null, '2026-03-02T11:00:00.000Z'),
    ]

    expect(nextSplitDay(splitDays, workouts)).toEqual(splitDay('pull', 1))
  })

  it('is never changed by imported workouts (they have no split day), whatever their dates', () => {
    const splitDays = [splitDay('push', 0), splitDay('pull', 1), splitDay('legs', 2)]
    const logged = [finishedWorkout('push', '2026-03-01T11:00:00.000Z')]
    // Imported workouts end at their start: noon local on the date in the file, before or after real logs.
    const imported = [
      finishedWorkout(null, '2026-01-05T12:00:00.000Z'),
      finishedWorkout(null, '2026-03-01T12:00:00.000Z'),
      finishedWorkout(null, '2026-03-05T12:00:00.000Z'),
    ]

    expect(nextSplitDay(splitDays, [...logged, ...imported])).toEqual(nextSplitDay(splitDays, logged))
    expect(nextSplitDay(splitDays, imported)).toEqual(splitDay('push', 0))
  })

  it('ignores a later workout from another split', () => {
    const splitDays = [splitDay('push', 0), splitDay('pull', 1), splitDay('legs', 2)]
    const workouts = [
      finishedWorkout('push', '2026-03-01T11:00:00.000Z'),
      finishedWorkout('arms-of-other-split', '2026-03-02T11:00:00.000Z'),
    ]

    expect(nextSplitDay(splitDays, workouts)).toEqual(splitDay('pull', 1))
  })

  it('ignores a later workout whose split day was deleted', () => {
    const splitDays = [splitDay('push', 0), splitDay('legs', 2)]
    const workouts = [
      finishedWorkout('push', '2026-03-01T11:00:00.000Z'),
      // 'pull' (position 1) was deleted from the split, so its workout arrives with a null split day.
      finishedWorkout(null, '2026-03-02T11:00:00.000Z'),
    ]

    expect(nextSplitDay(splitDays, workouts)).toEqual(splitDay('legs', 2))
  })

  it('is the first split day when only empty or other-split workouts were finished', () => {
    const splitDays = [splitDay('push', 0), splitDay('pull', 1)]
    const workouts = [
      finishedWorkout(null, '2026-03-01T11:00:00.000Z'),
      finishedWorkout('other', '2026-03-02T11:00:00.000Z'),
    ]

    expect(nextSplitDay(splitDays, workouts)).toEqual(splitDay('push', 0))
  })
})
