import { describe, expect, it } from 'vitest'
import { todayPlan } from './index.ts'
import { finishedWorkout } from './testing/builders.ts'

const day = (id: string, position: number) => ({ id, position, name: id.toUpperCase() })
const ppl = { id: 'ppl', isActive: true, days: [day('push', 0), day('pull', 1), day('legs', 2)] }
const bro = { id: 'bro', isActive: false, days: [day('chest', 0)] }

describe("Today's plan", () => {
  it('says there are no splits when the user has none', () => {
    expect(todayPlan([], [])).toEqual({ kind: 'no-splits' })
  })

  it('says no split is active when none is', () => {
    expect(todayPlan([{ ...ppl, isActive: false }, bro], [])).toEqual({ kind: 'no-active-split' })
  })

  it('says the active split has no split days', () => {
    const empty = { id: 'empty', isActive: true, days: [] }

    expect(todayPlan([bro, empty], [])).toEqual({ kind: 'no-split-days', split: empty })
  })

  it("is the active split's next split day in rotation, as the split's own day", () => {
    const workouts = [finishedWorkout('push', '2026-03-01T11:00:00.000Z')]

    const plan = todayPlan([bro, ppl], workouts)

    expect(plan).toEqual({ kind: 'next', split: ppl, day: day('pull', 1) })
    expect(plan.kind === 'next' && plan.day).toBe(ppl.days[1])
  })
})
