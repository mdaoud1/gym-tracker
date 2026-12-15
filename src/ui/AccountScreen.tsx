import { useState } from 'react'
import type { AuthRepository, AuthSession, ExportFetchError, ExportRepository, SignOutError } from '../data/index.ts'
import { buildUserDataExport, exportFileName } from '../domain/index.ts'
import { deviceClock, localDate } from './deviceClock.ts'
import { ImportScreen, type ImportDeps } from './ImportScreen.tsx'
import { saveFile } from './saveFile.ts'
import { SetPasswordScreen } from './SetPasswordScreen.tsx'
import { NETWORK_ERROR_MESSAGE } from './authCopy.ts'

const errorMessages: Record<SignOutError, string> = {
  network: NETWORK_ERROR_MESSAGE,
  unknown: 'Sign-out failed. Please try again.',
}

const exportErrorMessages: Record<ExportFetchError, string> = {
  network: "Couldn't export your data. Check your connection and try again.",
  unknown: "Couldn't export your data. Please try again.",
}

/**
 * The Account screen, opened from the Today header: the signed-in email, Import workouts, Export my data,
 * Change password and Sign out.
 */
export function AccountScreen({
  session,
  auth,
  exports,
  importing,
  onBack,
}: {
  session: AuthSession
  auth: AuthRepository
  exports: ExportRepository
  importing: ImportDeps
  onBack: () => void
}) {
  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState<SignOutError | null>(null)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState<ExportFetchError | null>(null)
  const [changingPassword, setChangingPassword] = useState(false)
  const [passwordChanged, setPasswordChanged] = useState(false)
  const [importOpen, setImportOpen] = useState(false)

  async function handleExport() {
    setExporting(true)
    setExportError(null)
    try {
      const result = await exports.fetchAll()
      if (!result.ok) {
        setExportError(result.error)
        return
      }
      const now = deviceClock()
      const json = JSON.stringify(buildUserDataExport(result.rows, now.toISOString()), null, 2)
      await saveFile(new File([json], exportFileName(localDate(now)), { type: 'application/json' }))
    } catch {
      setExportError('unknown')
    } finally {
      setExporting(false)
    }
  }

  async function handleSignOut() {
    setSigningOut(true)
    setError(null)
    try {
      // On success the session listener swaps the app out for the sign-in screen.
      const result = await auth.signOut()
      if (!result.ok) setError(result.error)
    } catch {
      setError('unknown')
    } finally {
      setSigningOut(false)
    }
  }

  if (importOpen) return <ImportScreen deps={importing} onBack={() => setImportOpen(false)} />

  if (changingPassword) {
    return (
      <SetPasswordScreen
        mode="change"
        auth={auth}
        onBack={() => setChangingPassword(false)}
        onDone={() => {
          setChangingPassword(false)
          setPasswordChanged(true)
        }}
      />
    )
  }

  return (
    <div className="flex flex-col pb-6">
      <div className="flex items-center px-2 pt-2">
        <button type="button" onClick={onBack} className="min-h-11 px-2 font-semibold text-emerald-400">
          ‹ Today
        </button>
      </div>
      <div className="flex flex-col gap-6 px-4 pt-2">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">Account</h1>
          <p className="text-sm text-zinc-400">Signed in as</p>
          <p className="truncate font-medium">{session.email}</p>
        </div>
        <button
          type="button"
          onClick={() => setImportOpen(true)}
          className="min-h-11 rounded-lg bg-zinc-800 px-4 text-sm font-semibold text-zinc-100"
        >
          Import workouts
        </button>
        <div className="flex flex-col gap-2">
          {exportError && (
            <p role="alert" className="text-sm text-red-400">
              {exportErrorMessages[exportError]}
            </p>
          )}
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting}
            className="min-h-11 rounded-lg bg-emerald-500 px-4 text-sm font-semibold text-zinc-950 disabled:opacity-60"
          >
            {exporting ? 'Exporting…' : exportError ? 'Retry' : 'Export my data'}
          </button>
        </div>
        <div className="flex flex-col gap-2">
          {passwordChanged && (
            <p role="status" className="text-sm text-emerald-400">
              Password changed.
            </p>
          )}
          <button
            type="button"
            onClick={() => {
              setPasswordChanged(false)
              setChangingPassword(true)
            }}
            className="min-h-11 rounded-lg bg-zinc-800 px-4 text-sm font-semibold text-zinc-100"
          >
            Change password
          </button>
          {error && (
            <p role="alert" className="text-sm text-red-400">
              {errorMessages[error]}
            </p>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="min-h-11 rounded-lg bg-zinc-800 px-4 text-sm font-semibold text-zinc-100 disabled:opacity-60"
          >
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
        <p className="text-center text-xs text-zinc-500">v1.0</p>
      </div>
    </div>
  )
}
