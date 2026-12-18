import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { request } from '../api.ts'
import { formatValue } from '../format.ts'
import { dailyMessage, goalHeadline } from '../messages.ts'
import type { Goal } from '../types.ts'
import { MeasurePanel, TONE_CLASS } from './MeasurePanel.tsx'
import { CompactPaceChart } from './PaceChart.tsx'

export function GoalPage() {
  const { goalId, measureId } = useParams()
  const [goal, setGoal] = useState<Goal>()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(1)

  useEffect(() => {
    // Se a pessoa trocar de aba antes da resposta, a meta antiga não pode aparecer na aba nova.
    let abandoned = false
    setGoal(undefined)
    setError('')
    request<Goal>(`/api/goals/${goalId}`).then(
      (loaded) => !abandoned && setGoal(loaded),
      (failure: Error) => !abandoned && setError(failure.message),
    )
    return () => {
      abandoned = true
    }
  }, [goalId, attempt])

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
  if (!goal) return <div aria-busy="true" />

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
      <MeasurePanel key={openMeasure.id} goal={goal} measure={openMeasure} onGoalChange={setGoal} />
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
                <span className="flex items-baseline justify-between gap-4">
                  <span className="font-bold underline decoration-line decoration-2 underline-offset-4">
                    {measure.name}
                  </span>
                  <span className="shrink-0">
                    {formatValue(measure.pace.current, measure.unit)} de {formatValue(measure.targetValue)}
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
