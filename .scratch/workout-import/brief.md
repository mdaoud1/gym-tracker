# Brief: Import old workouts from a spreadsheet (post-v1)

Status: done (merged PR #1, 2026-12-15)

## Goal

A user who logged workouts in Excel / Google Sheets / Numbers can upload that history once, and it shows up as normal finished workouts: History, Last time, Heaviest ever, PRs and progress charts all include it.

## Owner decisions

1. **One fixed CSV format; the user's own AI converts to it** (2026-12-13). Old sheets are too varied to read in the app (the owner's own sheet is a mesocycle grid with no dates, comma lists in cells and free-text notes). So the app accepts exactly one format. The import screen gives the user:
   - **Copy AI prompt**: instructions (below) the user pastes into ChatGPT / Claude / Gemini together with their old sheet.
   - **Download example CSV**: a small valid file in the format, which they can also attach.
   The user uploads the CSV the AI produces. There is no column mapping step and no AI call from the app, so no new dependency or API cost.
2. **Exercise matching: a review screen** (2026-12-13). Each distinct exercise name in the file is resolved once. The app suggests the closest library match; the user confirms it, picks another exercise, or creates a custom exercise.
3. **kg files: convert on import** (2026-12-13). A one-time "this file is in kg" toggle. The AI keeps the numbers exactly as written; the app does the conversion (lb, rounded to 0.01), because an AI doing arithmetic over hundreds of rows makes mistakes. `docs/adr/0001-pounds-only.md` gets a short amendment: conversion is allowed only at the import boundary.
4. **Undo: the whole import can be undone** (2026-12-13). Imported workouts are tagged with an import id; "Undo import" deletes them all. Warn before importing dates that already have workouts.
5. **CSV only, no .xlsx** (2026-12-13). The AI outputs CSV, so the app never reads the user's original file.

## The format

UTF-8 CSV, comma-separated, header row exactly:

```
date,exercise,weight,reps,rpe,warmup,notes
```

One row per set, in the order the sets were done.

| column | required | rule |
|---|---|---|
| date | yes | `YYYY-MM-DD` |
| exercise | yes | exercise name as the user wrote it |
| weight | yes | number ≥ 0, no units. Dumbbells: per dumbbell. Bodyweight exercises: added load, 0 = bodyweight only |
| reps | yes | whole number ≥ 1 |
| rpe | no | 1–10 in steps of 0.5, or empty |
| warmup | no | `yes` or empty |
| notes | no | free text; quoted if it contains a comma |

The app validates strictly. The preview shows workouts, sets, exercises and date range, and lists each bad row with its line number and reason. Bad rows are skipped, with the count shown.

## Where old logs come from

- **Excel / Google Sheets / Numbers**: attach the file to the AI as is (xlsx, csv or numbers export).
- **iPhone Notes** (no export feature): open the note, tap and hold → Select All → Copy, then paste into the AI chat. Several notes: paste them one after another in the same message, or one per reply. Locked notes must be unlocked first.
- **Other apps or screenshots**: anything the AI can read (text, PDF, photos of a notebook).

Getting the result back on iPhone: chat apps show a CSV either as a file (tap → Share → Save to Files) or as text in a code block (Copy). So the import screen offers both **Choose file** and **Paste CSV** (a text box). Paste is the easier path on a phone.

## AI prompt (v2, refined on the owner's sheet 2026-12-13)

The owner's sheet was converted by script to test these rules (`sample/`, git-excluded, personal data). What it showed: merged numbers (`135135125`), fewer weights than reps, a body-weight column under pull-ups, and 41 exercise names with duplicate spellings.

```
Convert my workout history into a CSV file for my gym app. My old log is attached
or pasted below. It may be a spreadsheet, notes from my phone, or anything else.

Output: CSV with exactly this header line:
date,exercise,weight,reps,rpe,warmup,notes

Rules:
1. One row per set, in the order the sets were done. If one cell or line lists
   several sets ("3x10", reps "12,10,8", weights "135,135,125"), make one row per
   set. If one weight is given for all sets, repeat it on each row.
2. date: YYYY-MM-DD. If my log has no real dates (for example it's organised by
   week and day, or "Monday"), STOP and ask me for the start date and how days map
   to the calendar before converting. Never invent dates.
3. exercise: use one spelling per exercise. If I wrote the same exercise in
   different ways ("Triceps Pushdowns" / "Triceps Push downs"), pick one and use it
   everywhere. Leave notes in brackets out of the name.
4. weight: just the number, no units, exactly as I wrote it. Don't convert kg to lb.
   Dumbbells: weight of one dumbbell. Bodyweight exercises (pull-ups, dips, push-ups):
   only the extra weight added, 0 if none. If I logged my body weight next to
   them, put it in notes, not in weight.
5. reps: whole number. Round half reps down.
6. rpe: only if I recorded RPE (1-10), otherwise empty. Don't convert RIR.
7. warmup: "yes" for warm-up sets, otherwise empty.
8. notes: short comments that belong to that set ("pr", "machine", "ez bar"),
   otherwise empty. Put quotes around notes that contain a comma.
9. Leave out sets that weren't done (empty, "x", "skipped", "no time"), timed or
   distance exercises (carries, planks, cardio) and plans or targets that aren't
   logged sets.
10. Don't guess. If a number looks merged (135135125), or there are more reps than
    weights, or anything else is unclear, make your best reading AND list it below.

Give the CSV as a downloadable .csv file if you can; otherwise in one code block,
nothing else in it. If it's too long for one reply, split it into parts that each
start with the header line.

After the CSV, list every value you were unsure about or left out, saying where it
was in my log and what you did with it, so I can check.
```

## Proposed defaults (change in the spec step if wrong)

- **Grouping**: one workout per date, sets in file row order, exercises in order of first appearance.
- **Timestamps**: `started_at` = that date at 12:00 local, `ended_at` = `started_at`, timer totals 0, `split_day_id` null. Each set's `completed_at` = `started_at` + row index seconds, so PR ordering follows file order.
- **Saving**: one RPC call per import, in one transaction, so a failed import leaves nothing behind.
- **Schema (additive)**: new `imports` table (id, user_id, file_name, created_at, RLS) and a nullable `workouts.import_id` FK with on delete cascade. Undo deletes the `imports` row. JSON export includes `imports`.
- **Entry point**: Account screen, "Import workouts": Copy AI prompt, Download example, Choose file or Paste CSV → kg toggle → exercise review → preview → Import. Below that, a list of past imports, each with an Undo.
- **Layering**: CSV parsing, validation, kg conversion, name matching and grouping live in `src/domain` with tests (Swift-portable). The repository only saves the result. The prompt text and example CSV are static files.

## Open points for the spec

- Rotation: Today picks the day after the last finished workout's split day. Check that imported workouts (no split day, older dates) never change it.
- Size limit per file (e.g. 5,000 sets) to keep the RPC payload reasonable.
- Should matches be remembered for later imports ("BB Bench" → Barbell Bench Press)? Suggest no for the first version.
- Test fixtures: synthetic only. The owner's converted sheet stays out of git; its quirks (merged numbers, reps/weights mismatch, duplicate names) are recreated in small made-up fixtures.
- Several files from one history (AI split into parts): each is its own import; fine, but check the duplicate-date warning doesn't fire between parts of different dates.
