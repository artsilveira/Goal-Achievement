import { Link, useOutletContext } from 'react-router'
import { formatSteps, formatValue } from '../format.ts'
import { isActiveOn } from '../habits/habitPeriod.ts'
import { useHabits } from '../habits/useHabits.ts'
import { goalStatus, habitLine } from '../messages.ts'
import type { GoalSummary, Habit, Situation } from '../types.ts'
import { FirstGoalInvitation } from './FirstGoalInvitation.tsx'
import { columnsOf, valueToShow } from './goalColumns.ts'
import { GoalsHeader } from './GoalsHeader.tsx'
import type { GoalsContext } from './GoalsLayout.tsx'
import { TONE_CLASS } from './MeasurePanel.tsx'
import { windowLabel } from './yearGeometry.ts'

/** Todas as metas, uma por linha: a porta de entrada para cada uma, sejam duas ou vinte. */
export function GoalsPage() {
  const { goals } = useOutletContext<GoalsContext>()
  const { habits, error } = useHabits()
  if (goals.length === 0) return <FirstGoalInvitation />
  // Espera os hábitos para as linhas não descerem embaixo do dedo. Sem eles, as metas aparecem do mesmo jeito.
  if (!habits && !error) return <div aria-busy="true" />

  // O sort mantém a ordem de criação dentro de cada grupo, para cada meta ficar sempre no mesmo lugar.
  const runningFirst = goals.toSorted((one, other) => groupOf(one.situation) - groupOf(other.situation))
  return (
    <>
      <GoalsHeader />
      {error && (
        <p className="error mb-3" role="alert">
          Os hábitos não carregaram. {error}
        </p>
      )}
      <p className="mb-4 text-sm text-muted">O traço é hoje. A barra vermelha está atrasada.</p>
      <ul>
        {runningFirst.map((goal) => (
          <li key={goal.id} className="border-t border-line">
            <GoalRow goal={goal} habits={habits?.filter((habit) => isLinked(habit, goal)) ?? []} />
          </li>
        ))}
      </ul>
    </>
  )
}

/** Em andamento, depois as que vão começar e, no fim, as que terminaram. */
function groupOf(situation: Situation) {
  if (situation === 'NOT_STARTED') return 1
  return isOver(situation) ? 2 : 0
}

function isOver(situation: Situation) {
  return situation === 'REACHED' || situation === 'ENDED'
}

/** Os que pararam ou ainda vão começar ficam só na tela de hábitos. */
function isLinked(habit: Habit, goal: GoalSummary) {
  return habit.goalId === goal.id && isActiveOn(habit, habit.today)
}

function GoalRow({ goal, habits }: { goal: GoalSummary; habits: Habit[] }) {
  const { tone, text } = goalStatus(goal)
  return (
    <Link className="block py-4" to={`/metas/${goal.id}`}>
      <span className="flex items-baseline justify-between gap-4">
        <span className="min-w-0 text-lg leading-snug font-bold">{goal.name}</span>
        <span className="shrink-0">{progressLabel(goal)}</span>
      </span>
      <GoalTimeline goal={goal} />
      <span className="flex items-baseline justify-between gap-4 text-sm">
        <span className={`min-w-0 font-semibold ${TONE_CLASS[tone]}`}>{text}</span>
        {!isOver(goal.situation) && (
          <span className="shrink-0 text-muted">até {windowLabel(goal.deadline, goal.today)}</span>
        )}
      </span>
      {habits.map((habit) => (
        <span key={habit.id} className="mt-1 block text-sm text-muted">
          {habitLine(habit)}
        </span>
      ))}
    </Link>
  )
}

function progressLabel({ measures, stepsPace }: GoalSummary) {
  if (stepsPace) return `${stepsPace.completed} de ${formatSteps(stepsPace.total)}`
  if (measures.length > 1) return `${measures.length} medidas`
  const [measure] = measures
  return `${formatValue(valueToShow(measure), measure.unit)} de ${formatValue(measure.targetValue)}`
}

/**
 * Do início ao prazo, com uma barra por medida preenchida até a data equivalente ao progresso,
 * como no gráfico do ano.
 */
function GoalTimeline({ goal }: { goal: GoalSummary }) {
  const { startDate, deadline, today } = goal
  const elapsed = positionOf(today, goal)
  return (
    <span className="relative my-2.5 flex flex-col gap-[3px]" aria-hidden="true">
      {columnsOf(goal).map(({ key, pace }) => (
        <span key={key} className="h-2.5 overflow-hidden rounded-[3px] bg-empty">
          <span
            data-testid="fill"
            className={`block h-full rounded-[3px] ${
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
          className="absolute -inset-y-1 w-0.5 bg-ink ring-1 ring-white"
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
