import { describe, expect, it } from 'vitest'
import {
  MAX_IMPORT_SETS,
  matchImportNames,
  planWorkoutImport,
  readWorkoutImport,
  resolveImportNames,
  type CheckedImport,
} from './index.ts'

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
        '2026-03-02,Squat,135.125,5,,', // 17: more decimals than the logger takes
        '2026-03-02,Squat,9999.99,5,,', // 18: valid: the heaviest a set can be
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
      { line: 17, reason: 'weight-too-precise' },
    ])
    expect(result.ok && result.checked.rows.map((row) => [row.line, row.isWarmup])).toEqual([
      [16, true],
      [18, false],
    ])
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
    expect(weights(KG, '100', '0', '2.5', '22.5', '142.5', '20.125').lb).toEqual([220.46, 0, 5.51, 49.6, 314.16, 44.37])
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

  it('leaves out the sets of skipped names, and a date with only skipped names plans no workout', () => {
    const file = checked(
      csv('date,exercise,weight,reps', '2026-03-02,Squat,100,5', '2026-03-02,Stretch,0,1', '2026-03-03,Stretch,0,1', '2026-03-04,Squat,110,5'),
    )

    const result = planWorkoutImport(file, { Squat: exercise('squat-id'), Stretch: { kind: 'skip' } }, ['2026-03-03'])

    expect(result.ok && result.plan.workouts.map((workout) => [workout.date, workout.exercises.map((item) => item.sets.length)])).toEqual([
      ['2026-03-02', [1]],
      ['2026-03-04', [1]],
    ])
    expect(result.ok && result.plan.summary).toMatchObject({ workoutCount: 2, setCount: 2, exerciseCount: 1, firstDate: '2026-03-02', lastDate: '2026-03-04' })
    expect(result.ok && result.plan.clashDates).toEqual([])
  })

  it('merges two spellings resolved to one exercise into one workout exercise, sets in file order', () => {
    const file = checked(
      csv(
        'date,exercise,weight,reps',
        '2026-03-02,Triceps Pushdowns,40,12',
        '2026-03-02,Curl,30,10',
        '2026-03-02,Triceps Push downs,45,10',
        '2026-03-02,Triceps Pushdowns,50,8',
      ),
    )

    const result = planWorkoutImport(
      file,
      { 'Triceps Pushdowns': exercise('pushdown-id'), 'Triceps Push downs': exercise('pushdown-id'), Curl: exercise('curl-id') },
      [],
    )

    expect(result.ok && result.plan.workouts[0]?.exercises).toEqual([
      {
        exerciseId: 'pushdown-id',
        sets: [
          { setNumber: 1, weightLb: 40, reps: 12, rpe: null, isWarmup: false },
          { setNumber: 2, weightLb: 45, reps: 10, rpe: null, isWarmup: false },
          { setNumber: 3, weightLb: 50, reps: 8, rpe: null, isWarmup: false },
        ],
      },
      { exerciseId: 'curl-id', sets: [{ setNumber: 1, weightLb: 30, reps: 10, rpe: null, isWarmup: false }] },
    ])
    expect(result.ok && result.plan.summary.exerciseCount).toBe(2)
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
  const exercise = (id: string, name: string, archivedAt: string | null = null) => ({ id, name, primaryMuscles: [], archivedAt, isBuiltIn: true })
  const custom = (id: string, name: string) => ({ ...exercise(id, name), isBuiltIn: false })
  const library = [
    exercise('bench-id', 'Barbell Bench Press - Medium Grip'),
    exercise('incline-db-id', 'Incline Dumbbell Press'),
    exercise('pushdown-id', 'Triceps Pushdown'),
    exercise('db-shoulder-id', 'Dumbbell Shoulder Press'),
    exercise('bb-shoulder-id', 'Barbell Shoulder Press'),
    exercise('ohp-id', 'Standing Military Press'),
    exercise('pull-up-id', 'Pullups'),
    exercise('leg-press-id', 'Leg Press'),
    exercise('curl-id', 'Dumbbell Bicep Curl'),
    exercise('old-curl-id', 'My Curl', '2026-01-01T00:00:00.000Z'),
  ]
  const match = (name: string, exercises = library) => matchImportNames([{ name, setCount: 1 }], exercises)[0]?.match

  it('matches names equal to a library name ignoring case, spacing and punctuation', () => {
    expect(match('barbell bench press medium grip')).toEqual({ kind: 'exact', exerciseId: 'bench-id' })
    expect(match('TRICEPS  push-down')).toEqual({ kind: 'exact', exerciseId: 'pushdown-id' })
  })

  it('suggests through plurals and split words: two spellings of one exercise get the same suggestion', () => {
    expect(match('Triceps Pushdowns')).toEqual({ kind: 'suggested', exerciseId: 'pushdown-id' })
    expect(match('Triceps Push downs')).toEqual({ kind: 'suggested', exerciseId: 'pushdown-id' })
    expect(match('Leg Presses')).toEqual({ kind: 'suggested', exerciseId: 'leg-press-id' })
  })

  it('expands shorthand and common misspellings', () => {
    expect(match('Dumbell Shoulder Press')).toEqual({ kind: 'suggested', exerciseId: 'db-shoulder-id' })
    expect(match('DB Shoulder Press')).toEqual({ kind: 'suggested', exerciseId: 'db-shoulder-id' })
    expect(match('BB shoulder press')).toEqual({ kind: 'suggested', exerciseId: 'bb-shoulder-id' })
    expect(match('Incline DB press')).toEqual({ kind: 'suggested', exerciseId: 'incline-db-id' })
    expect(match('Pull-ups')).toEqual({ kind: 'exact', exerciseId: 'pull-up-id' })
    expect(match('Pull ups')).toEqual({ kind: 'exact', exerciseId: 'pull-up-id' })
  })

  it('breaks a tie towards barbell when the name names no equipment, but never suggests on that alone', () => {
    const squats = [exercise('goblet-id', 'Goblet Squat'), exercise('bb-squat-id', 'Barbell Squat'), exercise('db-squat-id', 'Dumbbell Squat')]

    expect(match('Squats', squats)).toEqual({ kind: 'suggested', exerciseId: 'bb-squat-id' })
    expect(match('DB squat', squats)).toEqual({ kind: 'suggested', exerciseId: 'db-squat-id' })
    expect(match('Dips', squats)).toEqual({ kind: 'none' })
  })

  it("offers the user's custom exercises alongside built-ins, ranked the same way", () => {
    const withCustom = [...library, custom('custom-id', 'Cable Pushdown Rope')]

    expect(match('rope pushdowns', withCustom)).toEqual({ kind: 'suggested', exerciseId: 'custom-id' })
    expect(match('cable pushdown rope', withCustom)).toEqual({ kind: 'exact', exerciseId: 'custom-id' })
  })

  it("prefers the user's own exercise over a built-in that ties with it", () => {
    const twins = [exercise('built-in-id', 'Leg Press'), custom('mine-id', 'leg press')]
    const nearTwins = [exercise('built-in-id', 'Hack Squat Machine'), custom('mine-id', 'Hack Squat Belt')]

    expect(match('Leg Press', twins)).toEqual({ kind: 'exact', exerciseId: 'mine-id' })
    expect(match('Leg Press', [...twins].reverse())).toEqual({ kind: 'exact', exerciseId: 'mine-id' })
    expect(match('hack squat', nearTwins)).toEqual({ kind: 'suggested', exerciseId: 'mine-id' })
  })

  it('never offers an archived exercise', () => {
    expect(match('my curl')).toEqual({ kind: 'suggested', exerciseId: 'curl-id' })
    expect(match('my curl', [{ ...custom('old-curl-id', 'My Curl'), archivedAt: '2026-01-01T00:00:00.000Z' }])).toEqual({ kind: 'none' })
  })

  it('suggests nothing when no exercise shares a word', () => {
    expect(match('Farmer carry')).toEqual({ kind: 'none' })
    expect(match('with the machine')).toEqual({ kind: 'none' })
  })

  it('gives the same answer whatever order the names and the library come in', () => {
    const names = ['Triceps Push downs', 'DB Shoulder Press', 'press', 'Leg Press', 'Farmer carry'].map((name) => ({ name, setCount: 1 }))
    const twins = [...library, exercise('b', 'Leg Press'), exercise('a', 'leg press')]

    const forward = matchImportNames(names, twins)
    const reversed = matchImportNames([...names].reverse(), [...twins].reverse())
    expect([...reversed].reverse()).toEqual(forward)
    expect(forward.find((item) => item.name === 'Leg Press')?.match).toEqual({ kind: 'exact', exerciseId: 'a' })
  })
})

describe('Resolve import names', () => {
  const matches = [
    { name: 'Squat', match: { kind: 'exact', exerciseId: 'squat-id' } },
    { name: 'DB press', match: { kind: 'suggested', exerciseId: 'press-id' } },
    { name: 'Farmer carry', match: { kind: 'none' } },
  ] as const

  it('resolves exact matches by themselves; suggestions and unmatched names stay open until chosen', () => {
    expect(resolveImportNames(matches, {})).toEqual({
      resolutions: { Squat: { kind: 'exercise', exerciseId: 'squat-id' } },
      unresolvedNames: ['DB press', 'Farmer carry'],
    })
  })

  it("a user's choice wins, over an exact match too, and skip counts as resolved", () => {
    const choices = {
      Squat: { kind: 'exercise', exerciseId: 'front-squat-id' },
      'DB press': { kind: 'exercise', exerciseId: 'press-id' },
      'Farmer carry': { kind: 'skip' },
    } as const

    expect(resolveImportNames(matches, choices)).toEqual({ resolutions: choices, unresolvedNames: [] })
  })
})

