import { Link, useOutletContext } from 'react-router'
import { formatSteps, formatValue } from '../format.ts'
import { isActiveOn } from '../habits/habitPeriod.ts'
import { useHabits } from '../habits/useHabits.ts'
import { goalStatus, habitLine } from '../messages.ts'
import type { GoalSummary, Habit, Situation } from '../types.ts'
import { FirstGoalInvitation } from './FirstGoalInvitation.tsx'
import { valueToShow } from './goalColumns.ts'
import { GoalsHeader } from './GoalsHeader.tsx'
import type { GoalsContext } from './GoalsLayout.tsx'
import { GoalTimeline } from './GoalTimeline.tsx'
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
      <ul>
        {runningFirst.map((goal) => (
          <li key={goal.id} className="border-t border-line">
            <GoalRow goal={goal} habits={habits?.filter((habit) => isLinked(habit, goal)) ?? []} />
          </li>
        ))}
      </ul>
      <p className="border-t border-line pt-3.5 text-sm text-muted">
        O traço é hoje. A barra vermelha está atrasada.
      </p>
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
  const { value, target } = progressOf(goal)
  return (
    <Link className="goal-row" to={`/metas/${goal.id}`}>
      <span className="leading-snug font-medium [grid-area:name] lg:self-end">{goal.name}</span>
      <span className="text-right text-muted [grid-area:value] lg:self-center lg:text-sm">
        <span className="text-xl leading-tight font-semibold text-ink lg:block">{value}</span> {target}
      </span>
      <span className="[grid-area:bar] lg:self-center">
        <GoalTimeline goal={goal} />
      </span>
      <span className={`text-[0.9375rem] leading-snug font-medium [grid-area:status] lg:self-end ${TONE_CLASS[tone]}`}>
        {text}
      </span>
      {!isOver(goal.situation) && (
        <span className="text-right text-sm text-muted [grid-area:deadline] lg:text-left">
          até {windowLabel(goal.deadline, goal.today)}
        </span>
      )}
      <span className="text-sm text-muted [grid-area:habits]">
        {habits.map((habit) => (
          <span key={habit.id} className="block">
            {habitLine(habit)}
          </span>
        ))}
      </span>
    </Link>
  )
}

function progressOf({ measures, stepsPace }: GoalSummary) {
  if (stepsPace) return { value: stepsPace.completed, target: `de ${formatSteps(stepsPace.total)}` }
  if (measures.length > 1) return { value: measures.length, target: 'medidas' }
  const [measure] = measures
  return { value: formatValue(valueToShow(measure)), target: `de ${formatValue(measure.targetValue, measure.unit)}` }
}
