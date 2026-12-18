import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useOutletContext } from 'react-router'
import { request } from '../api.ts'
import type { GoalSummary } from '../types.ts'

export type GoalsContext = { goals: GoalSummary[]; reloadGoals: () => void }

/** Abas das metas. Fica montado enquanto a pessoa troca de meta. */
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

/** Abre a primeira meta ou convida a criar uma. */
export function GoalsHome() {
  const { goals } = useOutletContext<GoalsContext>()
  if (goals.length > 0) return <Navigate to={`/metas/${goals[0].id}`} replace />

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
