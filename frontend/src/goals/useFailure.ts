import { useEffect, useRef, useState } from 'react'
import { useOutletContext } from 'react-router'
import type { GoalsContext } from './GoalsLayout.tsx'

/** Mostra o erro na própria tela ou, se a pessoa já saiu dela, no topo do app. */
export function useFailure(goalName: string) {
  const context = useOutletContext<GoalsContext>()
  const [error, setError] = useState('')
  const isOpen = useRef(false)

  useEffect(() => {
    isOpen.current = true
    return () => {
      isOpen.current = false
    }
  }, [])

  function fail(failure: unknown) {
    const { message } = failure as Error
    if (isOpen.current) setError(message)
    else context.reportFailure(`A mudança em ${goalName} não foi salva. ${message}`)
  }

  return { error, setError, fail, isOpen }
}
