import { useState } from 'react'
import { todayInSaoPaulo } from '../format.ts'
import { useReloadOnNewDay } from '../goals/useReloadOnNewDay.ts'

/** O dia de hoje, que muda se a pessoa voltar ao app no dia seguinte. */
export function useToday() {
  const [today, setToday] = useState(todayInSaoPaulo)
  useReloadOnNewDay(today, () => setToday(todayInSaoPaulo()))
  return today
}
