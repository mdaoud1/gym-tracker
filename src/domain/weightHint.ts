// How the weight of a set is meant for an exercise's equipment (see the weight conventions in CLAUDE.md).
import { EQUIPMENT, type Equipment } from './exerciseVocabulary.ts'

export type WeightHint = 'per dumbbell' | 'added load'

/** Dumbbells: the weight of one dumbbell. Bodyweight exercises: the load added (0 = bodyweight only). */
const WEIGHT_HINTS: Partial<Record<Equipment, WeightHint>> = {
  dumbbell: 'per dumbbell',
  'body only': 'added load',
}

const EQUIPMENT_SET: ReadonlySet<string> = new Set(EQUIPMENT)

function isEquipment(value: string): value is Equipment {
  return EQUIPMENT_SET.has(value)
}

/**
 * The hint shown with the weight field for this equipment, or null when the weight is simply the load.
 * Takes the stored text: anything outside `EQUIPMENT` has no hint.
 */
export function weightHint(equipment: string | null): WeightHint | null {
  if (equipment === null || !isEquipment(equipment)) return null
  return WEIGHT_HINTS[equipment] ?? null
}
