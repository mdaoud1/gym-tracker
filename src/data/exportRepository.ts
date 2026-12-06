import type { ExportRows } from '../domain/index.ts'

/** Why fetching the export rows failed. `network`: the server couldn't be reached. */
export type ExportFetchError = 'network' | 'unknown'

export type ExportRowsResult = { ok: true; rows: ExportRows } | { ok: false; error: ExportFetchError }

export type ExportRepository = {
  /**
   * Every row the signed-in user owns, from every table, plus every exercise they can see
   * (built-ins and their own customs, archived included). All or nothing: if any table fails
   * to load, the whole call fails.
   */
  fetchAll(): Promise<ExportRowsResult>
}
