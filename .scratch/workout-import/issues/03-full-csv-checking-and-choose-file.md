# 03: Full CSV checking and Choose file

Spec: `../spec.md`

**What to build:** Any reasonable CSV a spreadsheet app or an AI chat produces reads correctly, and anything wrong is explained. The user can also **Choose file** (a .csv from Files) next to Paste; reading stays on the device. Copying a whole code block from a chat works, because fence lines are dropped.

**Blocked by:** 01

**Status:** done

- [x] RFC 4180 quoting: commas, doubled quotes and line breaks inside quoted fields; bad-row line numbers still point at the right line of the file.
- [x] Leading BOM, CRLF line endings and blank lines accepted; lines that are only a Markdown code fence (with or without a language) dropped.
- [x] Unknown extra columns ignored, with a warning naming them.
- [x] File-level failures with clear messages: empty input, no header, missing required column, no valid rows left, more than 5,000 valid sets (suggest splitting the file).
- [x] Every bad-row reason from the spec covered, including weight above the app's lifted-weight maximum, reps not a whole number ≥ 1, RPE not 1–10 in 0.5 steps.
- [x] The import screen shows the skipped-row count and the reasons with line numbers.
- [x] Choose file accepts `.csv` and plain text, and the file name becomes the import's source name.
- [x] Vitest fixtures for every case above, through the domain entry point.
- [x] `tsc --noEmit` and `vitest run` pass.
