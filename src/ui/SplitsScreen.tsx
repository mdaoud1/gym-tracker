import { useState } from 'react'
import type { AuthRepository, AuthSession } from '../data/index.ts'
import { ExerciseFormScreen, blankInput } from './ExerciseFormScreen.tsx'
import { ExercisePickerScreen } from './ExercisePickerScreen.tsx'
import { SplitEditor } from './SplitEditorScreen.tsx'
import { SignOutFooter } from './SignOutFooter.tsx'
import { SplitList } from './SplitListScreen.tsx'
import { addExerciseErrorMessages } from './splitShared.tsx'
import type { ExerciseLibrary } from './useExerciseLibrary.ts'
import type { SplitsState } from './useSplits.ts'

const layer = 'absolute inset-0 overflow-y-auto overscroll-contain bg-zinc-950'

/** Where the exercise picker is adding to. */
type PickerTarget = { splitId: string; splitDayId: string }

/**
 * The Splits tab's screen stack: the split list or one open split, the exercise picker on top, and the
 * custom exercise form on top of that. Lower screens stay mounted, so Back returns with scroll intact.
 */
export function SplitsScreen({
  splits,
  library,
  session,
  auth,
}: {
  splits: SplitsState
  library: ExerciseLibrary
  session: AuthSession
  auth: AuthRepository
}) {
  // The open split stays open across tab switches (this tab stays mounted).
  const [openSplitId, setOpenSplitId] = useState<string | null>(null)
  const [picker, setPicker] = useState<PickerTarget | null>(null)
  const [adding, setAdding] = useState(false)
  const [pickError, setPickError] = useState<string | null>(null)
  // The custom exercise form, opened from the picker with the search text as its name.
  const [customName, setCustomName] = useState<string | null>(null)

  const openSplit = splits.status === 'ready' ? splits.splits.find((split) => split.id === openSplitId) : undefined
  const pickerDay =
    splits.status === 'ready' && picker
      ? splits.splits.find((split) => split.id === picker.splitId)?.days.find((day) => day.id === picker.splitDayId)
      : undefined
  const showForm = pickerDay !== undefined && customName !== null && library.status === 'ready'

  function openPicker(target: PickerTarget) {
    setPickError(null)
    setCustomName(null)
    setPicker(target)
  }

  async function pick(exerciseId: string) {
    if (splits.status !== 'ready' || !picker || adding) return
    setAdding(true)
    setPickError(null)
    const result = await splits.addSplitDayExercise(picker.splitId, picker.splitDayId, exerciseId)
    setAdding(false)
    if (result.ok) setPicker(null)
    else setPickError(`Couldn't add the exercise. ${addExerciseErrorMessages[result.error]}`)
  }

  return (
    <div className="absolute inset-0">
      <div inert={pickerDay !== undefined} className="absolute inset-0 overflow-y-auto overscroll-contain">
        {splits.status === 'ready' && openSplit ? (
          <SplitEditor
            split={openSplit}
            actions={splits}
            library={library}
            onAddExercise={(splitDayId) => openPicker({ splitId: openSplit.id, splitDayId })}
            onBack={() => setOpenSplitId(null)}
          />
        ) : (
          // Sign-out sits at the bottom of the split list (pushed down when the list is short).
          <div className="flex min-h-full flex-col">
            <SplitList splits={splits} onOpen={setOpenSplitId} />
            <div className="mt-auto">
              <SignOutFooter session={session} auth={auth} />
            </div>
          </div>
        )}
      </div>
      {pickerDay && (
        <div key={pickerDay.id} inert={showForm} className={`${layer} z-10`}>
          <ExercisePickerScreen
            library={library}
            splitDayName={pickerDay.name}
            adding={adding}
            error={pickError}
            onPick={(exerciseId) => void pick(exerciseId)}
            onCreateCustom={setCustomName}
            onCancel={() => setPicker(null)}
          />
        </div>
      )}
      {showForm && library.status === 'ready' && (
        <div className={`${layer} z-20`}>
          <ExerciseFormScreen
            title="New exercise"
            backLabel="Cancel"
            initial={blankInput(customName ?? '')}
            onSave={library.createCustom}
            onSaved={(created) => {
              setCustomName(null)
              // Back to the split day with it added; if adding fails, the picker stays open with the error.
              void pick(created.id)
            }}
            onCancel={() => setCustomName(null)}
          />
        </div>
      )}
    </div>
  )
}
