import { useCallback, useEffect, useRef, useState } from 'react'
import type { AuthRepository, VerifyEmailLinkResult } from '../data/index.ts'
import type { AuthLink } from '../domain/index.ts'
import { Loading } from './Loading.tsx'
import { SetPasswordScreen } from './SetPasswordScreen.tsx'
import { isStandalone } from './standalone.ts'

type Phase = 'verifying' | 'form' | 'expired-or-used' | 'network' | 'unknown' | 'done'

const expiredMessages: Record<AuthLink['kind'], string> = {
  invite: 'This invite link has expired or was already used. Ask the person who invited you to send a new invite.',
  recovery: 'This reset link has expired or was already used. Ask for a new reset email.',
}

const doneHints: Record<AuthLink['kind'], string> = {
  invite:
    "You're signed in here in Safari. To use Gym Tracker like an app, tap Share, then Add to Home Screen. Open it from your home screen and sign in with your new password.",
  recovery:
    'If you use Gym Tracker from your home screen, open it there and sign in with your new password.',
}

const buttonClass = 'min-h-11 rounded-lg px-6 font-semibold'

/**
 * An invite or reset link opened the app: checks the link, then asks for a password.
 * `onFinished` leaves the link flow; the app then reads whichever session is stored.
 * `onForgotPassword` leaves it too, but lands on Forgot password when signed out (expired reset link).
 */
export function EmailLinkScreen({
  link,
  auth,
  onFinished,
  onForgotPassword,
}: {
  link: AuthLink
  auth: AuthRepository
  onFinished: () => void
  onForgotPassword: () => void
}) {
  const [phase, setPhase] = useState<Phase>('verifying')
  // The token is one-time: verify it once per attempt, even when React runs the effect twice.
  const attempt = useRef<Promise<VerifyEmailLinkResult> | null>(null)

  const verify = useCallback(() => {
    setPhase('verifying')
    attempt.current ??= auth.verifyEmailLink(link.kind, link.tokenHash).catch(
      (): VerifyEmailLinkResult => ({ ok: false, error: 'unknown' }),
    )
    const current = attempt.current
    void current.then((result) => {
      if (attempt.current !== current) return
      setPhase(result.ok ? 'form' : result.error)
    })
  }, [auth, link])

  useEffect(verify, [verify])

  function retry() {
    attempt.current = null
    verify()
  }

  if (phase === 'form') {
    return (
      <main className="flex flex-1 flex-col bg-zinc-950 pt-6 text-zinc-100">
        <div className="mx-auto w-full max-w-sm">
          <SetPasswordScreen
            mode={link.kind}
            auth={auth}
            onDone={() => (isStandalone() ? onFinished() : setPhase('done'))}
          />
        </div>
      </main>
    )
  }

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 bg-zinc-950 p-6 text-center text-zinc-100">
      <h1 className="text-3xl font-bold text-emerald-400">Gym Tracker</h1>
      {phase === 'verifying' && <Loading what="your link" />}
      {phase === 'expired-or-used' && (
        <>
          <p role="alert" className="max-w-sm text-sm text-zinc-400">
            {expiredMessages[link.kind]}
          </p>
          {link.kind === 'recovery' ? (
            <button type="button" onClick={onForgotPassword} className={`${buttonClass} bg-emerald-500 text-zinc-950`}>
              Send a new reset email
            </button>
          ) : (
            <button type="button" onClick={onFinished} className={`${buttonClass} bg-zinc-800`}>
              Go to sign in
            </button>
          )}
        </>
      )}
      {phase === 'network' && (
        <>
          <p role="alert" className="max-w-sm text-sm text-zinc-400">
            Couldn't reach the server to check your link. Check your connection and try again.
          </p>
          <button type="button" onClick={retry} className={`${buttonClass} bg-zinc-800`}>
            Retry
          </button>
        </>
      )}
      {phase === 'unknown' && (
        <>
          <p role="alert" className="max-w-sm text-sm text-zinc-400">
            Couldn't check your link. Tap it in the email again, or go to sign in.
          </p>
          <button type="button" onClick={onFinished} className={`${buttonClass} bg-zinc-800`}>
            Go to sign in
          </button>
        </>
      )}
      {phase === 'done' && (
        <>
          <p className="text-lg font-semibold">Password saved.</p>
          <p className="max-w-sm text-sm text-zinc-400">{doneHints[link.kind]}</p>
          <button type="button" onClick={onFinished} className={`${buttonClass} bg-emerald-500 text-zinc-950`}>
            Continue
          </button>
        </>
      )}
    </main>
  )
}
