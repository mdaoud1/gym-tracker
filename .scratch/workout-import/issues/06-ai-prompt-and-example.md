# 06: Get your CSV: AI prompt and example

Spec: `../spec.md`

**What to build:** The first step of the import screen tells the user how to turn any old log into the import format. **Copy AI prompt** copies the prompt (v2 in `../brief.md`) for ChatGPT / Claude / Gemini. A short hint explains copying a note from iPhone Notes (tap and hold → Select All → Copy, paste into the AI) and getting the result back (save the file to Files, or copy the code block and use Paste). **Download example CSV** gives a small valid file.

**Blocked by:** 01

**Status:** done

- [x] The prompt text and a synthetic example CSV (a few days, a warm-up, an RPE, a quoted note with a comma, a bodyweight exercise at 0) ship as static assets; no personal data.
- [x] Copy uses the clipboard and confirms; when the clipboard API is unavailable (non-secure context, e.g. phone over http), the prompt is shown as selectable text instead.
- [x] Download works in the installed iPhone app (falls back like the JSON export does).
- [x] A Vitest test runs the example CSV through the domain Read function and expects zero bad rows, so the example can't drift from the format.
- [x] Glossary gains **Import** (one upload of a CSV that created finished workouts, undoable as a unit) and **Imported workout**.
- [x] `tsc --noEmit` and `vitest run` pass.
