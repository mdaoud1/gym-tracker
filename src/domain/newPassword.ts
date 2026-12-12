/** The shortest password the app accepts. The server's own minimum is lower, so this rule applies first. */
export const MIN_PASSWORD_LENGTH = 8

/** Why a new password can't be saved yet. */
export type NewPasswordFailure = 'too-short' | 'mismatch'

/** Checks a new password and its confirmation before saving. Too short is reported before a mismatch. */
export function validateNewPassword(password: string, confirm: string): NewPasswordFailure | null {
  if (password.length < MIN_PASSWORD_LENGTH) return 'too-short'
  if (password !== confirm) return 'mismatch'
  return null
}
