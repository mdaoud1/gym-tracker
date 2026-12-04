// Muscle and equipment vocabularies: free-exercise-db's own values for the seeded (lifting)
// exercises, so built-ins and custom exercises share one muscle filter and one equipment list.

/** Every primary muscle an exercise can have, in display order. */
export const MUSCLES = [
  'abdominals',
  'abductors',
  'adductors',
  'biceps',
  'calves',
  'chest',
  'forearms',
  'glutes',
  'hamstrings',
  'lats',
  'lower back',
  'middle back',
  'neck',
  'quadriceps',
  'shoulders',
  'traps',
  'triceps',
] as const

export type Muscle = (typeof MUSCLES)[number]

/** Every equipment value an exercise can have (or none: equipment is nullable), in display order. */
export const EQUIPMENT = [
  'bands',
  'barbell',
  'body only',
  'cable',
  'dumbbell',
  'e-z curl bar',
  'exercise ball',
  'kettlebells',
  'machine',
  'medicine ball',
  'other',
] as const

export type Equipment = (typeof EQUIPMENT)[number]
