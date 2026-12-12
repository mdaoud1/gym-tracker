# 01: Change password on Account

**What to build:** A signed-in user opens Account → Change password, types a new password twice and saves. They stay signed in on this device and return to Account with a short confirmation. No email is involved, so this works before SMTP exists, and friends created with "Add user" can replace the password the owner gave them. See spec stories 14–20 and the Domain, Data and UI decisions.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] Domain: `validateNewPassword(password, confirm)` returns `too-short` (under `MIN_PASSWORD_LENGTH` = 8, checked first) or `mismatch`, else null. Plain types, unit tested (too short, exactly 8, mismatch, both wrong).
- [x] `AuthRepository.setPassword(newPassword)` returns ok or `weak-password | same-password | not-signed-in | network | unknown`. Unit tests with a stubbed client cover each error mapping.
- [x] Contract tests (test account A): setting the current password returns `same-password`; set a temporary password, sign in with it, then restore the original. The restore always runs, even when the test fails.
- [x] Set your password screen with a mode (`change` used here; `invite`/`recovery` copy can be added in 02): new password + confirm, `autoComplete="new-password"`, 16 px inputs, inline validation before submit, server errors shown in plain words.
- [x] Account has a Change password row above Sign out; success returns to Account with a confirmation and the session is unchanged.
- [x] UI never calls Supabase directly.
- [x] `tsc --noEmit` and `vitest run` (unit + contract) pass.

## Comments

**2026-12-12:** Done. Unit 390 passed (33 files; new: 5 domain, 7 repository), contract 140 passed (10 files; new: 2 in `auth.contract.test.ts`). The temporary-password test restores A's original in `finally` (a `same-password` answer there means nothing changed); a second run confirmed the original still signs in.
- `SetPasswordMode` is only `'change'` for now so the copy record stays exhaustive; ticket 02 widens it to `invite | recovery | change` and adds their copy and success handling.
- Validation runs on Save (no server call if it fails) and the message clears on typing. `noValidate` on the form so the app's messages show, not Safari's.
- `not-signed-in` also covers the server's `session_not_found` code, besides the client's missing-session error.
- Change password opens inside the Account layer; `updateUser` fires a session event for the same user, so AppShell isn't remounted and Account shows "Password changed."
- Not yet hand-checked on iPhone (strong-password offer, Keychain save): that's in ticket 04's sign-off list.
