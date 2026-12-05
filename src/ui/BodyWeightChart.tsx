import type { BodyWeight } from '../data/index.ts'
import { bodyWeightSeries } from '../domain/index.ts'
import { calendarDayUtc } from './calendarDay.ts'
import { LineChartCard, type ChartPoint } from './LineChartCard.tsx'

type BodyWeightChartPoint = ChartPoint & { measuredOn: string }

const tickFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })
const readoutFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

/** Body-weight trend over time, fed only by the domain series. Tap a point for its weight and date. */
export function BodyWeightChart({ entries }: { entries: readonly BodyWeight[] }) {
  const points: BodyWeightChartPoint[] = bodyWeightSeries(entries).map((point) => ({
    id: point.measuredOn,
    // UTC midnight, formatted back in UTC: no time-zone shift, and days are spaced evenly.
    x: calendarDayUtc(point.measuredOn),
    y: point.weightLb,
    measuredOn: point.measuredOn,
  }))

  return (
    <LineChartCard
      points={points}
      formatX={(x) => tickFormat.format(x)}
      formatY={(y) => `${y} lb`}
      renderReadout={(point) => (
        <span>
          <span className="font-semibold">{point.y} lb</span>
          <span className="text-zinc-400"> · {readoutFormat.format(point.x)}</span>
        </span>
      )}
      emptyText="No trend yet. Log a body weight to start one."
      ariaLabel="Body weight over time"
      yStep={1}
    />
  )
}
