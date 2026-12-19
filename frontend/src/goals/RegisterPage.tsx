import { Link, Navigate, useOutletContext } from 'react-router'
import type { GoalSummary, MeasureSummary } from '../types.ts'
import type { GoalsContext } from './GoalsLayout.tsx'

/** Metas e medidas na mesma lista, para escolher com um toque só. */
export function RegisterPage() {
  const { goals } = useOutletContext<GoalsContext>()
  const options = goalsToRegister(goals)
  if (options.length === 0) return <Navigate to="/metas" replace />

  return (
    <>
      <h1 className="title mb-4">O que você quer registrar?</h1>
      <ul className="mb-4">
        {options.map((goal) => (
          <li key={goal.id} className="border-t border-line py-3">
            {goal.measures.length === 1 ? (
              <RegisterOption goal={goal} measure={goal.measures[0]} text={goal.name} />
            ) : (
              <>
                <h2 className="text-sm text-muted">{goal.name}</h2>
                {goal.measures.map((measure) => (
                  <RegisterOption key={measure.id} goal={goal} measure={measure} text={measure.name} />
                ))}
              </>
            )}
          </li>
        ))}
      </ul>
      <Link className="mt-auto py-3 text-center text-muted" to="/metas" replace>
        Cancelar
      </Link>
    </>
  )
}

/** Toma o lugar da pergunta no histórico, para o botão voltar levar ao ano. */
function RegisterOption({ goal, measure, text }: { goal: GoalSummary; measure: MeasureSummary; text: string }) {
  return (
    <Link className="link block py-2" {...registerLink(goal, measure)} replace>
      {text}
    </Link>
  )
}

/** Endereço da medida com o pedido para ela já abrir registrando. */
export function registerLink(goal: GoalSummary, measure: MeasureSummary) {
  return { to: `/metas/${goal.id}/medidas/${measure.id}`, state: { register: true } }
}

/** Antes do início, a meta não aceita registros. */
export function goalsToRegister(goals: GoalSummary[]) {
  return goals.filter((goal) => goal.situation !== 'NOT_STARTED')
}
