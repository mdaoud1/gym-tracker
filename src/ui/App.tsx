import { useEffect, useState } from 'react'
import { authRepository, type AuthSession } from '../data/index.ts'
import { HomeScreen } from './HomeScreen.tsx'
import { SignInScreen } from './SignInScreen.tsx'

type SessionState = { status: 'loading' } | { status: 'ready'; session: AuthSession | null }

export function App() {
  const [state, setState] = useState<SessionState>({ status: 'loading' })

  useEffect(() => {
    let active = true
    authRepository.getSession().then((session) => {
      if (active) setState({ status: 'ready', session })
    })
    const unsubscribe = authRepository.onSessionChange((session) => {
      setState({ status: 'ready', session })
    })
    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  if (state.status === 'loading') {
    return <main className="flex flex-1 items-center justify-center bg-zinc-950 text-zinc-400">Loading…</main>
  }
  if (!state.session) return <SignInScreen auth={authRepository} />
  return <HomeScreen session={state.session} auth={authRepository} />
}
