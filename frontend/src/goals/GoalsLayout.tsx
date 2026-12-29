import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { request } from '../api.ts'
import type { Goal, GoalSummary } from '../types.ts'
import { useReloadOnNewDay } from './useReloadOnNewDay.ts'

export type GoalsContext = {
  goals: GoalSummary[]
  reloadGoals: () => void
  updateGoal: (changed: Goal) => void
  removeGoal: (id: number) => void
  /** A última mudança. Um envio demorado pode terminar com a mesma meta já aberta em outra tela. */
  lastChanged?: Goal
  lastRemovedId?: number
  /** Para a falha de um envio cuja tela já foi fechada. */
  reportFailure: (message: string) => void
}

/** Abas do ano e das metas. Fica montado enquanto a pessoa troca de meta. */
export function GoalsLayout({ onLeave }: { onLeave: () => void }) {
  const [goals, setGoals] = useState<GoalSummary[]>()
  const [lastChanged, setLastChanged] = useState<Goal>()
  const [lastRemovedId, setLastRemovedId] = useState<number>()
  const [error, setError] = useState('')
  const [lostFailure, setLostFailure] = useState('')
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

  /** O registro já devolve a meta recalculada; buscar a lista de novo poderia falhar e deixar o ano desatualizado. */
  function updateGoal(changed: Goal) {
    setLastChanged(changed)
    setGoals((current) => current?.map((goal) => (goal.id === changed.id ? changed : goal)))
  }

  function removeGoal(id: number) {
    setLastRemovedId(id)
    setGoals((current) => current?.filter((goal) => goal.id !== id))
  }

  useEffect(() => {
    void reloadGoals()
  }, [])

  // updateGoal pode trazer uma meta já no dia novo; enquanto houver outra no dia antigo, a lista está velha.
  const oldestDay = goals?.map((goal) => goal.today).sort()[0]
  useReloadOnNewDay(oldestDay, reloadGoals)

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
          <NavLink className="tab" to="/metas/frequencia">
            Frequência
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
      {error && (
        <div className="mb-4 text-sm" role="alert">
          <p>A lista de metas pode estar desatualizada. {error}</p>
          <button className="link py-1" onClick={reloadGoals}>
            Tentar de novo
          </button>
        </div>
      )}
      {lostFailure && (
        <div className="mb-4 text-sm" role="alert">
          <p>{lostFailure}</p>
          <button className="link py-1" onClick={() => setLostFailure('')}>
            Fechar
          </button>
        </div>
      )}
      <main className="flex flex-1 flex-col">
        <Outlet
          context={
            {
              goals,
              reloadGoals,
              updateGoal,
              removeGoal,
              lastChanged,
              lastRemovedId,
              reportFailure: setLostFailure,
            } satisfies GoalsContext
          }
        />
      </main>
    </div>
  )
}
