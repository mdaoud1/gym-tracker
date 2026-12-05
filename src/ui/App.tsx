import { useCallback, useEffect, useRef, useState } from 'react'
import { authRepository, type AuthSession } from '../data/index.ts'
import { AppShell } from './AppShell.tsx'
import { Loading } from './Loading.tsx'
import { OfflineScreen } from './OfflineScreen.tsx'
import { SignInScreen } from './SignInScreen.tsx'

type SessionState =
  | { status: 'loading' }
  // The session can't be known yet (offline with an expired session). Not signed out.
  | { status: 'offline' }
  | { status: 'ready'; session: AuthSession | null }

export function App() {
  const [state, setState] = useState<SessionState>({ status: 'loading' })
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
    loadSession()
    // Also fires when an expired session is refreshed once back online, which ends the offline state.
    const unsubscribe = authRepository.onSessionChange((session) => {
      setState({ status: 'ready', session })
    })
    return () => {
      mounted.current = false
      unsubscribe()
    }
  }, [loadSession])

  if (state.status === 'loading') {
    return (
      <main className="flex flex-1 items-center justify-center bg-zinc-950">
        <Loading what="your account" />
      </main>
    )
  }
  if (state.status === 'offline') return <OfflineScreen onRetry={loadSession} />
  if (!state.session) return <SignInScreen auth={authRepository} />
  // Keyed by user so a different sign-in starts with fresh tabs and reloads the library.
  return <AppShell key={state.session.userId} session={state.session} auth={authRepository} />
}
