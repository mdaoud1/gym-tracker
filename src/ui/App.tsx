import { useCallback, useEffect, useRef, useState } from 'react'
import { authRepository, DEMO_EMAIL, DEMO_PASSWORD, isDemoLink, type AuthSession } from '../data/index.ts'
import { parseAuthLink, type AuthLink } from '../domain/index.ts'
import { AppShell } from './AppShell.tsx'
import { EmailLinkScreen } from './EmailLinkScreen.tsx'
import { ForgotPasswordScreen } from './ForgotPasswordScreen.tsx'
import { Loading } from './Loading.tsx'
import { OfflineScreen } from './OfflineScreen.tsx'
import { SignInScreen } from './SignInScreen.tsx'

type SessionState =
  // Opened from an invite or reset email: the link decides who is signed in, so it is handled first.
  | { status: 'link'; link: AuthLink }
  // Asking for a new reset email after an expired or used reset link. Shown whatever session Safari has
  // stored, which may be someone else's; Back then goes on to that session as usual.
  | { status: 'link-forgot-password' }
  | { status: 'loading' }
  // The session can't be known yet (offline with an expired session). Not signed out.
  | { status: 'offline' }
  | { status: 'ready'; session: AuthSession | null }

/** Which signed-out screen shows, and the email typed so far (carried between them). */
type SignedOutScreen = { screen: 'sign-in' | 'forgot-password'; email: string }

export function App() {
  // Read once at launch (pure, so safe if React calls it twice); the URL is cleaned in the effect below.
  const [state, setState] = useState<SessionState>(() => {
    const link = parseAuthLink(window.location.search)
    return link ? { status: 'link', link } : { status: 'loading' }
  })
  const [signedOut, setSignedOut] = useState<SignedOutScreen>({ screen: 'sign-in', email: '' })
  const startedWithLink = useRef(state.status === 'link')
  // Opened at /demo: sign in to the demo account once, unless this device is already signed in.
  const [demoPending, setDemoPending] = useState(() => state.status !== 'link' && isDemoLink(window.location.pathname))
  const mounted = useRef(true)

  const loadSession = useCallback(() => {
    // A sign-in/out event may land before the lookup does; it wins, so only fill in an unknown state.
    const settle = (next: SessionState) => {
      if (mounted.current) setState((current) => (current.status === 'ready' ? current : next))
    }
    setState({ status: 'loading' })
    authRepository
      .getSession()
      .then((result) => settle(result.ok ? { status: 'ready', session: result.session } : { status: 'offline' }))
      .catch(() => settle({ status: 'offline' }))
  }, [])

  useEffect(() => {
    mounted.current = true
    if (isDemoLink(window.location.pathname)) window.history.replaceState(window.history.state, '', '/')
    if (startedWithLink.current) {
      // Drop the one-time token from the address bar so a refresh never reuses it, verified or not.
      const { pathname, hash } = window.location
      window.history.replaceState(window.history.state, '', pathname + hash)
    } else {
      loadSession()
    }
    // Also fires when an expired session is refreshed once back online, which ends the offline state.
    // While a link is open its screens stay up (verifying signs in before the password is set).
    const unsubscribe = authRepository.onSessionChange((session) => {
      setState((current) =>
        current.status === 'link' || current.status === 'link-forgot-password' ? current : { status: 'ready', session },
      )
    })
    return () => {
      mounted.current = false
      unsubscribe()
    }
  }, [loadSession])

  const signedIn = state.status === 'ready' && state.session !== null
  const signedOutReady = state.status === 'ready' && state.session === null
  useEffect(() => {
    if (!demoPending || state.status === 'loading') return
    if (!signedOutReady) {
      // Already signed in (keep that session) or offline: no demo sign-in.
      setDemoPending(false)
      return
    }
    let cancelled = false
    // On success the session listener shows the app; on failure the sign-in screen shows, prefilled.
    authRepository
      .signIn(DEMO_EMAIL, DEMO_PASSWORD)
      .catch(() => undefined)
      .then((result) => {
        if (cancelled) return
        if (!result?.ok) setSignedOut({ screen: 'sign-in', email: DEMO_EMAIL })
        setDemoPending(false)
      })
    return () => {
      cancelled = true
    }
  }, [demoPending, signedOutReady, state.status])
  useEffect(() => {
    // A later sign-out starts on a blank sign-in screen, whatever was shown before signing in.
    if (signedIn) setSignedOut((current) => (current.screen === 'sign-in' && current.email === '' ? current : { screen: 'sign-in', email: '' }))
  }, [signedIn])

  if (state.status === 'link') {
    return (
      <EmailLinkScreen
        link={state.link}
        auth={authRepository}
        onFinished={loadSession}
        onForgotPassword={() => setState({ status: 'link-forgot-password' })}
      />
    )
  }
  if (state.status === 'link-forgot-password') {
    return (
      <ForgotPasswordScreen
        auth={authRepository}
        initialEmail=""
        onBack={(email) => {
          setSignedOut({ screen: 'sign-in', email })
          loadSession()
        }}
      />
    )
  }
  if (state.status === 'loading' || (demoPending && signedOutReady)) {
    return (
      <main className="flex flex-1 items-center justify-center bg-zinc-950">
        <Loading what={demoPending ? 'the demo' : 'your account'} />
      </main>
    )
  }
  if (state.status === 'offline') return <OfflineScreen onRetry={loadSession} />
  if (!state.session) {
    return signedOut.screen === 'forgot-password' ? (
      <ForgotPasswordScreen
        auth={authRepository}
        initialEmail={signedOut.email}
        onBack={(email) => setSignedOut({ screen: 'sign-in', email })}
      />
    ) : (
      <SignInScreen
        auth={authRepository}
        initialEmail={signedOut.email}
        onForgotPassword={(email) => setSignedOut({ screen: 'forgot-password', email })}
      />
    )
  }
  // Keyed by user so a different sign-in starts with fresh tabs and reloads the library.
  return <AppShell key={state.session.userId} session={state.session} auth={authRepository} />
}
