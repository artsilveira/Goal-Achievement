import { useEffect, useState } from 'react'
import { NavLink, Outlet } from 'react-router'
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

/** Menu e lista de metas. Fica montado enquanto a pessoa troca de tela. */
export function GoalsLayout({ onLeave }: { onLeave: () => void }) {
  const [goals, setGoals] = useState<GoalSummary[]>()
  const [lastChanged, setLastChanged] = useState<Goal>()
  const [lastRemovedId, setLastRemovedId] = useState<number>()
  const [error, setError] = useState('')
  const [lostFailure, setLostFailure] = useState('')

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
    <div className="shell">
      <header className="shell-header">
        <p className="text-lg font-semibold lg:px-3">Metas</p>
        <nav className="shell-menu" aria-label="Principal">
          <NavLink className="tab" to="/hoje">
            Hoje
          </NavLink>
          <NavLink className="tab" to="/mes">
            Mês
          </NavLink>
          <NavLink className="tab" to="/metas">
            Metas
          </NavLink>
        </nav>
        <button className="py-1 text-muted hover:text-ink lg:mt-auto lg:px-3 lg:text-left" onClick={onLeave}>
          Sair
        </button>
      </header>
      <div className="shell-content">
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
    </div>
  )
}
