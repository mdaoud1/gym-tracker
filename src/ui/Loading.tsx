import { useEffect, useState } from 'react'

/** How long a load runs before the indicator shows, so fast loads don't flicker. */
const SHOW_AFTER_MS = 300

/** The shared loading indicator: a spinner and "Loading {what}", shown only once a load takes a moment. */
export function Loading({ what, className = '' }: { what: string; className?: string }) {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), SHOW_AFTER_MS)
    return () => clearTimeout(timer)
  }, [])
  // The status region exists from the start so screen readers announce the label when it appears.
  return (
    <div role="status" aria-live="polite" className={`flex min-h-11 items-center gap-3 text-zinc-400 ${className}`}>
      {visible && (
        <>
          <span
            aria-hidden="true"
            className="size-5 shrink-0 animate-spin rounded-full border-2 border-zinc-700 border-t-emerald-500"
          />
          <span>Loading {what}</span>
        </>
      )}
    </div>
  )
}
