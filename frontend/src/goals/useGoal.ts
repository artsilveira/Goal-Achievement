import { useEffect, useState } from 'react'
import { useOutletContext, useParams } from 'react-router'
import { request } from '../api.ts'
import type { Goal } from '../types.ts'
import type { GoalsContext } from './GoalsLayout.tsx'

/** Busca a meta do endereço ao abrir a tela e atualiza também a lista do ano. */
export function useGoal() {
  const { goalId } = useParams()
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

  /** Um registro demorado pode terminar depois que a pessoa já abriu outra meta. */
  function updateIfStillOpen(changed: Goal) {
    updateGoal(changed)
    setGoal((open) => (open?.id === changed.id ? changed : open))
  }

  return {
    goal: goal?.id === Number(goalId) ? goal : undefined,
    error,
    reload: () => setAttempt(attempt + 1),
    updateIfStillOpen,
  }
}
