import { useState, type ReactNode } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { fittedDomain } from './chartDomain.ts'
import { EmptyState } from './EmptyState.tsx'

/** One chart point: `x` is a time in epoch ms, `y` a value in lb. */
export type ChartPoint = { id: string; x: number; y: number }

const DAY_MS = 24 * 60 * 60 * 1000
const ACCENT = '#10b981' // emerald-500

/**
 * A touch-first line chart: time-scaled x-axis, y-axis fitted to the data, and tap a point to show
 * it in a fixed readout above the chart (no hover tooltip; iOS has no hover). The latest point is
 * selected to start. One point draws a lone dot; no points shows `emptyText`.
 */
export function LineChartCard<P extends ChartPoint>(props: {
  points: readonly P[]
  formatX: (x: number) => string
  formatY: (y: number) => string
  renderReadout: (point: P) => ReactNode
  emptyText: string
  ariaLabel: string
  /** Y-axis rounding step (default 5). */
  yStep?: number
}) {
  const { points } = props
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const firstPoint = points[0]
  const lastPoint = points[points.length - 1]
  if (firstPoint === undefined || lastPoint === undefined) return <EmptyState message={props.emptyText} />

  const selected = points.find((point) => point.id === selectedId) ?? lastPoint
  const select = (index: unknown) => {
    const point = points[Number(index)]
    if (point) setSelectedId(point.id)
  }

  const first = firstPoint.x
  const last = lastPoint.x
  const xDomain: [number, number] = first === last ? [first - 3 * DAY_MS, last + 3 * DAY_MS] : [first, last]
  const xTicks = first === last ? [first] : [first, (first + last) / 2, last]
  const yDomain = fittedDomain(
    points.map((point) => point.y),
    props.yStep,
  )

  return (
    <div className="flex flex-col gap-2">
      <div aria-live="polite" className="min-h-11 rounded-lg bg-zinc-900 px-3 py-2 text-sm">
        {props.renderReadout(selected)}
      </div>
      <div role="img" aria-label={props.ariaLabel} className="h-56 w-full select-none [-webkit-tap-highlight-color:transparent]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={points as P[]}
            margin={{ top: 12, right: 16, bottom: 0, left: 0 }}
            onClick={(state) => select(state?.activeTooltipIndex)}
          >
            <CartesianGrid stroke="#27272a" vertical={false} />
            <XAxis
              dataKey="x"
              type="number"
              scale="time"
              domain={xDomain}
              ticks={xTicks}
              tickFormatter={props.formatX}
              stroke="#71717a"
              fontSize={12}
              tickMargin={6}
            />
            <YAxis
              dataKey="y"
              type="number"
              domain={yDomain}
              tickFormatter={props.formatY}
              stroke="#71717a"
              fontSize={12}
              width={60}
              allowDecimals={false}
            />
            {/* Tracks the tapped point for onClick; draws nothing (the readout above shows it). */}
            <Tooltip content={() => null} cursor={false} />
            <Line
              type="monotone"
              dataKey="y"
              stroke={ACCENT}
              strokeWidth={2}
              isAnimationActive={false}
              activeDot={false}
              dot={({ cx, cy, index, payload }) => {
                const isSelected = (payload as P).id === selected.id
                return (
                  <g key={(payload as P).id} onClick={() => select(index)} className="cursor-pointer">
                    {/* Big transparent hit area so a fingertip lands on the point. */}
                    <circle cx={cx} cy={cy} r={16} fill="transparent" />
                    <circle cx={cx} cy={cy} r={isSelected ? 6 : 3.5} fill={isSelected ? '#fff' : ACCENT} stroke={ACCENT} strokeWidth={2} />
                  </g>
                )
              }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
