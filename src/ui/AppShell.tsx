import { useState } from 'react'
import {
  exerciseRepository,
  splitRepository,
  workoutRepository,
  type AuthRepository,
  type AuthSession,
} from '../data/index.ts'
import { ExercisesTab } from './ExercisesTab.tsx'
import { SplitsScreen } from './SplitsScreen.tsx'
import { TodayScreen } from './TodayScreen.tsx'
import { useExerciseLibrary } from './useExerciseLibrary.ts'
import { useFinishedWorkouts } from './useFinishedWorkouts.ts'
import { useSplits } from './useSplits.ts'

type Tab = 'today' | 'exercises' | 'splits'

const tabs: { id: Tab; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'exercises', label: 'Exercises' },
  { id: 'splits', label: 'Splits' },
]

/** The signed-in app: one screen per tab above a bottom tab bar. */
export function AppShell({ session, auth }: { session: AuthSession; auth: AuthRepository }) {
  const [tab, setTab] = useState<Tab>('today')
  const library = useExerciseLibrary(exerciseRepository)
  const splits = useSplits(splitRepository)
  const finished = useFinishedWorkouts(workoutRepository)

  // Every tab stays mounted (hidden when inactive) with its own scroll area, so each keeps its state.
  return (
    // Pinned to the viewport so the page itself never scrolls or bounces; only each tab's section scrolls.
    // It handles the safe areas itself: the tab bar runs under the home indicator.
    <div className="fixed inset-0 flex flex-col bg-zinc-950 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] text-zinc-100">
      <main className="relative min-h-0 flex-1">
        <section hidden={tab !== 'today'} className="absolute inset-0 overflow-y-auto overscroll-contain">
          <TodayScreen
            session={session}
            auth={auth}
            splits={splits}
            finished={finished}
            library={library}
            onOpenSplits={() => setTab('splits')}
          />
        </section>
        <section hidden={tab !== 'exercises'} className="absolute inset-0 overflow-y-auto overscroll-contain">
          <ExercisesTab library={library} />
        </section>
        <section hidden={tab !== 'splits'} className="absolute inset-0 overflow-y-auto overscroll-contain">
          <SplitsScreen splits={splits} library={library} />
        </section>
      </main>
      <nav className="flex shrink-0 border-t border-zinc-800 bg-zinc-900 pb-[env(safe-area-inset-bottom)]">
        {tabs.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            aria-current={tab === id ? 'page' : undefined}
            className={`h-16 flex-1 text-sm font-semibold ${tab === id ? 'text-emerald-400' : 'text-zinc-400'}`}
          >
            {label}
          </button>
        ))}
      </nav>
    </div>
  )
}
