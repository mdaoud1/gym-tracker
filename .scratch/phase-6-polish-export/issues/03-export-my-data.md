# 03: Export my data

**What to build:** An "Export my data" button on the Account screen. It fetches every row the user owns and builds one versioned JSON document whose rows mirror the database tables with the same column names. On iPhone over HTTPS the share sheet opens with the file. Elsewhere it downloads as `gym-tracker-export-YYYY-MM-DD.json`. See spec stories 8–32 and the Implementation Decisions for the document shape.

**Blocked by:** 02 (Account screen)

**Status:** ready-for-agent

Domain (pure, tested):
- [x] `buildUserDataExport(rows, exportedAt)` returns `{ format: 'gym-tracker-export', version: 1, exported_at, user, counts, referenced_built_in_exercises, tables }`. The tables are profiles, exercises, splits, split_days, split_day_exercises, workouts, workout_exercises, sets and body_weights, with snake_case keys matching the columns.
- [x] Custom exercises are kept in full, archived ones included. Built-ins are reduced to `{ id, name }`: only those referenced by a split-day exercise or workout exercise, each listed once.
- [x] Deterministic order: position within the parent where one exists, otherwise created/started/measured time, then id. Shuffled input gives an identical document.
- [x] `counts` matches the output arrays. An in-progress workout is kept. Nulls stay null. Weights pass through unchanged in lb.
- [x] `exportFileName(localDate)` returns `gym-tracker-export-YYYY-MM-DD.json`.
- [x] Both are exported from the domain entry point, and Vitest covers the cases listed in the spec's Testing Decisions (including an empty account).

Data:
- [x] `ExportRepository.fetchAll()` returns `{ ok: true, rows }` or `{ ok: false, error: 'network' | 'unknown' }`. It selects all columns of every user-owned table (RLS limits them to the user) plus the visible exercises.
- [x] It pages past the API's default row limit, so no table is truncated.
- [x] Any failed query fails the whole call; it never returns partial rows.
- [x] It's exposed from the data layer's public surface. No migration, RPC or storage change.

UI:
- [x] The button shows "Exporting…" and is disabled while running. On failure it shows an error with Retry.
- [x] The document is built with the current UTC time and pretty-printed with 2-space indentation as an `application/json` file. The file name uses the device's local date.
- [x] Web Share with files when `navigator.canShare({ files })` is true. Cancelling the share sheet (AbortError) is a quiet no-op. Otherwise it falls back to an object-URL download and revokes the URL afterwards.
- [x] `tsc --noEmit` and `vitest run` pass.
- [ ] Checked by hand:
  - The owner's export counts match the app.
  - A second test user's export contains none of the owner's rows.
  - The download fallback works on the phone over plain http.
  - The share path works in desktop Safari on localhost.
