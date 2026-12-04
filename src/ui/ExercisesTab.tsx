import { useState } from 'react'
import { ExerciseDetailScreen } from './ExerciseDetailScreen.tsx'
import { ExercisesScreen } from './ExercisesScreen.tsx'
import type { ExerciseLibrary } from './useExerciseLibrary.ts'

/**
 * The Exercises tab's screen stack: the library list, with an exercise's detail pushed on top.
 * The list stays mounted under the detail in its own scroll area, so Back returns to it
 * with its scroll position and search intact.
 */
export function ExercisesTab({ library }: { library: ExerciseLibrary }) {
  const [openId, setOpenId] = useState<string | null>(null)
  // Looked up from the loaded library each render, so the detail always shows the current data.
  const open = library.status === 'ready' && openId !== null ? library.exercises.find((e) => e.id === openId) : undefined

  return (
    <div className="absolute inset-0">
      <div inert={open !== undefined} className="absolute inset-0 overflow-y-auto overscroll-contain">
        <ExercisesScreen library={library} onOpen={setOpenId} />
      </div>
      {open && (
        <div key={open.id} className="absolute inset-0 z-10 overflow-y-auto overscroll-contain bg-zinc-950">
          <ExerciseDetailScreen exercise={open} onBack={() => setOpenId(null)} />
        </div>
      )}
    </div>
  )
}
