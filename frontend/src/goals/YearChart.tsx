import { Link } from 'react-router'
import { formatShortDay } from '../format.ts'
import { describeGoal } from '../messages.ts'
import type { GoalSummary } from '../types.ts'
import { columnsOf, type GoalColumn } from './goalColumns.ts'
import { axisMonths, endsAfterWindow, windowLabel, yearColumn, yearPosition } from './yearGeometry.ts'

/** Seis meses antes e seis depois de hoje, de baixo para cima, com uma coluna por medida ou meta de etapas. Recebe só metas que passam por essa janela. */
export function YearChart({ goals }: { goals: GoalSummary[] }) {
  const { today } = goals[0]
  // Larguras fixas, e não pelo texto: três metas cabem em 320px, e a partir daí a faixa rola.
  const gridTemplateColumns = goals.map((goal) => `minmax(${Math.max(4, columnsOf(goal).length)}rem, 7rem)`).join(' ')

  return (
    <div className="relative mb-5 lg:mb-6">
      <YearAxis today={today} />
      <div className="ml-10 overflow-x-auto">
        <ul className="grid justify-center-safe gap-4" style={{ gridTemplateColumns }}>
          {goals.map((goal) => (
            <li key={goal.id} className="min-w-0">
              <GoalColumns goal={goal} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/** Fica fora da faixa que rola, para os meses e a linha de hoje continuarem no lugar. */
function YearAxis({ today }: { today: string }) {
  const todayBottom = `${yearPosition(today, today)}%`
  return (
    <div className="year-height pointer-events-none absolute inset-x-0 top-6 z-10 text-xs" aria-hidden="true">
      {axisMonths(today).map(({ label, position }) => (
        <span key={label} className="absolute translate-y-1/2 text-muted" style={{ bottom: `${position}%` }}>
          {label}
        </span>
      ))}
      <span className="absolute translate-y-1/2 font-semibold" style={{ bottom: todayBottom }}>
        hoje
      </span>
      <span className="absolute right-0 left-10 translate-y-1/2 border-t-2 border-ink" style={{ bottom: todayBottom }} />
    </div>
  )
}

function GoalColumns({ goal }: { goal: GoalSummary }) {
  const columns = columnsOf(goal)
  return (
    <Link
      className="block text-center text-xs text-muted -outline-offset-2"
      to={`/metas/${goal.id}`}
      aria-label={describeGoal(goal)}
    >
      <span className="block h-6 truncate">{topLabel(goal, columns)}</span>
      <span className="year-height flex gap-1">
        {columns.map((column) => (
          <Column key={column.key} goal={goal} column={column} />
        ))}
      </span>
      <span className="mt-2 block truncate text-sm font-semibold text-ink underline decoration-line decoration-2 underline-offset-4">
        {goal.name}
      </span>
      <span className="block h-5 truncate">{bottomLabel(goal, columns)}</span>
    </Link>
  )
}

function Column({ goal, column }: { goal: GoalSummary; column: GoalColumn }) {
  const { bottom, height, filled } = yearColumn(goal, column)
  const { situation } = column.pace
  const color = situation === 'BEHIND' || situation === 'ENDED' ? 'bg-late' : 'bg-good'

  return (
    <span className="relative flex-1">
      <span
        data-testid="column"
        className="absolute inset-x-0 min-h-1 rounded-[5px] bg-empty"
        style={{ bottom: `${bottom}%`, height: `${height}%` }}
      />
      {filled > 0 && (
        <span
          data-testid="fill"
          className={`absolute inset-x-0 rounded-[5px] ${color}`}
          style={{ bottom: `${bottom}%`, height: `${filled}%` }}
        />
      )}
    </span>
  )
}

function topLabel(goal: GoalSummary, columns: GoalColumn[]) {
  if (endsAfterWindow(goal)) return `até ${windowLabel(goal.deadline, goal.today)}`
  const targets = new Set(columns.map(({ target }) => target))
  return targets.size === 1 ? [...targets][0] : `${columns.length} medidas`
}

function bottomLabel({ situation, startDate, today }: GoalSummary, columns: GoalColumn[]) {
  if (situation === 'NOT_STARTED') return `começa ${formatShortDay(startDate, today)}`
  return columns.length === 1 ? columns[0].value : ''
}
