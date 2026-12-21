import { useEffect, useState } from 'react'
import { onSlowRequest } from './api.ts'

/** O plano grátis da hospedagem desliga o servidor sem uso, e ele leva um tempo para acordar. */
export function WakingNotice() {
  const [isSlow, setIsSlow] = useState(false)

  useEffect(() => onSlowRequest(setIsSlow), [])

  if (!isSlow) return null
  return (
    <p
      role="status"
      className="fixed inset-x-0 top-0 z-10 mx-auto max-w-[480px] bg-ink px-5 py-3 text-sm text-white shadow-md"
    >
      Está demorando mais que o normal. O servidor pode estar acordando, o que leva até 1 minuto.
    </p>
  )
}
