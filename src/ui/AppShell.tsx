import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import {
  bodyWeightRepository,
  exerciseRepository,
  exportRepository,
  importRepository,
  splitRepository,
  workoutRepository,
  type AuthRepository,
  type AuthSession,
} from '../data/index.ts'
import { BodyScreen } from './BodyScreen.tsx'
import { deviceClock, localDate } from './deviceClock.ts'
import { ExercisesTab } from './ExercisesTab.tsx'
import { HistoryScreen } from './HistoryScreen.tsx'
import { SplitsScreen } from './SplitsScreen.tsx'
import { isStandalone } from './standalone.ts'
import type { ExistingWorkoutDates } from './ImportScreen.tsx'
import { TodayScreen } from './TodayScreen.tsx'
import { ClipboardIcon, ClockIcon, DumbbellIcon, PlusIcon, ScaleIcon, StopwatchIcon } from './TabIcons.tsx'
import { useBodyWeights } from './useBodyWeights.ts'
import { useExerciseLibrary } from './useExerciseLibrary.ts'
import { useFinishedWorkouts } from './useFinishedWorkouts.ts'
import { useKeepFocusedFieldVisible } from './useKeepFocusedFieldVisible.ts'
import { useSplits } from './useSplits.ts'
import { useWorkoutHistory } from './useWorkoutHistory.ts'
import { useWorkoutInProgress } from './useWorkoutInProgress.ts'
import { scrollLayer } from './scrollLayer.ts'

type Tab = 'today' | 'history' | 'exercises' | 'splits' | 'body'

/**
 * Launched from the iPhone home screen, the app always fills the whole (portrait) screen, but iOS can
 * report the page as shorter than the screen by the top safe area (seen: page 812, screen 874, top inset 62), leaving a strip under the tab bar.
 * There, size the shell to the screen itself. In a browser tab the viewport is right, so leave it.
 */
function standaloneHeight(): CSSProperties | undefined {
  // Absolute (in the page), not fixed: iOS clips fixed elements to the short viewport.
  return isStandalone() ? { position: 'absolute', height: `${window.screen.height}px`, bottom: 'auto' } : undefined
}


const tabs: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: 'history', label: 'History', icon: <ClockIcon /> },
  { id: 'exercises', label: 'Exercises', icon: <DumbbellIcon /> },
  // In the middle, shown as a big plus: the place to start (or resume) a workout.
  { id: 'today', label: 'Start workout', icon: <PlusIcon /> },
  { id: 'splits', label: 'Splits', icon: <ClipboardIcon /> },
  { id: 'body', label: 'Body', icon: <ScaleIcon /> },
]

// The open tab is remembered on this device, so reopening the app (iOS often reloads it after it was
// backgrounded) lands on the same tab.
const TAB_KEY = 'gym-tracker:tab'

function loadTab(): Tab {
  try {
    const saved = localStorage.getItem(TAB_KEY)
    return tabs.find(({ id }) => id === saved)?.id ?? 'today'
  } catch {
    return 'today'
  }
}

function saveTab(tab: Tab) {
  try {
    localStorage.setItem(TAB_KEY, tab)
  } catch {
    // Storage unavailable: the tab just isn't remembered.
  }
}

/** The signed-in app: one screen per tab above a bottom tab bar. */
export function AppShell({ session, auth }: { session: AuthSession; auth: AuthRepository }) {
  const [tab, setTabState] = useState<Tab>(loadTab)
  function setTab(next: Tab) {
    setTabState(next)
    saveTab(next)
  }
  const library = useExerciseLibrary(exerciseRepository)
  const splits = useSplits(splitRepository)
  const finished = useFinishedWorkouts(workoutRepository)
  const workout = useWorkoutInProgress(workoutRepository, deviceClock)
  const inProgress = workout.status === 'ready' && workout.workout !== null
  const history = useWorkoutHistory(workoutRepository)
  const bodyWeights = useBodyWeights(bodyWeightRepository)
  // The import's clash warning compares planned dates with the local start dates of finished workouts.
  const historySummaries = history.status === 'ready' ? history.summaries : null
  const existingDates = useMemo(
    () => historySummaries?.map((summary) => localDate(new Date(summary.startedAt))) ?? null,
    [historySummaries],
  )
  const existingWorkoutDates: ExistingWorkoutDates =
    history.status === 'error'
      ? { status: 'error', retry: history.retry }
      : existingDates === null
        ? { status: 'loading' }
        : { status: 'ready', dates: existingDates }
  useKeepFocusedFieldVisible()

  // Every tab stays mounted (hidden when inactive) with its own scroll area, so each keeps its state.
  return (
    // Pinned to the viewport so the page itself never scrolls or bounces; only each tab's section scrolls.
    // It handles the safe areas itself: the tab bar runs under the home indicator.
    <div
      style={standaloneHeight()}
      className="fixed inset-x-0 top-0 bottom-0 flex flex-col bg-zinc-950 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] text-zinc-100">
      <main className="relative min-h-0 flex-1">
        {/* Today manages its own scroll areas: Account opens on top of it. */}
        <section hidden={tab !== 'today'} className="absolute inset-0">
          <TodayScreen
            session={session}
            auth={auth}
            exports={exportRepository}
            importing={{
              repository: importRepository,
              library,
              existingWorkoutDates,
              onWorkoutsChanged: () => {
                // Imported workouts are finished workouts: History and Today's lists reload.
                if (history.status === 'error') history.retry()
                else if (history.status === 'ready') history.refresh()
                if (finished.status === 'error') finished.retry()
                else if (finished.status === 'ready') finished.refresh()
              },
              onOpenHistory: () => setTab('history'),
            }}
            splits={splits}
            finished={finished}
            library={library}
            workout={workout}
            onOpenSplits={() => setTab('splits')}
            onWorkoutFinished={() => {
              if (history.status === 'error') history.retry()
              else if (history.status === 'ready') history.refresh()
            }}
          />
        </section>
        <section hidden={tab !== 'history'} className={scrollLayer}>
          <HistoryScreen
            history={history}
            library={library}
            splits={splits}
            onWorkoutDeleted={() => {
              // Today's next split day follows the last finished workout, which may have been this one.
              if (finished.status === 'error') finished.retry()
              else if (finished.status === 'ready') finished.refresh()
            }}
          />
        </section>
        <section hidden={tab !== 'exercises'} className={scrollLayer}>
          <ExercisesTab library={library} workoutRepository={workoutRepository} />
        </section>
        <section hidden={tab !== 'splits'} className={scrollLayer}>
          <SplitsScreen splits={splits} library={library} />
        </section>
        <section hidden={tab !== 'body'} className={scrollLayer}>
          <BodyScreen bodyWeights={bodyWeights} />
        </section>
      </main>
      <nav className="flex shrink-0 border-t border-zinc-800 bg-zinc-900 pb-[env(safe-area-inset-bottom)]">
        {tabs.map((t) => {
          // Once a workout is under way the middle tab leads back to it instead of offering to start one.
          const { id, label, icon } =
            t.id === 'today' && inProgress ? { ...t, label: 'Workout', icon: <StopwatchIcon /> } : t
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              aria-current={tab === id ? 'page' : undefined}
              className={`flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 whitespace-nowrap text-[11px] font-semibold ${tab === id ? 'text-emerald-400' : 'text-zinc-400'}`}
            >
              {id === 'today' ? (
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full ${tab === id ? 'bg-emerald-400 text-zinc-950' : 'bg-emerald-600 text-white'}`}
                >
                  {icon}
                </span>
              ) : (
                <span className="flex h-8 items-center">{icon}</span>
              )}
              {label}
            </button>
          )
        })}
      </nav>
    </div>
  )
}
