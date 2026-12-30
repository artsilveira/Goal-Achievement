import { Link, useParams } from 'react-router'
import { formatValue } from '../format.ts'
import { LoadFailure } from '../LoadFailure.tsx'
import { dailyMessage, goalHeadline } from '../messages.ts'
import type { Goal } from '../types.ts'
import { ChangeDeadlineLink } from './ChangeDeadlineLink.tsx'
import { valueToShow } from './goalColumns.ts'
import { MeasurePanel, TONE_CLASS } from './MeasurePanel.tsx'
import { CompactPaceChart } from './PaceChart.tsx'
import { StepsPanel } from './StepsPanel.tsx'
import { useGoal } from './useGoal.ts'
import { useReloadOnNewDay } from './useReloadOnNewDay.ts'

export function GoalPage() {
  const { measureId } = useParams()
  const { goal, error, reload, updateIfStillOpen } = useGoal()

  useReloadOnNewDay(goal?.today, reload)

  if (error) return <LoadFailure message={error} onRetry={reload} />
  if (!goal) return <div aria-busy="true" />

  const openMeasure =
    goal.measures.length === 1 ? goal.measures[0] : goal.measures.find((measure) => String(measure.id) === measureId)

  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-4">
        {openMeasure && goal.measures.length > 1 ? (
          <Link className="link min-w-0" to={`/metas/${goal.id}`}>
            {goal.name}
          </Link>
        ) : (
          <p className="min-w-0 font-medium">{goal.name}</p>
        )}
        <Link className="quiet-button" to={`/metas/${goal.id}/editar`}>
          Editar meta
        </Link>
      </div>
      {goal.stepsPace ? (
        <StepsPanel key={goal.id} goal={goal} onGoalChange={updateIfStillOpen} />
      ) : openMeasure ? (
        <MeasurePanel key={openMeasure.id} goal={goal} measure={openMeasure} onGoalChange={updateIfStillOpen} />
      ) : (
        <MeasureList goal={goal} />
      )}
    </>
  )
}

function MeasureList({ goal }: { goal: Goal }) {
  return (
    <>
      <h1 className="title">{goalHeadline(goal)}</h1>
      <ChangeDeadlineLink goal={goal} />
      <ul className="mt-4 lg:grid lg:grid-cols-2 lg:gap-x-14">
        {goal.measures.map((measure) => {
          const { tone, lead } = dailyMessage(goal, measure)
          return (
            <li key={measure.id} className="border-t border-line">
              <Link className="block py-3" to={`/metas/${goal.id}/medidas/${measure.id}`}>
                <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <span className="font-semibold underline decoration-line decoration-2 underline-offset-4">
                    {measure.name}
                  </span>
                  <span>
                    {formatValue(valueToShow(measure), measure.unit)} de {formatValue(measure.targetValue)}
                  </span>
                </span>
                <span className={`text-sm font-medium ${TONE_CLASS[tone]}`}>{lead}</span>
                <CompactPaceChart goal={goal} measure={measure} />
              </Link>
            </li>
          )
        })}
      </ul>
    </>
  )
}
