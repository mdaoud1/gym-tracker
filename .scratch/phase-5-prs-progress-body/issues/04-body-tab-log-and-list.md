# 04: Body tab: log and list body weight

**What to build:** A fifth bottom tab, Body (Today, History, Exercises, Splits, Body). It has a form to log body weight in lb for a date. The date defaults to the device's local today, and the weight is prefilled from the latest entry. Validation comes from a new domain `validateBodyWeightInput({ measuredOn, weightLb }, today)`: weight > 0, ≤ `MAX_WEIGHT_LB`, at most two decimals; a real `YYYY-MM-DD` date not after `today`. The result is shaped like the existing set-input validation. When the chosen date already has an entry, a note says the save will replace it. Saving uses the existing repository `save` (upsert per date) and updates the list in place. On a save error, what was typed is kept and the user can retry. Below the form, entries are listed newest first. Body weight is never used in lift metrics. See spec: Body weight.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Domain tests through the entry point: zero, negative, over max, three decimals, malformed date, impossible date (Feb 30), future date rejected; `today` accepted
- [ ] Body tab added; other tabs keep their state
- [ ] Date defaults to local today; weight prefilled from the latest entry
- [ ] Inline validation messages from the domain
- [ ] "Replaces the entry on <date>" note; logging on the same date replaces it
- [ ] Entry list newest first, updated in place after save; save error keeps input and allows retry
- [ ] `tsc --noEmit` and `vitest run` pass; owner hand-checks on iPhone
