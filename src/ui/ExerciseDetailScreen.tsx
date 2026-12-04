import type { Exercise } from '../data/index.ts'

/** One instruction step per non-blank line (the stored format is steps joined with newlines). */
function steps(instructions: string | null): string[] {
  return (instructions ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '')
}

export function ExerciseDetailScreen({ exercise, onBack }: { exercise: Exercise; onBack: () => void }) {
  const instructionSteps = steps(exercise.instructions)
  return (
    <div className="flex flex-col pb-6">
      <div className="px-2 pt-2">
        <button type="button" onClick={onBack} className="min-h-11 px-2 font-semibold text-emerald-400">
          ‹ Exercises
        </button>
      </div>
      {exercise.imageUrl ? (
        <img
          src={exercise.imageUrl}
          alt={exercise.name}
          decoding="async"
          className="aspect-[3/2] w-full bg-zinc-800 object-cover"
        />
      ) : (
        <div className="flex aspect-[3/2] w-full items-center justify-center bg-zinc-800 text-sm text-zinc-500">
          No image
        </div>
      )}
      <div className="flex flex-col gap-4 p-4">
        <h1 className="text-2xl font-bold">{exercise.name}</h1>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-zinc-400">Muscles</dt>
          <dd className="capitalize">{exercise.primaryMuscles.join(', ')}</dd>
          {exercise.equipment !== null && (
            <>
              <dt className="text-zinc-400">Equipment</dt>
              <dd className="capitalize">{exercise.equipment}</dd>
            </>
          )}
          <dt className="text-zinc-400">Type</dt>
          <dd>{exercise.isCompound ? 'Compound' : 'Isolation'}</dd>
        </dl>
        {instructionSteps.length > 0 && (
          <section className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold">Instructions</h2>
            <ol className="list-decimal space-y-2 pl-5 text-zinc-200">
              {instructionSteps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </div>
  )
}
