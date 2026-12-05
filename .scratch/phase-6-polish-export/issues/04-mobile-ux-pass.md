# 04: Mobile UX pass

**What to build:** Smooth out the iPhone rough edges across every screen without slowing down logging:
- comfortable thumb targets
- no zoom when tapping a field
- no stray text selection or double-tap zoom
- visible tap feedback
- steady number columns
- nothing scrolling sideways
- the keyboard never covering the field being typed in

Also do the phase 5 carry-forward check of the chart's tap-to-select on a real iPhone. See spec stories 43–53.

**Blocked by:** 01 (Shared loading and empty states), 02 (Account screen). They touch the same screens.

**Status:** ready-for-agent

- [x] Every interactive element is at least 44 × 44 pt. Known under-size today: the muscle and equipment filter chips, the PR badge button, set rows, and the Splits sign-out button (already moved to Account).
- [x] Every text and number input has a font size of at least 16 px.
- [x] `touch-action: manipulation` on interactive elements app-wide. `select-none` and no touch callout on tappable rows and buttons; inputs excluded.
- [x] Visible `active:` feedback on buttons.
- [x] Tabular figures on every weight, reps, timer and date display.
- [x] No horizontal overflow at 375 pt. Long exercise and split names truncate or wrap.
- [x] A focused input covered by the iOS keyboard gets scrolled into view on the logger, body weight and split editor screens.
- [x] Standalone safe areas (notch, home indicator) still respected on every screen, including Account.
- [x] No browser `alert`/`confirm`/`prompt` anywhere; destructive actions keep their in-app confirmation.
- [x] Logging a set still takes one or two taps.
- [x] `tsc --noEmit` and `vitest run` pass.
- [ ] Checked by hand on the iPhone in standalone mode:
  - Every tab at 375 pt width.
  - No input zoom.
  - Chart tap-to-select on the exercise progress and body-weight charts; fixed if it misbehaves.
