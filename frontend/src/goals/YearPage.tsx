import { Link, useOutletContext } from 'react-router'
import { yearMessage } from '../messages.ts'
import type { GoalSummary } from '../types.ts'
import { FirstGoalInvitation } from './FirstGoalInvitation.tsx'
import type { GoalsContext } from './GoalsLayout.tsx'
import { registerLinks } from './RegisterPage.tsx'
import { YearChart } from './YearChart.tsx'
import { touchesWindow } from './yearGeometry.ts'

/** Tela inicial: seis meses para cada lado de relance ou, sem metas, o convite para criar a primeira. */
export function YearPage() {
  const { goals } = useOutletContext<GoalsContext>()
  if (goals.length === 0) return <FirstGoalInvitation />

  const goalsInWindow = goals.filter(touchesWindow)
  const { lead, rest } = yearMessage(goals)

  return (
    <>
      {goalsInWindow.length > 0 && <YearChart goals={goalsInWindow} />}
      <div className="mb-6">
        <h1 className="text-lg leading-snug font-bold">{lead}</h1>
        {rest && <p>{rest}</p>}
      </div>
      <RegisterButton goals={goals} />
    </>
  )
}

/** Com uma opção só, não há o que perguntar. */
function RegisterButton({ goals }: { goals: GoalSummary[] }) {
  const links = goals.flatMap(registerLinks)
  if (links.length === 0) return null
  const { to, state } = links.length === 1 ? links[0] : { to: '/registrar' }
  return (
    <Link className="button mt-auto text-center" to={to} state={state}>
      Registrar progresso
    </Link>
  )
}
