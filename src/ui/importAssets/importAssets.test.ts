// The files the import screen hands out must stay valid for the import format.
import { describe, expect, it } from 'vitest'
import { readWorkoutImport } from '../../domain/index.ts'
import aiPrompt from './ai-prompt.txt?raw'
import exampleCsv from './example-workouts.csv?raw'

describe('import assets', () => {
  it('the example CSV reads with no bad rows and no warnings', () => {
    const result = readWorkoutImport(exampleCsv, { unit: 'lb', today: '2026-12-13' })

    expect(result.ok && result.checked.badRows).toEqual([])
    expect(result.ok && result.checked.warnings).toEqual([])
    expect(result.ok && result.checked.rows.length).toBe(17)
    // It shows each feature: a warm-up, an RPE, a quoted note with a comma, bodyweight at 0.
    const rows = result.ok ? result.checked.rows : []
    expect(rows.some((row) => row.isWarmup)).toBe(true)
    expect(rows.some((row) => row.rpe !== null)).toBe(true)
    expect(rows.some((row) => row.notes?.includes(',') ?? false)).toBe(true)
    expect(rows.some((row) => row.exercise === 'Pullups' && row.weightLb === 0)).toBe(true)
  })

  it("the AI prompt asks for the import format's exact header", () => {
    expect(aiPrompt).toContain('\ndate,exercise,weight,reps,rpe,warmup,notes\n')
  })
})
