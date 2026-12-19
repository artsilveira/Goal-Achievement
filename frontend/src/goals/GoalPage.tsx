import { useEffect, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router'
import { request } from '../api.ts'
import { formatValue } from '../format.ts'
import { dailyMessage, goalHeadline } from '../messages.ts'
import type { Goal } from '../types.ts'
import { valueToShow } from './goalColumns.ts'
import type { GoalsContext } from './GoalsLayout.tsx'
import { MeasurePanel, TONE_CLASS } from './MeasurePanel.tsx'
import { CompactPaceChart } from './PaceChart.tsx'
import { StepsPanel } from './StepsPanel.tsx'
import { useReloadOnNewDay } from './useReloadOnNewDay.ts'

export function GoalPage() {
  const { goalId, measureId } = useParams()
  const { updateGoal } = useOutletContext<GoalsContext>()
  const [goal, setGoal] = useState<Goal>()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(1)

  useEffect(() => {
    // Se a pessoa trocar de aba antes da resposta, a meta antiga não pode aparecer na aba nova.
    let abandoned = false
    setError('')
    request<Goal>(`/api/goals/${goalId}`).then(
      (loaded) => {
        if (abandoned) return
        setGoal(loaded)
        updateGoal(loaded)
      },
      (failure: Error) => !abandoned && setError(failure.message),
    )
    return () => {
      abandoned = true
    }
  }, [goalId, attempt])

  useReloadOnNewDay(goal?.today, () => setAttempt(attempt + 1))

  /** Um registro demorado pode terminar depois que a pessoa já abriu outra meta. */
  function updateIfStillOpen(changed: Goal) {
    updateGoal(changed)
    setGoal((open) => (open?.id === changed.id ? changed : open))
  }

  if (error) {
    return (
      <div className="flex flex-1 flex-col justify-center gap-4">
        <p role="alert">{error}</p>
        <button className="button" onClick={() => setAttempt(attempt + 1)}>
          Tentar de novo
        </button>
      </div>
    )
  }
  if (goal?.id !== Number(goalId)) return <div aria-busy="true" />

  if (goal.stepsPace) return <StepsPanel key={goal.id} goal={goal} onGoalChange={updateIfStillOpen} />

  const openMeasure =
    goal.measures.length === 1 ? goal.measures[0] : goal.measures.find((measure) => String(measure.id) === measureId)
  if (!openMeasure) return <MeasureList goal={goal} />

  return (
    <>
      {goal.measures.length > 1 && (
        <Link className="link mb-4 self-start text-sm" to={`/metas/${goal.id}`}>
          Todas as medidas
        </Link>
      )}
      <MeasurePanel key={openMeasure.id} goal={goal} measure={openMeasure} onGoalChange={updateIfStillOpen} />
    </>
  )
}

function MeasureList({ goal }: { goal: Goal }) {
  return (
    <>
      <h1 className="title mb-4">{goalHeadline(goal)}</h1>
      <ul>
        {goal.measures.map((measure) => {
          const { tone, lead } = dailyMessage(goal, measure)
          return (
            <li key={measure.id} className="border-t border-line">
              <Link className="block py-3" to={`/metas/${goal.id}/medidas/${measure.id}`}>
                <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <span className="font-bold underline decoration-line decoration-2 underline-offset-4">
                    {measure.name}
                  </span>
                  <span>
                    {formatValue(valueToShow(measure), measure.unit)} de {formatValue(measure.targetValue)}
                  </span>
                </span>
                <span className={`text-sm font-semibold ${TONE_CLASS[tone]}`}>{lead}</span>
                <CompactPaceChart goal={goal} measure={measure} />
              </Link>
            </li>
          )
        })}
      </ul>
    </>
  )
}
