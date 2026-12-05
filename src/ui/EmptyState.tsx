import type { ReactNode } from 'react'

type Action = { label: string; onClick: () => void }

/** The shared empty state: a short message and, optionally, one button for the next step. */
export function EmptyState({
  message,
  action,
  secondaryAction,
  className = '',
}: {
  message: ReactNode
  action?: Action
  /** A quieter alternative next to the main action (only where a screen already offered two). */
  secondaryAction?: Action
  className?: string
}) {
  return (
    <div className={`flex flex-col items-start gap-3 rounded-xl border border-dashed border-zinc-800 p-4 ${className}`}>
      <p className="text-zinc-400">{message}</p>
      {(action || secondaryAction) && (
        <div className="flex flex-wrap gap-3">
          {action && (
            <button
              type="button"
              onClick={action.onClick}
              className="min-h-11 rounded-lg bg-emerald-600 px-5 font-semibold text-white active:bg-emerald-700"
            >
              {action.label}
            </button>
          )}
          {secondaryAction && (
            <button
              type="button"
              onClick={secondaryAction.onClick}
              className="min-h-11 rounded-lg bg-zinc-800 px-5 font-semibold text-emerald-400 active:bg-zinc-700"
            >
              {secondaryAction.label}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
