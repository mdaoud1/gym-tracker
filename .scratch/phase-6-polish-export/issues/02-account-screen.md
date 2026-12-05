# 02: Account screen

**What to build:** A small Account button in the Today header opens an Account screen. It shows the signed-in email and Sign out, with the same sign-out behaviour and error messages as today. Sign out is removed from the bottom of the Splits tab. Back returns to Today exactly as it was, and an in-progress workout and its timer are untouched. See spec stories 1–7.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Account button in the Today header, at least a 44 pt target, with an accessible label.
- [ ] Account is a sub-screen of the Today tab, using the same detail-screen pattern as other tabs. Today keeps its state and scroll position on Back.
- [ ] Shows the signed-in email (truncated if long).
- [ ] Sign out works as before. Offline and unknown failures show the existing messages on the Account screen.
- [ ] The Splits tab no longer shows sign-out. The session/auth props move from Splits to Today/Account.
- [ ] Opening Account during an in-progress workout leaves the workout and timer running.
- [ ] The screen has a spot ready for the Export my data button (ticket 03).
- [ ] `tsc --noEmit` and `vitest run` pass.
