import { useReloadOnNewDay } from '../goals/useReloadOnNewDay.ts'
import type { Habit } from '../types.ts'
import { load } from './requests.ts'
import { useLoaded } from './useLoaded.ts'

/** Todos os hábitos, até os que pararam. */
export function useHabits() {
  const { data: habits, error, reload } = useLoaded(() => load<Habit[]>('/api/habits'))
  useReloadOnNewDay(habits?.[0]?.today, reload)
  return { habits, error, reload }
}
