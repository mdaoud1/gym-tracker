/** The user's own measured weight on a date, in pounds. */
export type BodyWeight = {
  id: string
  /** Calendar date, `YYYY-MM-DD`. */
  measuredOn: string
  weightLb: number
}

/** Why saving a body weight failed. */
export type SaveBodyWeightError = 'invalid-weight' | 'not-signed-in' | 'unknown'

export type SaveBodyWeightResult =
  | { ok: true; entry: BodyWeight }
  | { ok: false; error: SaveBodyWeightError }

export type BodyWeightRepository = {
  /** Logs the signed-in user's body weight for a date, replacing any entry already on that date. */
  save(measuredOn: string, weightLb: number): Promise<SaveBodyWeightResult>
  /** The signed-in user's body weights, oldest date first. */
  list(): Promise<BodyWeight[]>
}
