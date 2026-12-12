# 01: Change password on Account

**What to build:** A signed-in user opens Account → Change password, types a new password twice and saves. They stay signed in on this device and return to Account with a short confirmation. No email is involved, so this works before SMTP exists, and friends created with "Add user" can replace the password the owner gave them. See spec stories 14–20 and the Domain, Data and UI decisions.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Domain: `validateNewPassword(password, confirm)` returns `too-short` (under `MIN_PASSWORD_LENGTH` = 8, checked first) or `mismatch`, else null. Plain types, unit tested (too short, exactly 8, mismatch, both wrong).
- [ ] `AuthRepository.setPassword(newPassword)` returns ok or `weak-password | same-password | not-signed-in | network | unknown`. Unit tests with a stubbed client cover each error mapping.
- [ ] Contract tests (test account A): setting the current password returns `same-password`; set a temporary password, sign in with it, then restore the original. The restore always runs, even when the test fails.
- [ ] Set your password screen with a mode (`change` used here; `invite`/`recovery` copy can be added in 02): new password + confirm, `autoComplete="new-password"`, 16 px inputs, inline validation before submit, server errors shown in plain words.
- [ ] Account has a Change password row above Sign out; success returns to Account with a confirmation and the session is unchanged.
- [ ] UI never calls Supabase directly.
- [ ] `tsc --noEmit` and `vitest run` (unit + contract) pass.
