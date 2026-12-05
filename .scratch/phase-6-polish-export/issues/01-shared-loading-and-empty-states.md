# 01: Shared loading and empty states

**What to build:** Every screen that fetches data shows the same loading indicator. Every list with no data shows the same empty-state style with a short next step. That includes the app's start-up session check, which today flashes a plain "Loading…" line. Failed loads keep the existing "Couldn't load … / Retry" pattern. See spec stories 33–42.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [x] One shared loading component: spinner plus "Loading {what}" label, `role="status"`, shown only after about 300 ms so fast loads don't flicker.
- [x] It replaces every ad-hoc loading paragraph (Today, History, Exercises, exercise picker, exercise records, Splits, Body) and the app-level session check, on the dark background.
- [x] One shared empty-state component: short message plus an optional single action button. It replaces the ad-hoc empty paragraphs, keeping the existing copy unless a story asks for a change.
- [x] Today with no splits has a button that switches to the Splits tab.
- [x] Exercise library search with no results names the search text and offers a one-tap "Clear filters".
- [x] Empty states on the PR list, progress chart and body-weight chart use the shared style.
- [x] `LoadError` stays the only failed-load pattern; any screen not using it is moved to it.
- [x] No business logic added to UI; `tsc --noEmit` and `vitest run` pass.
- [ ] Checked by hand on a fresh test account: every tab shows its empty state; with throttled network every tab shows the loading indicator.
