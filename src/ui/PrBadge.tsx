import { useState } from 'react'
import type { PrType, SetPrs } from '../domain/index.ts'

const BADGE_LABEL: Record<PrType, string> = { oneRepMax: '1RM', heaviest: 'Heaviest', mostReps: 'Reps' }

const BADGE_CLASS: Record<PrType, string> = {
  oneRepMax: 'bg-yellow-400 text-zinc-950',
  heaviest: 'bg-sky-500 text-zinc-950',
  mostReps: 'bg-violet-500 text-white',
}

const badgeShape = 'shrink-0 rounded px-1.5 py-0.5 text-xs font-bold'

/** The set's PR badge as a plain label (no tap), or nothing when it holds none. */
export function PrBadgeLabel({ prs }: { prs: SetPrs | undefined }) {
  if (!prs?.badge) return null
  return <span className={`${badgeShape} ${BADGE_CLASS[prs.badge]}`}>{BADGE_LABEL[prs.badge]}</span>
}

/** The set's PR badge; tapping it opens a sheet listing every PR the set holds. Nothing when it holds none. */
export function PrBadge({ prs }: { prs: SetPrs | undefined }) {
  const [open, setOpen] = useState(false)
  if (!prs?.badge) return null
  const { badge } = prs
  return (
    <>
      <button
        type="button"
        aria-label={`${BADGE_LABEL[badge]} PR on set ${prs.set.setNumber}: show PRs`}
        onClick={() => setOpen(true)}
        className="flex min-h-9 shrink-0 items-center px-1"
      >
        <span className={`${badgeShape} ${BADGE_CLASS[badge]}`}>{BADGE_LABEL[badge]}</span>
      </button>
      {open && <PrSheet prs={prs} onClose={() => setOpen(false)} />}
    </>
  )
}

/** One line per held PR; a compound 1RM a later single beat shows as a past 1RM. */
function prLine(type: PrType, prs: SetPrs): string {
  const { weightLb, reps } = prs.set
  switch (type) {
    case 'oneRepMax':
      return prs.current.includes(type) ? `1RM: ${weightLb} lb` : `Past 1RM: ${weightLb} lb (since beaten)`
    case 'heaviest':
      return `Heaviest: ${weightLb} lb`
    case 'mostReps':
      return `Most reps at ${weightLb} lb: ${reps}`
  }
}

function PrSheet({ prs, onClose }: { prs: SetPrs; onClose: () => void }) {
  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-30 flex items-end bg-black/60 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
    >
      <div
        role="dialog"
        aria-label={`PRs on set ${prs.set.setNumber}`}
        onClick={(event) => event.stopPropagation()}
        className="flex w-full flex-col gap-3 rounded-xl bg-zinc-900 p-4"
      >
        <p className="font-semibold tabular-nums">
          Set {prs.set.setNumber}: {prs.set.weightLb} lb × {prs.set.reps}
        </p>
        <ul className="flex flex-col gap-2 tabular-nums">
          {prs.held.map((type) => (
            <li key={type} className="flex items-center gap-2">
              <span className={`${badgeShape} ${BADGE_CLASS[type]}`}>{BADGE_LABEL[type]}</span>
              <span className={prs.current.includes(type) ? '' : 'text-zinc-400'}>{prLine(type, prs)}</span>
            </li>
          ))}
        </ul>
        <button type="button" onClick={onClose} className="min-h-11 rounded-lg bg-zinc-800 px-5 font-semibold">
          Close
        </button>
      </div>
    </div>
  )
}
