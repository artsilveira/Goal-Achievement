import { useOutletContext } from 'react-router'
import { yearMessage } from '../messages.ts'
import { FirstGoalInvitation } from './FirstGoalInvitation.tsx'
import { GoalsHeader } from './GoalsHeader.tsx'
import type { GoalsContext } from './GoalsLayout.tsx'
import { YearChart } from './YearChart.tsx'
import { touchesWindow } from './yearGeometry.ts'

/** Seis meses para cada lado de relance ou, sem metas, o convite para criar a primeira. */
export function YearPage() {
  const { goals } = useOutletContext<GoalsContext>()
  if (goals.length === 0) return <FirstGoalInvitation />

  const goalsInWindow = goals.filter(touchesWindow)
  const { lead, rest } = yearMessage(goals)

  return (
    <>
      <GoalsHeader />
      {goalsInWindow.length > 0 && <YearChart goals={goalsInWindow} />}
      <h2 className="text-lg leading-snug font-semibold">{lead}</h2>
      {rest && <p>{rest}</p>}
    </>
  )
}
