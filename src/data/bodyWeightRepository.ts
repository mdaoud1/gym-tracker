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

/**
 * Why deleting a body weight failed. `not-found`: the id isn't a body weight id at all. An entry that's
 * already gone (or isn't the signed-in user's) is not an error: delete is idempotent.
 */
export type DeleteBodyWeightError = 'not-found' | 'not-signed-in' | 'unknown'

export type DeleteBodyWeightResult = { ok: true } | { ok: false; error: DeleteBodyWeightError }

export type BodyWeightRepository = {
  /** Logs the signed-in user's body weight for a date, replacing any entry already on that date. */
  save(measuredOn: string, weightLb: number): Promise<SaveBodyWeightResult>
  /** The signed-in user's body weights, oldest date first. */
  list(): Promise<BodyWeight[]>
  /** Deletes one of the signed-in user's body weights. Deleting an entry that's already gone is ok. */
  delete(id: string): Promise<DeleteBodyWeightResult>
}
