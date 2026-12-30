import type { GoalSummary } from '../types.ts'
import { columnsOf } from './goalColumns.ts'

/**
 * Do início ao prazo, com uma barra por medida preenchida até a data equivalente ao progresso,
 * como no gráfico do ano.
 */
export function GoalTimeline({ goal }: { goal: GoalSummary }) {
  const { startDate, deadline, today } = goal
  const elapsed = positionOf(today, goal)
  return (
    <span className="relative my-2.5 flex flex-col gap-[3px]" aria-hidden="true">
      {columnsOf(goal).map(({ key, pace }) => (
        <span key={key} className="h-2.5 overflow-hidden rounded-[4px] bg-empty">
          <span
            data-testid="fill"
            className={`block h-full rounded-[4px] ${
              pace.situation === 'BEHIND' || pace.situation === 'ENDED' ? 'bg-late' : 'bg-good'
            }`}
            style={{ width: `${positionOf(pace.equivalentDate, goal)}%` }}
          />
        </span>
      ))}
      {startDate <= today && today <= deadline && (
        // O deslocamento cresce com a posição, então o traço nunca passa das bordas.
        <span
          data-testid="today"
          className="absolute -inset-y-1 w-0.5 bg-ink ring-2 ring-white"
          style={{ left: `${elapsed}%`, transform: `translateX(-${elapsed}%)` }}
        />
      )}
    </span>
  )
}

/** Onde uma data cai entre o início da meta, em 0, e o prazo, em 100. */
function positionOf(date: string, { startDate, deadline }: GoalSummary) {
  const start = Date.parse(startDate)
  return ((Date.parse(date) - start) / (Date.parse(deadline) - start)) * 100
}
