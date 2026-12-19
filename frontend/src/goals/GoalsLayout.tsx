import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { request } from '../api.ts'
import type { GoalSummary } from '../types.ts'

export type GoalsContext = { goals: GoalSummary[]; reloadGoals: () => void }

/** Abas do ano e das metas. Fica montado enquanto a pessoa troca de meta. */
export function GoalsLayout({ onLeave }: { onLeave: () => void }) {
  const [goals, setGoals] = useState<GoalSummary[]>()
  const [error, setError] = useState('')
  const tabs = useRef<HTMLElement>(null)
  const { pathname } = useLocation()

  async function reloadGoals() {
    setError('')
    try {
      setGoals(await request<GoalSummary[]>('/api/goals'))
    } catch (failure) {
      setError((failure as Error).message)
    }
  }

  useEffect(() => {
    void reloadGoals()
  }, [])

  // Com muitas metas, a aba aberta pode estar fora da tela.
  useEffect(() => {
    tabs.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [pathname, goals])

  if (!goals) {
    return (
      <main className="page justify-center gap-4" aria-busy={!error}>
        {error && (
          <>
            <p role="alert">{error}</p>
            <button className="button" onClick={reloadGoals}>
              Tentar de novo
            </button>
          </>
        )}
      </main>
    )
  }

  return (
    <div className="page">
      <header className="mb-5 flex gap-4 border-b border-line">
        <nav ref={tabs} className="tabs" aria-label="Metas">
          <NavLink className="tab" to="/metas" end>
            Ano
          </NavLink>
          {goals.map((goal) => (
            <NavLink key={goal.id} className="tab" to={`/metas/${goal.id}`}>
              {goal.name}
            </NavLink>
          ))}
          <NavLink className="tab" to="/metas/nova">
            Nova meta
          </NavLink>
        </nav>
        <button className="shrink-0 self-start pt-1 pb-2.5 text-muted" onClick={onLeave}>
          Sair
        </button>
      </header>
      <main className="flex flex-1 flex-col">
        <Outlet context={{ goals, reloadGoals } satisfies GoalsContext} />
      </main>
    </div>
  )
}
