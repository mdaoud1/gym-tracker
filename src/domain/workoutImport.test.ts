import { describe, expect, it } from 'vitest'
import { MAX_IMPORT_SETS, matchImportNames, planWorkoutImport, readWorkoutImport, type CheckedImport } from './index.ts'

const TODAY = '2026-06-15'
const LB = { unit: 'lb', today: TODAY } as const

function csv(...lines: string[]): string {
  return lines.join('\n') + '\n'
}

describe('Read workout import', () => {
  it('reads every column of a set row', () => {
    const result = readWorkoutImport(
      csv('date,exercise,weight,reps,rpe,warmup,notes', '2026-03-02,Bench Press,135.5,8,8.5,yes,felt easy'),
      LB,
    )

    expect(result).toEqual({
      ok: true,
      checked: {
        rows: [
          {
            line: 2,
            date: '2026-03-02',
            exercise: 'Bench Press',
            weightLb: 135.5,
            reps: 8,
            rpe: 8.5,
            isWarmup: true,
            notes: 'felt easy',
          },
        ],
        badRows: [],
        warnings: [],
        names: [{ name: 'Bench Press', setCount: 1 }],
      },
    })
  })

  it('finds columns by header name in any order, case and spaces ignored; optional columns may be missing', () => {
    const result = readWorkoutImport(csv(' Reps ,WEIGHT,exercise,Date', '5,225,Squat,2026-03-02'), LB)

    expect(result.ok && result.checked.rows).toEqual([
      { line: 2, date: '2026-03-02', exercise: 'Squat', weightLb: 225, reps: 5, rpe: null, isWarmup: false, notes: null },
    ])
  })

  it('fails the whole file when a required column is missing', () => {
    expect(readWorkoutImport(csv('date,exercise,rpe', '2026-03-02,Squat,8'), LB)).toEqual({
      ok: false,
      failure: { kind: 'missing-columns', columns: ['weight', 'reps'] },
    })
  })

  it('fails an empty file', () => {
    expect(readWorkoutImport('\n\n', LB)).toEqual({ ok: false, failure: { kind: 'empty' } })
  })

  it('skips bad rows, reporting each with its line number and reason', () => {
    const result = readWorkoutImport(
      csv(
        'date,exercise,weight,reps,rpe,warmup',
        '2026-02-30,Squat,100,5,,', // 2: not a calendar date
        '03/02/2026,Squat,100,5,,', // 3: not YYYY-MM-DD
        '2026-06-16,Squat,100,5,,', // 4: after today
        '2026-03-02, ,100,5,,', // 5: no exercise
        '2026-03-02,Squat,heavy,5,,', // 6
        '2026-03-02,Squat,,5,,', // 7: weight missing
        '2026-03-02,Squat,-5,5,,', // 8
        '2026-03-02,Squat,10000,5,,', // 9
        '2026-03-02,Squat,100,0,,', // 10
        '2026-03-02,Squat,100,5.5,,', // 11
        '2026-03-02,Squat,100,,,', // 12
        '2026-03-02,Squat,100,5,10.5,', // 13
        '2026-03-02,Squat,100,5,7.3,', // 14
        '2026-03-02,Squat,100,5,,no', // 15
        '2026-06-15,Squat,0,1,10,YES', // 16: valid: today, bodyweight, RPE 10
      ),
      LB,
    )

    expect(result.ok && result.checked.badRows).toEqual([
      { line: 2, reason: 'bad-date' },
      { line: 3, reason: 'bad-date' },
      { line: 4, reason: 'future-date' },
      { line: 5, reason: 'missing-exercise' },
      { line: 6, reason: 'bad-weight' },
      { line: 7, reason: 'bad-weight' },
      { line: 8, reason: 'negative-weight' },
      { line: 9, reason: 'weight-too-heavy' },
      { line: 10, reason: 'bad-reps' },
      { line: 11, reason: 'bad-reps' },
      { line: 12, reason: 'bad-reps' },
      { line: 13, reason: 'bad-rpe' },
      { line: 14, reason: 'bad-rpe' },
      { line: 15, reason: 'bad-warmup' },
    ])
    expect(result.ok && result.checked.rows.map((row) => [row.line, row.isWarmup])).toEqual([[16, true]])
  })

  it('lists distinct names with their valid set counts in first-appearance order; blank lines keep line numbers', () => {
    const result = readWorkoutImport(
      csv('date,exercise,weight,reps', '2026-03-02,Squat,100,5', '', '2026-03-02,Bench,100,5', '2026-03-02,Squat,x,5', '2026-03-03,Squat,100,5'),
      LB,
    )

    expect(result.ok && result.checked.names).toEqual([
      { name: 'Squat', setCount: 2 },
      { name: 'Bench', setCount: 1 },
    ])
    expect(result.ok && result.checked.badRows).toEqual([{ line: 5, reason: 'bad-weight' }])
  })
})

describe('Read workout import: CSV as spreadsheets and AI chats write it', () => {
  const rowsOf = (text: string) => {
    const result = readWorkoutImport(text, LB)
    if (!result.ok) throw new Error(`did not read: ${result.failure.kind}`)
    return result.checked.rows.map((row) => [row.line, row.exercise, row.weightLb, row.notes])
  }

  it('reads quoted fields holding commas, doubled quotes and line breaks; later line numbers still match the file', () => {
    const text = csv(
      'date,exercise,weight,reps,notes',
      '2026-03-02,"Bench Press, Incline",100,8,"too light, first time"',
      '2026-03-02,Squat,200,5,"said ""easy"""',
      '2026-03-02,Row,90,10,"line one',
      'line two"',
      '2026-03-02,Curl,x,10,', // line 6: bad weight, after the two-line record
      '"2026-03-03","Dip","0","8",""',
    )

    expect(rowsOf(text)).toEqual([
      [2, 'Bench Press, Incline', 100, 'too light, first time'],
      [3, 'Squat', 200, 'said "easy"'],
      [4, 'Row', 90, 'line one\nline two'],
      [7, 'Dip', 0, null],
    ])
    const result = readWorkoutImport(text, LB)
    expect(result.ok && result.checked.badRows).toEqual([{ line: 6, reason: 'bad-weight' }])
  })

  it('accepts a leading BOM, CRLF line endings and blank lines', () => {
    const text = '\uFEFFdate,exercise,weight,reps\r\n\r\n2026-03-02,Squat,100,5\r\n   \r\n2026-03-03,Bench,80,8\r\n\r\n'

    expect(rowsOf(text)).toEqual([
      [3, 'Squat', 100, null],
      [5, 'Bench', 80, null],
    ])
  })

  it('drops lines that are only a code fence, with or without a language', () => {
    const text = csv('```csv', 'date,exercise,weight,reps', '2026-03-02,Squat,100,5', '```', '~~~', '``` ')

    expect(rowsOf(text)).toEqual([[3, 'Squat', 100, null]])
  })

  it('keeps a fence inside a quoted note', () => {
    expect(rowsOf(csv('date,exercise,weight,reps,notes', '2026-03-02,Squat,100,5,"```"'))).toEqual([[2, 'Squat', 100, '```']])
  })

  it('ignores unknown columns, with a warning naming them', () => {
    const result = readWorkoutImport(csv('date,Set,exercise,weight,reps,Tempo,', '2026-03-02,1,Squat,100,5,3-1-1,'), LB)

    expect(result.ok && result.checked.warnings).toEqual([{ kind: 'ignored-columns', columns: ['Set', 'Tempo'] }])
    expect(result.ok && result.checked.rows.map((row) => row.exercise)).toEqual(['Squat'])
  })

  it('warns about nothing when every column is known', () => {
    const result = readWorkoutImport(csv('date,exercise,weight,reps,rpe,warmup,notes', '2026-03-02,Squat,100,5,,,'), LB)

    expect(result.ok && result.checked.warnings).toEqual([])
  })
})

describe('Read workout import: kg files', () => {
  const KG = { unit: 'kg', today: TODAY } as const
  const weights = (unit: typeof KG | typeof LB, ...values: string[]) => {
    const result = readWorkoutImport(csv('date,exercise,weight,reps', ...values.map((value) => `2026-03-02,Squat,${value},5`)), unit)
    if (!result.ok) throw new Error(`did not read: ${result.failure.kind}`)
    return { lb: result.checked.rows.map((row) => row.weightLb), bad: result.checked.badRows }
  }

  it('converts kg to lb once, rounded to 0.01', () => {
    expect(weights(KG, '100', '0', '2.5', '22.5', '142.5').lb).toEqual([220.46, 0, 5.51, 49.6, 314.16])
  })

  it('leaves lb files exactly as written', () => {
    expect(weights(LB, '100', '0', '2.5', '135.25').lb).toEqual([100, 0, 2.5, 135.25])
  })

  it('checks the maximum after conversion: a kg weight under the lb limit can still be too heavy', () => {
    const lb = weights(LB, '1000', '9999').lb
    const kg = weights(KG, '1000', '9999')
    expect(lb).toEqual([1000, 9999])
    expect(kg.lb).toEqual([2204.62])
    expect(kg.bad).toEqual([{ line: 3, reason: 'weight-too-heavy' }])
  })
})

describe('Read workout import: file-level failures', () => {
  it('fails empty input, whitespace and a lone code fence', () => {
    for (const text of ['', '  \n\r\n', '```\n```\n']) {
      expect(readWorkoutImport(text, LB)).toEqual({ ok: false, failure: { kind: 'empty' } })
    }
  })

  it('fails a file whose first line names none of the required columns', () => {
    expect(readWorkoutImport(csv('2026-03-02,Squat,100,5', '2026-03-03,Squat,100,5'), LB)).toEqual({
      ok: false,
      failure: { kind: 'no-header' },
    })
  })

  it('fails when no valid rows are left, listing the bad ones', () => {
    expect(readWorkoutImport(csv('date,exercise,weight,reps', '2026-03-02,Squat,heavy,5', '2099-01-01,Squat,100,5'), LB)).toEqual({
      ok: false,
      failure: {
        kind: 'no-valid-rows',
        badRows: [
          { line: 2, reason: 'bad-weight' },
          { line: 3, reason: 'future-date' },
        ],
      },
    })
    expect(readWorkoutImport(csv('date,exercise,weight,reps'), LB)).toEqual({ ok: false, failure: { kind: 'no-valid-rows', badRows: [] } })
  })

  it(`takes up to ${MAX_IMPORT_SETS} valid sets and refuses more`, () => {
    const file = (sets: number) => csv('date,exercise,weight,reps', ...Array.from({ length: sets }, () => '2026-03-02,Squat,100,5'), '2026-03-02,Squat,x,5')

    const atLimit = readWorkoutImport(file(MAX_IMPORT_SETS), LB)
    expect(atLimit.ok && atLimit.checked.rows.length).toBe(MAX_IMPORT_SETS)
    expect(readWorkoutImport(file(MAX_IMPORT_SETS + 1), LB)).toEqual({
      ok: false,
      failure: { kind: 'too-many-sets', setCount: MAX_IMPORT_SETS + 1, limit: MAX_IMPORT_SETS },
    })
  })
})

function checked(text: string): CheckedImport {
  const result = readWorkoutImport(text, LB)
  if (!result.ok) throw new Error(`fixture did not read: ${result.failure.kind}`)
  return result.checked
}

const exercise = (exerciseId: string) => ({ kind: 'exercise', exerciseId }) as const

describe('Plan workout import', () => {
  it('makes one workout per date in date order, exercises by first appearance, sets in file order numbered 1..n', () => {
    const file = checked(
      csv(
        'date,exercise,weight,reps,rpe,warmup',
        '2026-03-05,Squat,135,5,,yes',
        '2026-03-02,Bench,100,8,,',
        '2026-03-05,Squat,225,5,8,',
        '2026-03-02,Row,90,10,,',
        '2026-03-02,Bench,110,6,9.5,', // Bench comes back after Row: still one entry, first position
      ),
    )

    const result = planWorkoutImport(file, { Squat: exercise('squat-id'), Bench: exercise('bench-id'), Row: exercise('row-id') }, [])

    expect(result).toEqual({
      ok: true,
      plan: {
        workouts: [
          {
            date: '2026-03-02',
            notes: null,
            exercises: [
              {
                exerciseId: 'bench-id',
                sets: [
                  { setNumber: 1, weightLb: 100, reps: 8, rpe: null, isWarmup: false },
                  { setNumber: 2, weightLb: 110, reps: 6, rpe: 9.5, isWarmup: false },
                ],
              },
              { exerciseId: 'row-id', sets: [{ setNumber: 1, weightLb: 90, reps: 10, rpe: null, isWarmup: false }] },
            ],
          },
          {
            date: '2026-03-05',
            notes: null,
            exercises: [
              {
                exerciseId: 'squat-id',
                sets: [
                  { setNumber: 1, weightLb: 135, reps: 5, rpe: null, isWarmup: true },
                  { setNumber: 2, weightLb: 225, reps: 5, rpe: 8, isWarmup: false },
                ],
              },
            ],
          },
        ],
        summary: { workoutCount: 2, setCount: 5, exerciseCount: 3, heaviestWeightLb: 225, firstDate: '2026-03-02', lastDate: '2026-03-05' },
        clashDates: [],
      },
    })
  })

  it("combines set notes into the workout's notes: one line per exercise, each note once", () => {
    const file = checked(
      csv(
        'date,exercise,weight,reps,notes',
        '2026-03-02,Pull Up,0,8,bodyweight 180',
        '2026-03-02,Curl,30,12,',
        '2026-03-02,Pull Up,0,7,bodyweight 180',
        '2026-03-02,Pull Up,0,6,grip slipped',
        '2026-03-02,Curl,30,10,ez bar',
        '2026-03-03,Curl,30,10,',
      ),
    )

    const result = planWorkoutImport(file, { 'Pull Up': exercise('pull-up-id'), Curl: exercise('curl-id') }, [])

    expect(result.ok && result.plan.workouts.map((workout) => workout.notes)).toEqual([
      'Pull Up: bodyweight 180; grip slipped\nCurl: ez bar',
      null,
    ])
  })

  it('refuses names that have no resolution', () => {
    const file = checked(csv('date,exercise,weight,reps', '2026-03-02,Squat,100,5', '2026-03-02,Lunge,50,8', '2026-03-02,Dip,0,8'))

    expect(planWorkoutImport(file, { Squat: exercise('squat-id') }, [])).toEqual({ ok: false, unresolvedNames: ['Lunge', 'Dip'] })
  })

  describe('clash dates', () => {
    const file = checked(
      csv('date,exercise,weight,reps', '2026-03-09,Squat,100,5', '2026-03-02,Squat,100,5', '2026-03-05,Squat,100,5', '2026-03-02,Squat,110,5'),
    )
    const clashes = (existingDates: string[]) => {
      const result = planWorkoutImport(file, { Squat: exercise('squat-id') }, existingDates)
      return result.ok ? result.plan.clashDates : 'not planned'
    }

    it('reports none when no planned date has a workout yet', () => {
      expect(clashes([])).toEqual([])
      expect(clashes(['2026-03-01', '2026-03-10'])).toEqual([])
    })

    it('reports each planned date that already has a workout, in date order', () => {
      expect(clashes(['2026-03-09', '2026-02-01', '2026-03-05'])).toEqual(['2026-03-05', '2026-03-09'])
    })

    it('reports a date once when the file has it on several rows and the app has several workouts on it', () => {
      expect(clashes(['2026-03-02', '2026-03-02'])).toEqual(['2026-03-02'])
    })
  })
})

describe('Match import names', () => {
  const library = [
    { id: 'bench-id', name: 'Barbell Bench Press - Medium Grip', primaryMuscles: ['chest'], archivedAt: null },
    { id: 'pushdown-id', name: 'Triceps Pushdown', primaryMuscles: ['triceps'], archivedAt: null },
    { id: 'old-curl-id', name: 'My Curl', primaryMuscles: ['biceps'], archivedAt: '2026-01-01T00:00:00.000Z' },
  ]

  it('matches names that equal a library name ignoring case, spacing and punctuation; others have no match', () => {
    const names = [
      { name: 'barbell bench press medium grip', setCount: 3 },
      { name: 'TRICEPS  push-down', setCount: 2 },
      { name: 'Triceps Pushdowns', setCount: 1 },
      { name: 'my curl', setCount: 4 }, // archived: never matched
    ]

    expect(matchImportNames(names, library)).toEqual([
      { name: 'barbell bench press medium grip', match: { kind: 'exact', exerciseId: 'bench-id' } },
      { name: 'TRICEPS  push-down', match: { kind: 'exact', exerciseId: 'pushdown-id' } },
      { name: 'Triceps Pushdowns', match: { kind: 'none' } },
      { name: 'my curl', match: { kind: 'none' } },
    ])
  })

  it('picks the same exercise whatever order the library comes in when two names are equal', () => {
    const twins = [
      { id: 'b', name: 'Leg Press', primaryMuscles: [], archivedAt: null },
      { id: 'a', name: 'leg press', primaryMuscles: [], archivedAt: null },
    ]
    const names = [{ name: 'Leg Press', setCount: 1 }]

    expect(matchImportNames(names, twins)).toEqual(matchImportNames(names, [...twins].reverse()))
  })
})
