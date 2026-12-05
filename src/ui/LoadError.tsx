/** A failed load: "Couldn't load {what}." with a Retry button. */
export function LoadError({ what, retry }: { what: string; retry: () => void }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <p role="alert" className="text-sm text-red-400">
        Couldn't load {what}. Check your connection and try again.
      </p>
      <button type="button" onClick={retry} className="min-h-11 rounded-lg bg-zinc-800 px-5 font-semibold">
        Retry
      </button>
    </div>
  )
}
