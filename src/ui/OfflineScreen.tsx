export function OfflineScreen({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 bg-zinc-950 p-6 text-center text-zinc-100">
      <h1 className="text-3xl font-bold text-emerald-400">Gym Tracker</h1>
      <p role="alert" className="text-sm text-zinc-400">
        Couldn't reach the server. Check your connection and try again.
      </p>
      <button type="button" onClick={onRetry} className="rounded-lg bg-zinc-800 px-6 py-3 font-semibold">
        Retry
      </button>
    </main>
  )
}
