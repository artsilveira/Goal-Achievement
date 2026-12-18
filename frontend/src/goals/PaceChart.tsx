import { formatCalculated, formatShortMonth, formatValue } from '../format.ts'
import { dailyMessage, headline } from '../messages.ts'
import type { Goal, Measure } from '../types.ts'
import { chartGeometry, reachesTarget, type Point } from './chartGeometry.ts'

/** Largura da coluna em um celular comum, para os textos ficarem no tamanho real. */
const WIDTH = 335
const HEIGHT = 150
const COMPACT_HEIGHT = 64
const LABEL_LETTER_WIDTH = 7

type Props = { goal: Goal; measure: Measure }

export function PaceChart({ goal, measure }: Props) {
  const labels = chartGeometry(goal, measure, 0, HEIGHT).ticks.map((tick) => ({ ...tick, text: formatValue(tick.value) }))
  const left = Math.max(...labels.map((label) => label.text.length)) * LABEL_LETTER_WIDTH + 8
  const width = WIDTH - left - 6
  const chart = chartGeometry(goal, measure, width, HEIGHT)
  const { pace } = measure
  const projectionColor = pace.situation === 'BEHIND' ? 'stroke-late' : 'stroke-good'
  const showToday = isRunning(goal)
  const todayX = chart.toPoint(goal.today, measure.startValue).x

  return (
    <figure className="my-4">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT + 20}`} className="block w-full" role="img" aria-label={describe(goal, measure)}>
        {labels.map(({ value, y, text }) => (
          <g key={value}>
            <text x={left - 8} y={y + 4} textAnchor="end" className="fill-muted text-[12px]">
              {text}
            </text>
            <line x1={left} x2={left + width} y1={y} y2={y} className="stroke-empty" />
          </g>
        ))}
        <g transform={`translate(${left} 0)`}>
          {showToday && <TodayLine x={todayX} height={HEIGHT} />}
          <Line points={chart.pace} className="stroke-muted" dashes="6 5" />
          {chart.projection && <Line points={chart.projection} className={projectionColor} dashes="2 4" />}
          <EntriesLine chart={chart} className="stroke-good fill-good" />
          <g className="fill-muted text-[12px]">
            {(!showToday || todayX > 60) && <text y={HEIGHT + 16}>{axisMonth(goal, goal.startDate)}</text>}
            {(!showToday || todayX < width - 60) && (
              <text x={width} y={HEIGHT + 16} textAnchor="end">
                {axisMonth(goal, goal.deadline)}
              </text>
            )}
            {showToday && (
              <text x={Math.min(width - 12, Math.max(12, todayX))} y={HEIGHT + 16} textAnchor="middle" className="fill-ink font-semibold">
                hoje
              </text>
            )}
          </g>
        </g>
      </svg>
      <figcaption className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        <span className="flex items-center gap-2">
          <LegendLine className="stroke-muted" dashes="6 5" />
          ritmo necessário
        </span>
        {pace.projection !== null && chart.projection && (
          <span className="flex items-center gap-2">
            <LegendLine className={projectionColor} dashes="2 4" />
            {reachesTarget(measure) ? 'chega antes do prazo' : `${formatCalculated(pace.projection)} nesse passo`}
          </span>
        )}
      </figcaption>
    </figure>
  )
}

/** Só as linhas, para comparar várias medidas na mesma tela. */
export function CompactPaceChart({ goal, measure }: Props) {
  const chart = chartGeometry(goal, measure, WIDTH - 10, COMPACT_HEIGHT)
  const color = measure.pace.situation === 'BEHIND' ? 'stroke-late fill-late' : 'stroke-good fill-good'

  return (
    <svg viewBox={`0 0 ${WIDTH} ${COMPACT_HEIGHT}`} className="mt-1 block w-full" aria-hidden="true">
      <g transform="translate(5 0)">
        {isRunning(goal) && <TodayLine x={chart.toPoint(goal.today, measure.startValue).x} height={COMPACT_HEIGHT} />}
        <Line points={chart.pace} className="stroke-muted" dashes="6 5" />
        <EntriesLine chart={chart} className={color} />
      </g>
    </svg>
  )
}

function TodayLine({ x, height }: { x: number; height: number }) {
  return <line data-testid="today" x1={x} x2={x} y1="0" y2={height} className="stroke-ink" />
}

function Line({ points: [from, to], className, dashes }: { points: [Point, Point]; className: string; dashes: string }) {
  return <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} className={className} strokeWidth="2" strokeDasharray={dashes} />
}

function EntriesLine({ chart, className }: { chart: ReturnType<typeof chartGeometry>; className: string }) {
  return (
    <g className={className}>
      <polyline points={chart.entries} fill="none" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={chart.lastPoint.x} cy={chart.lastPoint.y} r="5" stroke="none" />
    </g>
  )
}

function LegendLine({ className, dashes }: { className: string; dashes: string }) {
  return (
    <svg width="24" height="2" aria-hidden="true">
      <line x2="24" y1="1" y2="1" className={className} strokeWidth="2" strokeDasharray={dashes} />
    </svg>
  )
}

function isRunning(goal: Goal) {
  return goal.today >= goal.startDate && goal.today <= goal.deadline
}

function axisMonth(goal: Goal, date: string) {
  const sameYear = goal.startDate.slice(0, 4) === goal.deadline.slice(0, 4)
  return sameYear ? formatShortMonth(date) : `${formatShortMonth(date)}/${date.slice(2, 4)}`
}

function describe(goal: Goal, measure: Measure) {
  return `Gráfico de ${measure.name}. ${headline(goal, measure)} ${dailyMessage(goal, measure).lead}`
}
