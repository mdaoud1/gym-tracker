# Spec: Import old workouts (post-v1)

Status: done (merged PR #1, 2026-12-15)

Brief: see `brief.md` in this folder (owner decisions 2026-12-13). The owner's own sheet, converted by script, is in `sample/` (git-excluded, personal data): use it only as a reference for real-world quirks, never as a committed fixture.

## Problem Statement

People who come to the app usually already have months of history somewhere else: an Excel or Google Sheets file, the iPhone Notes app, a notebook. Without that history the app starts empty: Last time, Heaviest ever, PRs and progress charts all treat the first logged workout as the start of their training, and a PR badge appears on sets that aren't records at all. Every old log is laid out differently (the owner's own sheet is a mesocycle grid with no dates, several sets in one cell, numbers merged together and free-text notes), so the app can't read them directly.

## Solution

An **Import workouts** screen on Account. The app accepts exactly one simple CSV format: one row per set (`date,exercise,weight,reps,rpe,warmup,notes`). To get there from any old log, the screen gives the user a ready-made **AI prompt** to copy. They paste it into ChatGPT, Claude or Gemini with their old sheet attached, or their notes pasted in, and the AI returns the CSV, asking for dates when the log has none. The app itself never calls an AI.

The user then brings the CSV into the app by choosing the file or pasting the text. The app checks every row and says whether the file is in kg. The user resolves each distinct exercise name once against the library and sees a preview. Then they import. Imported workouts become normal finished workouts, so History, Last time, Heaviest ever, PRs and progress all include them. A whole import can be undone in one step.

## User Stories

### Getting the CSV
1. As a user with an old spreadsheet, I want a prompt I can copy with one tap, so that I can ask my own AI to convert my log without writing instructions myself.
2. As a user, I want the prompt to work for spreadsheets, pasted iPhone notes, PDFs and photos of a notebook, so that it doesn't matter where my history lives.
3. As a user whose log has no real dates, I want the AI to ask me for the start date instead of inventing dates, so that my history lands on the right days.
4. As a user, I want the AI to list every value it was unsure about or left out, so that I can check those before importing.
5. As a user, I want to download a small example CSV, so that I (or my AI) can see exactly what a valid file looks like.
6. As a user who logged in Notes on my iPhone, I want instructions for copying a note into the AI, so that I know Notes needs no export.
7. As a user on a phone without a secure connection (testing over http), I want to still see and select the prompt text when copying isn't available, so that I'm never stuck.

### Bringing the CSV in
8. As an iPhone user, I want to paste the CSV text into a box, so that I can copy it straight from the AI chat without saving a file.
9. As a user, I want to choose a .csv file from Files, so that I can import a file the AI gave me as a download.
10. As a user pasting from a chat, I want stray code-fence lines (```` ``` ````, ```` ```csv ````) ignored, so that copying the whole code block still works.
11. As a user with a file from Excel, I want a byte-order mark, Windows line endings and a trailing blank line to be accepted, so that ordinary exports don't fail.
12. As a user, I want quoted fields with commas, quotes or line breaks inside to be read correctly, so that notes like "too light, first time" survive.
13. As a user, I want the columns to be found by their header names in any order, with rpe, warmup and notes optional, so that a slightly different column order from the AI isn't an error.
14. As a user, I want a clear message when the header is missing a required column (date, exercise, weight, reps), so that I know to ask the AI to fix it.
15. As a user, I want unknown extra columns ignored, with a note saying so, so that an extra column doesn't block the import.

### Checking rows
16. As a user, I want every bad row listed with its line number and the reason (unreadable date, future date, missing exercise, weight not a number, negative weight, weight too heavy, reps not a whole number ≥ 1, RPE not 1–10 in steps of 0.5, warmup not "yes" or empty), so that I can fix it or accept losing it.
17. As a user, I want bad rows skipped rather than failing the whole file, with the count shown, so that one typo doesn't cost me the rest.
18. As a user, I want to be told when no valid rows remain, so that I don't import an empty history.
19. As a user, I want a file over the size limit (5,000 sets) refused with a message suggesting splitting it, so that a huge import can't time out halfway.

### Units
20. As a user who logged in kg, I want a "this file is in kg" switch, so that my weights are converted to pounds once on import.
21. As a user, I want kg weights converted to lb and rounded to 0.01, so that they are stored the same way as everything else.
22. As a user, I want the preview to show weights after conversion, so that I can see the switch did what I expected.
23. As a user, I want a converted weight that exceeds the app's maximum to be reported as a bad row, so that a misplaced decimal point doesn't create an absurd PR.

### Matching exercises
24. As a user, I want each distinct exercise name in my file listed once, with how many sets use it, so that I resolve "Leg Press" once, not 40 times.
25. As a user, I want names that match a library exercise exactly (ignoring case, spacing and punctuation) matched automatically, so that I only review the uncertain ones.
26. As a user, I want the closest library exercise suggested for every other name, understanding common shorthand (DB = dumbbell, BB = barbell, plurals), so that most names need one tap to confirm.
27. As a user, I want to pick a different exercise by searching the library, so that a wrong suggestion is easy to fix.
28. As a user, I want to create a custom exercise from a name (prefilled, with the usual muscle/equipment/compound fields), so that exercises the library lacks still import.
29. As a user, I want to map two different spellings to the same exercise, so that "Triceps Pushdowns" and "Triceps Push downs" become one history.
30. As a user, I want my own custom exercises offered as matches, not just built-ins, so that history joins exercises I already created.
31. As a user, I want archived exercises not offered, so that the import doesn't revive things I deleted.
32. As a user, I want to skip a name entirely (leave its sets out), so that I can drop an exercise I don't care about.
33. As a user, I want the Import button disabled until every name is matched, created or skipped, so that nothing is imported half-resolved.

### Preview and import
34. As a user, I want a preview with the number of workouts, sets and exercises, and the date range, so that I can sanity-check before saving.
35. As a user, I want a warning listing dates that already have a workout in the app, so that I notice if I'm importing something twice or overlapping my real logs.
36. As a user, I want to import anyway after that warning, so that a genuine second workout on a day isn't blocked.
37. As a user, I want the import saved all at once or not at all, so that a dropped connection never leaves half my history.
38. As a user, I want a clear error and my choices kept when saving fails, so that I can retry without matching everything again.
39. As a user, I want to land on a success message with counts and a link to History, so that I can see the result straight away.

### After import
40. As a user, I want each date in the file to become one finished workout, so that History reads like my real training.
41. As a user, I want sets within a workout kept in file order, and exercises ordered by their first appearance, so that the workout looks the way I did it.
42. As a user, I want imported workouts to count for Last time, Heaviest ever, PRs and progress charts, so that my metrics reflect my real history.
43. As a user, I want warm-up rows (warmup = yes) treated as warm-up sets, so that they're greyed and ignored by metrics as usual.
44. As a user, I want set notes from my file kept on the workout's notes, so that comments like "pr" or "machine" aren't lost.
45. As a user, I want imported workouts to be editable like any finished workout, so that I can fix a mistake the AI made.
46. As a user, I want importing never to change which split day Today suggests, so that old history doesn't disturb my current rotation.
47. As a user with a workout in progress, I want the import to leave it alone, so that I can import between sets.
48. As a user, I want imported workouts to show no timer totals rather than made-up ones, so that the timer stats stay honest.

### Undo and import history
49. As a user, I want a list of my past imports (file name or "Pasted", when, workouts and sets), so that I know what came from where.
50. As a user, I want to undo an import, which deletes every workout it created after a confirmation, so that a wrong or duplicate import is fully reversible.
51. As a user, I want the confirmation to say that edits made to those workouts since will be lost too, so that the undo holds no surprises.
52. As a user, I want custom exercises created during an import kept after undo, so that I don't lose exercises I may have used since.
53. As a user, I want my JSON export to include my imports and which workouts came from them, so that the export stays a complete copy of my data.

### Privacy
54. As a user, I want my imports visible only to me, so that friends on the same app never see my history.
55. As a user, I want an import to refuse exercises I can't see (another user's custom exercise), so that a tampered request can't attach data to someone else.

## Implementation Decisions

### Format contract
- UTF-8 CSV, comma-separated, RFC 4180 quoting. Header row required; columns matched by name (case-insensitive, trimmed) in any order. Required: `date`, `exercise`, `weight`, `reps`. Optional: `rpe`, `warmup`, `notes`. Unknown columns are ignored with a warning.
- `date` is `YYYY-MM-DD`, a real calendar date, not after today (the caller passes today's local date; the domain has no clock). `weight` is a number ≥ 0 and ≤ the existing lifted-weight maximum after conversion. `reps` is a whole number ≥ 1. `rpe` is empty or 1–10 in steps of 0.5 (same rule as the logger). `warmup` is empty or `yes` (case-insensitive). `notes` is free text.
- Lines that are only a Markdown code fence are dropped before parsing. A leading BOM, CRLF line endings and blank lines are accepted.
- Limit: 5,000 valid sets per import.

### Domain module (Swift-portable, plain types)
A new workout-import module in the domain layer, exported through the domain's single entry point. It is the deep module of this feature. Its public surface:
- **Read**: CSV text + `{ unit: 'lb' | 'kg', today }` → either a file-level failure (no header, missing required column, empty, over the limit) or a checked import: the valid rows (weights already in lb), the bad rows (line number + reason code), warnings (ignored columns), and the distinct exercise names with their set counts in first-appearance order.
- **Suggest matches**: distinct names + the user's searchable exercises (built-in and custom, archived excluded) → for each name, either an automatic exact match or a ranked suggestion (possibly none). Names are normalised by lowercasing and stripping punctuation and extra spaces, singularising, and expanding a small abbreviation table (DB → dumbbell, BB → barbell, EZ → ez bar, OHP → overhead press, and so on). Ranking is word overlap, ties broken by name, so input order never matters. It reuses the existing searchable-exercise type.
- **Plan**: checked import + a resolution per name (`exercise id` or `skip`) + existing workout local dates → the import plan: one workout per date, in date order. Each workout has its exercises in first-appearance order. Each exercise has its sets in file order with set numbers 1..n, weight in lb, reps, RPE and the warm-up flag. Set notes are combined into the workout's notes, one line per exercise, de-duplicated. The plan also carries the summary (workouts, sets, exercises, date range) and the list of dates that clash with existing workouts.
- kg → lb uses 2.20462262 and rounds to 0.01, applied while reading, so validation sees pounds.

### Schema (additive migration)
- New table `imports`: `id uuid`, `user_id` (default the caller), `source_name text` (file name, or null when pasted), `workout_count int`, `set_count int`, `created_at timestamptz`. RLS: owner-only select and delete; inserts only through the function below.
- `workouts.import_id uuid null` references `imports(id)` with on delete cascade. Existing cascades from workouts to workout exercises to sets do the rest, so **undo = delete the imports row**.
- New function `import_workouts(source_name, time_zone, workouts jsonb)`, run as the caller in one transaction. It inserts the imports row, then for each workout: `started_at = (date + 12:00) at time zone time_zone`, `ended_at = started_at`, timer columns set the way a finished workout's are, with phase start = `started_at` and zero active and rest seconds, `split_day_id` null, notes as planned. It then inserts the workout exercises and the sets, with `completed_at = started_at + n seconds` for the n-th set of the workout, so PR ordering follows file order and all sets fall inside the workout. It rejects any exercise id that isn't built-in or owned by the caller, and returns the import id and counts. The client sends its IANA time zone.
- The JSON export gains the `imports` table and the `import_id` column; the export's domain row types are updated to match.
- Migration push needs the owner's approval (`supabase db push --remote --yes`).

### Data layer
- New **ImportRepository** interface with a Supabase implementation, exposed like the other repositories: `importWorkouts(plan, sourceName, timeZone)`, `list()` (newest first), `undo(importId)`. The results use the same ok / failure shape as the other repositories, including network failure. The UI never calls Supabase directly.
- Existing workout dates for the clash warning come from the workout repository's finished summaries, converted to local dates by the caller.
- After a successful import or undo, the cached finished-workout list (used by Today, History and exercise history) is refreshed.

### UI
- Account screen gets an **Import workouts** row that opens the import screen. That screen has the steps: **Get your CSV** (Copy AI prompt, a "How to copy from iPhone Notes" hint, Download example CSV) → **Add CSV** (Choose file, or Paste CSV in a text box) plus the kg switch → **Check** (bad rows, warnings) → **Match exercises** (one row per name: auto-match, suggestion, search, create custom via the existing custom-exercise form prefilled with the name, or skip) → **Preview** (summary, clash warning) → **Import**. Below the steps, **Past imports**, each with Undo behind a confirmation.
- The prompt text (v2 in `brief.md`) and the synthetic example CSV ship as static assets. Copy falls back to showing selectable text when the clipboard API is unavailable (non-secure context).
- The file input accepts `.csv` and plain text. Reading is client-side only; the original file is never uploaded.

### Docs
- `docs/adr/0001-pounds-only.md` gets an amendment: kg → lb conversion is allowed only at the import boundary, once, before storage. Storage and display stay pounds-only.
- The glossary gets **Import** (one upload of a CSV that created finished workouts, undoable as a unit) and **Imported workout**.

## Testing Decisions

- Good tests check behaviour through public entry points: given this CSV / these names / these resolutions, what comes out. Nothing asserts on private helpers or intermediate structures.
- **Seam 1, the domain workout-import module** (Vitest, through the domain index). Small made-up CSV fixtures cover: header in any order, optional columns missing, an unknown column, BOM, CRLF, code fences, quoted commas, quotes and newlines, every bad-row reason, the empty file and the over-limit file, and kg conversion with rounding and the max-weight check. Matching covers exact match after normalisation, abbreviation expansion, plurals, a custom exercise ranked alongside built-ins, archived exercises excluded, and order independence. The plan covers grouping by date, first-appearance exercise order, an exercise appearing non-contiguously within a day, set numbering, skipped names dropping their sets, two names resolved to one exercise, notes combined into workout notes, warm-ups, and clash dates. Fixtures recreate the owner sheet's quirks (duplicate spellings, a body-weight note on pull-ups) without its data. Prior art: the existing domain tests (set input validation, exercise search, PR and history tests) and their shared testing helpers.
- **Seam 2, ImportRepository contract tests** against the hosted Supabase with test users A and B. They cover: an import creates the expected workouts, exercises and sets with noon-local start times and ordered `completed_at`; imported workouts appear in finished summaries and exercise history; an import with a bad exercise id saves nothing (atomicity); listing shows counts newest first; undo removes every created workout and set but keeps custom exercises; user B can't list, see or undo A's imports; and the export includes imports. Prior art: the existing workout repository and export repository contract tests and their test-client helpers.
- UI is checked by hand on the iPhone (installed app, HTTPS): paste from a ChatGPT/Claude code block, choose a file from Files, copy prompt, undo.

## Out of Scope

- Any AI call from the app, and reading .xlsx, .numbers, PDFs or images directly.
- A column-mapping step or support for other CSV layouts.
- Remembering name matches between imports.
- Importing body weight, splits or split days; timed or distance exercises; assisted (negative) weights.
- Merging an imported workout into an existing workout on the same date.
- Importing the app's own JSON export (restore).
- A per-set notes column in the schema.
- Undoing an undo.

## Further Notes

- Today's rotation already ignores workouts without a split day, so imported workouts can't change the next split day. A test pinning this is enough; no rotation change is needed.
- Undo deletes imported workouts even if they were edited after the import; the confirmation says so.
- A long history that the AI split into several parts becomes several imports. That's fine: each can be undone on its own, and the clash warning only fires for dates already in the app.
- The prompt is product copy: when real users hit a new quirk, improve the prompt rather than the parser.
