import type { Goal, Measure } from '../types.ts'

export type Point = { x: number; y: number }

/** Espaço para o ponto e a linha não serem cortados em cima e embaixo. */
const MARGIN = 7

/** Converte datas e valores em posições do gráfico. Horizontal: início ao prazo. Vertical: menor ao maior valor. */
export function chartGeometry(goal: Goal, measure: Measure, width: number, height: number) {
  const { startValue, targetValue, pace } = measure
  const values = [startValue, targetValue, ...measure.entries.map((entry) => entry.value)]
  const highest = Math.max(...values)
  const lowest = Math.min(...values)
  const startTime = Date.parse(goal.startDate)
  const duration = Date.parse(goal.deadline) - startTime

  function toPoint(date: string, value: number): Point {
    const elapsed = Math.min(1, Math.max(0, (Date.parse(date) - startTime) / duration))
    return { x: elapsed * width, y: toY(value) }
  }

  function toY(value: number) {
    return MARGIN + ((highest - value) / (highest - lowest)) * (height - 2 * MARGIN)
  }

  const startsWithEntry = measure.entries[0]?.date === goal.startDate
  const points = measure.entries.map((entry) => toPoint(entry.date, entry.value))
  if (!startsWithEntry) points.unshift(toPoint(goal.startDate, startValue))

  /** Sai do registro que vale como valor atual, e não do último, que pode ter sido um dia ruim. */
  function projectionLine(): [Point, Point] | null {
    const currentEntry = measure.entries.findLast((entry) => entry.value === pace.current)
    if (pace.projection === null || !currentEntry) return null

    const from = toPoint(currentEntry.date, currentEntry.value)
    if (!reachesTarget(measure)) return [from, toPoint(goal.deadline, pace.projection)]
    // No ritmo atual, o alvo chega quando o progresso, que cresce com o tempo, completa 1.
    return [from, { x: (pace.elapsed / pace.progress) * width, y: toY(targetValue) }]
  }

  return {
    toPoint,
    entries: points.map(({ x, y }) => `${x},${y}`).join(' '),
    lastPoint: points[points.length - 1],
    pace: [toPoint(goal.startDate, startValue), toPoint(goal.deadline, targetValue)] as [Point, Point],
    projection: projectionLine(),
    ticks: [startValue, (startValue + targetValue) / 2, targetValue].map((value) => ({ value, y: toY(value) })),
  }
}

/** Mantendo o ritmo atual, a medida chega ao alvo até o prazo? */
export function reachesTarget({ pace, startValue, targetValue }: Measure) {
  if (pace.projection === null) return false
  return targetValue > startValue ? pace.projection >= targetValue : pace.projection <= targetValue
}
