import { Link, useOutletContext } from 'react-router'
import { yearMessage } from '../messages.ts'
import type { GoalSummary } from '../types.ts'
import type { GoalsContext } from './GoalsLayout.tsx'
import { goalsToRegister, registerLink } from './RegisterPage.tsx'
import { YearChart } from './YearChart.tsx'
import { touchesYear } from './yearGeometry.ts'

/** Tela inicial: o ano inteiro de relance ou, sem metas, o convite para criar a primeira. */
export function YearPage() {
  const { goals } = useOutletContext<GoalsContext>()
  if (goals.length === 0) return <FirstGoalInvitation />

  const goalsOfThisYear = goals.filter(touchesYear)
  const { lead, rest } = yearMessage(goals)

  return (
    <>
      {goalsOfThisYear.length > 0 && <YearChart goals={goalsOfThisYear} />}
      <div className="mb-6">
        <h1 className="text-lg leading-snug font-bold">{lead}</h1>
        {rest && <p>{rest}</p>}
      </div>
      <RegisterButton goals={goalsToRegister(goals)} />
    </>
  )
}

/** Com uma opção só, não há o que perguntar. */
function RegisterButton({ goals }: { goals: GoalSummary[] }) {
  if (goals.length === 0) return null
  const [goal] = goals
  const isOnlyOption = goals.length === 1 && goal.measures.length === 1
  return (
    <Link
      className="button mt-auto text-center"
      {...(isOnlyOption ? registerLink(goal, goal.measures[0]) : { to: '/metas/registrar' })}
    >
      Registrar progresso
    </Link>
  )
}

function FirstGoalInvitation() {
  return (
    <div className="flex flex-1 flex-col justify-center">
      <h1 className="title mb-2">Crie sua primeira meta</h1>
      <p className="mb-6 text-muted">
        Diga de onde você sai, aonde quer chegar e até quando. A cada registro, você vê se o ritmo é suficiente.
      </p>
      <Link className="button text-center" to="/metas/nova">
        Criar meta
      </Link>
    </div>
  )
}
