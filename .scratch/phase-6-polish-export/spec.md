# Spec: Phase 6 — Polish and data export

Status: ready-for-agent

## Problem Statement

Every v1 feature works, but the app still shows its seams on the phone. Loading and empty states differ from screen to screen. Some are a bare "Loading…" line, and the main app shows a flash of plain text while the session is checked. A few buttons and filter chips are smaller than a comfortable thumb target. Sign-out sits at the bottom of the Splits tab, where nobody would look for it. There is also no way to get data out. Years of training history live in a single hosted Supabase project, and the owner can't keep a copy, check what is stored, or take it to the planned SwiftUI app if something goes wrong.

## Solution

- **Account screen**: a small button in the Today header opens an Account screen with the signed-in email, **Export my data**, and **Sign out**. Sign-out moves off the Splits tab.
- **JSON export**: Export my data fetches every row the user owns and builds one versioned JSON document. The rows mirror the database tables, with the same snake_case column names, so the file follows the same contract a Swift client will use. On an iPhone over HTTPS the share sheet opens with the file (Save to Files, AirDrop, Mail). Elsewhere the file downloads as `gym-tracker-export-YYYY-MM-DD.json`.
- **Polish pass**: one shared loading state and one shared empty-state style used on every screen. Every interactive element gets at least a 44 pt touch target. Every text input is at least 16 px so iOS Safari never zooms. Remaining iPhone rough edges get fixed, each checked by hand on the phone.

The schema doesn't change.

## User Stories

### Account screen
1. As a lifter, I want an Account button in the Today header, so that account actions are one tap away from the screen I open first.
2. As a lifter, I want the Account screen to show which email I'm signed in with, so that I know whose data I'm looking at.
3. As a lifter, I want Sign out on the Account screen, so that it's where I'd expect it.
4. As a lifter, I want Sign out removed from the bottom of the Splits tab, so that the planner only shows planning.
5. As a lifter, I want sign-out errors (no connection) shown on the Account screen with the same messages as today, so that a failed sign-out isn't silent.
6. As a lifter, I want a Back control on the Account screen, so that I return to Today exactly as I left it.
7. As a lifter with a workout in progress, I want opening the Account screen to leave the workout and its timer untouched, so that checking my account never costs me a workout.

### Export
8. As a lifter, I want an "Export my data" button, so that I can keep my own copy of everything I've logged.
9. As a lifter, I want the export to include my custom exercises, archived ones included, so that history on deleted exercises still makes sense.
10. As a lifter, I want the export to include the id and name of every built-in exercise my data refers to, so that the file is readable without the built-in library.
11. As a lifter, I want built-in exercises I never used left out, so that the file stays small.
12. As a lifter, I want my splits, split days and split-day exercises with their targets in the export, so that my plans are backed up too.
13. As a lifter, I want every workout in the export, including notes, timer totals, timer phase and an in-progress workout, so that nothing is lost.
14. As a lifter, I want every set with weight, reps, RPE, warm-up flag and completion time, so that PRs and progress could be recomputed from the file alone.
15. As a lifter, I want my body weights in the export, so that my body-weight trend is backed up.
16. As a lifter, I want my profile row in the export, so that the file covers every table I own.
17. As a lifter, I want the export to never include another user's data, so that sharing my file never leaks anyone else's.
18. As a lifter, I want the file to carry a format name, a version number and the export time in UTC, so that a future importer knows what it's reading.
19. As a lifter, I want rows that mirror the database tables with the same column names, so that a Swift app or a script can read them without a mapping layer.
20. As a lifter, I want all weights in pounds exactly as stored, so that the export matches the app (no units field, no conversion).
21. As a lifter, I want timestamps as ISO 8601 UTC strings and dates as `YYYY-MM-DD`, so that the file is unambiguous across time zones.
22. As a lifter, I want rows in a stable order (by creation or position, then id), so that two exports of the same data are identical apart from the export time.
23. As a lifter, I want row counts per table at the top of the file, so that I can check at a glance that everything came through.
24. As a lifter, I want the file named `gym-tracker-export-YYYY-MM-DD.json` with my local date, so that several exports sort by date in Files.
25. As a lifter on my iPhone, I want the share sheet to open with the file, so that I can save it to Files or AirDrop it to my Mac.
26. As a lifter on a laptop browser or over plain http on home Wi-Fi, I want the file to download instead, so that export works where the share sheet isn't available.
27. As a lifter, I want the button to show "Exporting…" and be disabled while it runs, so that I don't start two exports.
28. As a lifter, I want a clear error with a Retry when the export can't fetch my data, so that a bad connection never produces a partial file.
29. As a lifter, I want the export to fail as a whole if any table fails to load, so that I never save a backup that is silently missing rows.
30. As a lifter, I want cancelling the share sheet to count as "not exported", with no error, so that changing my mind is harmless.
31. As a lifter, I want the JSON indented, so that I can read it in a text editor.
32. As a lifter, I want exercise image URLs kept as URLs (no image files in the export), so that the file stays a small text file.

### Loading states
33. As a lifter, I want one consistent loading indicator on every screen that fetches data, so that the app feels like one product.
34. As a lifter, I want the app's start-up session check to show the same loading indicator on the dark background, so that launching from the home screen doesn't flash plain text.
35. As a lifter, I want a loading indicator to appear only after a short delay (about 300 ms), so that fast loads don't flicker.
36. As a lifter, I want the loading indicator to say what is loading (for example "Loading workouts"), so that screen readers and slow connections stay clear.
37. As a lifter, I want every failed load to use the existing "Couldn't load … / Retry" pattern, so that errors look the same everywhere.

### Empty states
38. As a new lifter, I want every list with no data to show one shared empty-state style with a short next step, so that I always know what to do next.
39. As a new lifter on Today with no splits, I want a button that takes me to Splits, so that the empty state leads somewhere.
40. As a new lifter on History, I want the empty state to say that finished workouts appear here, so that an empty tab doesn't look broken.
41. As a lifter, I want empty search results in the exercise library to name what I searched for and offer to clear filters, so that I can recover in one tap.
42. As a lifter, I want empty states on the PR list, progress chart and body-weight chart to match the shared style, so that new exercises look intentional rather than broken.

### Mobile UX
43. As a lifter with sweaty hands, I want every button, chip and row I can tap to be at least 44 × 44 pt, so that I hit what I aim for.
44. As a lifter, I want every text and number input to be at least 16 px, so that iOS Safari never zooms the page when I tap a field.
45. As a lifter, I want no double-tap zoom or long-press text selection on buttons and set rows, so that fast logging taps don't select text or zoom.
46. As a lifter, I want pressed buttons to show visible feedback (active state), so that I know a tap registered at the gym.
47. As a lifter, I want the iOS keyboard to never cover the field I'm typing in on the logger, body weight and split editor screens, so that I can see what I type.
48. As a lifter, I want numbers in weights, reps, timers and dates to use tabular figures everywhere, so that columns don't jitter as values change.
49. As a lifter, I want long exercise and split names to truncate or wrap cleanly on a narrow iPhone, so that layouts never overflow sideways.
50. As a lifter, I want no screen to scroll sideways at 375 pt width, so that the app fits the smallest iPhone I'd use.
51. As a lifter, I want the tab bar and headers to respect the notch and home indicator in standalone mode, so that nothing hides under system UI (keep today's behaviour and fix any screen that breaks it).
52. As a lifter, I want logging a set to still take one or two taps after the polish pass, so that the #1 requirement is never traded for looks.
53. As a lifter, I want destructive actions (discard workout, delete workout, delete split, delete set, delete body weight) to keep their in-app confirmation with no browser dialogs, so that confirmations look native and never block the app.

## Implementation Decisions

### Export document (domain)
- New pure domain module that builds the export document: `buildUserDataExport(rows, exportedAt) → UserDataExport`. It takes plain row arrays per table plus the full exercise list as fetched, and returns the document. It has no clock and no I/O. The caller passes `exportedAt` as an ISO UTC string.
- It keeps every custom exercise the user owns, archived ones included. From built-ins it keeps only `{ id, name }` for those referenced by a split-day exercise or a workout exercise, in a separate list.
- It sorts each table deterministically: by position within the parent where a position exists, otherwise by created/started/measured time, with id as the final tie-break. `exercises`, `splits` and `referenced_built_in_exercises` have no time column, so they're sorted by name, then id.
- It computes `counts` per table from the rows it outputs.
- Export row types are plain types whose keys match database column names (snake_case). This is a deliberate exception to the camelCase domain types: the file is a contract that mirrors the schema, and it maps directly to Swift `Codable` structs with snake_case keys.
- Document shape:

  ```ts
  type UserDataExport = {
    format: 'gym-tracker-export'
    version: 1
    exported_at: string            // ISO 8601 UTC
    user: { id: string; email: string }
    counts: Record<TableName, number>
    referenced_built_in_exercises: { id: string; name: string }[]
    tables: {
      profiles: ProfileRow[]
      exercises: ExerciseRow[]          // custom only, archived included
      splits: SplitRow[]
      split_days: SplitDayRow[]
      split_day_exercises: SplitDayExerciseRow[]
      workouts: WorkoutRow[]            // includes an in-progress workout
      workout_exercises: WorkoutExerciseRow[]
      sets: SetRow[]
      body_weights: BodyWeightRow[]
    }
  }
  ```
  Each row type carries every column of its table as stored. `numeric` columns become JSON numbers, `timestamptz` ISO strings, `date` `YYYY-MM-DD` strings, and nullable columns `null`.
- A second small domain function `exportFileName(localDate)` returns `gym-tracker-export-YYYY-MM-DD.json`. The UI passes the device's local calendar date.
- Both are exported from the domain's single entry point.

### Export fetch (data)
- New `ExportRepository` in the data layer with one method, `fetchAll(): Promise<ExportRowsResult>`. It returns either `{ ok: true, rows }` or `{ ok: false, error: 'network' | 'unknown' }`.
- It selects all columns from each user-owned table and lets RLS limit them to the user. It also reads the exercises visible to the user (built-ins plus their own customs, archived included) so the domain can pick referenced built-ins.
- It pages through results so no table is truncated by the API's default row limit.
- If any query fails, the whole call fails; it never returns partial rows.
- It is created in the data layer's public surface next to the other repositories. The UI never calls Supabase directly.
- No new migration, RPC or storage access.

### Delivering the file (UI)
- The Account screen runs the export: fetch, then build with the current UTC time, then `JSON.stringify` with 2-space indentation, wrapped in a `File`/`Blob` of type `application/json`.
- If `navigator.canShare?.({ files: [file] })` is true, it calls `navigator.share({ files: [file] })`. An `AbortError` (user cancelled) is treated as a quiet no-op. Otherwise it falls back to an object-URL `<a download>` click and revokes the URL afterwards. Plain-http phone testing has no Web Share, so the fallback path is expected there (see memory note on insecure context).
- States: idle → exporting (button disabled, "Exporting…") → idle, or error (message + Retry). Nothing is cached between exports.

### Account screen
- Opened from a small button in the Today header. It is a sub-screen inside the Today tab, using the same pattern other tabs use for detail screens, so Today keeps its state and the in-progress workout keeps running.
- Contents: signed-in email, Export my data, Sign out (existing sign-out logic and messages, moved out of the Splits tab).
- The Splits tab no longer renders sign-out. The auth/session props currently threaded into Splits move to Today/Account.

### Shared UI primitives
- A shared loading component (spinner plus "Loading {what}" label, `role="status"`, shown after a ~300 ms delay) replaces every ad-hoc "Loading…" paragraph, including the app-level session check.
- A shared empty-state component (short message plus an optional single action button) replaces the ad-hoc empty paragraphs. Existing copy is kept unless a story above asks for a change.
- `LoadError` stays as the single failed-load pattern.

### Mobile polish rules (applied across `src/ui`)
- Minimum 44 pt touch target on every interactive element. Known under-size today: the muscle and equipment filter chips, the PR badge button, set rows, and the sign-out button.
- All inputs at least 16 px font size.
- `touch-action: manipulation` on interactive elements app-wide. `select-none` and no touch callout on tappable rows and buttons (inputs excluded).
- Visible `active:` feedback on buttons.
- Tabular numerals on every number display.
- No horizontal overflow at 375 pt; long names truncate or wrap.
- Any focused input that the keyboard covers gets scrolled into view.
- No browser `alert`/`confirm`/`prompt` anywhere.

### Architecture
- Domain stays pure (no React, no Supabase, no clock). The UI holds no export logic beyond file delivery. The data layer holds no shaping beyond row fetching.

## Testing Decisions

- A good test checks external behaviour only: given input rows, what document comes out. Tests don't depend on internal helpers or on how the sort is implemented.
- **Tested:** the domain export builder and file-name function, with Vitest, following the existing domain test style. Prior art: `prList.test.ts`, `bodyWeightSeries.test.ts`, `progress.test.ts`, and the shared fixtures under the domain `testing` folder. Cases:
  - Metadata: `format`, `version`, `exported_at` passed through.
  - Custom exercises included, archived ones included.
  - Built-ins reduced to `{ id, name }` and only those referenced by split-day exercises or workout exercises, each listed once.
  - An unused built-in left out.
  - Deterministic order: positions within parents, then time, then id tie-break. The same input in shuffled order gives an identical document.
  - `counts` matches the output arrays.
  - An in-progress workout (null `ended_at`) is kept.
  - Nullable fields stay `null` and weights pass through unchanged in lb.
  - Empty account: every table is an empty array and every count is 0.
  - `exportFileName` formats the date.
- **Not unit-tested:** `ExportRepository` (same as the other Supabase repositories). It is checked by hand: export on the owner's account, confirm the counts match the app, and confirm a second test user's export contains none of the owner's rows.
- **Not unit-tested:** UI polish, Account screen and file delivery (no component-test dependencies, per owner). They are checked by hand on the iPhone in standalone mode and in desktop Safari/Chrome. Checks: share sheet on HTTPS where available, download fallback, cancel, offline error and Retry, loading and empty states on a fresh account, 375 pt width, no input zoom, and one-or-two-tap set logging.
- Verification per CLAUDE.md: `tsc --noEmit` and `vitest run`.

## Out of Scope

- Importing or restoring from an export file.
- CSV or other export formats; exporting a single workout or exercise.
- Including image files or built-in exercise details beyond id and name.
- Scheduled or automatic backups, or emailing the export.
- Account management beyond sign-out (password change, account deletion, profile editing).
- Offline sync, a persistent offline queue, or any new features beyond polish.
- Component-test tooling (Testing Library etc.).
- Schema changes, new RPCs, and deployment (phase 7).

## Further Notes

- Carry-forward from phase 5: chart tap-to-select hasn't been checked on a real iPhone yet. Include it in this phase's phone pass and fix it if it misbehaves.
- The export `version` starts at 1. Any later change that renames or removes a field bumps it. Adding a field doesn't need a bump.
- Web Share with files needs a secure context, so on home Wi-Fi over plain http only the download fallback is testable. The share path is fully testable once deployed over HTTPS in phase 7. Desktop Safari on `localhost` counts as secure and can exercise it earlier.
