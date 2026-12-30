import { addDays } from '../format.ts'
import type { Month } from '../types.ts'
import { load } from './requests.ts'

/** Quantos dias a tela Hoje mostra antes do dia aberto. O quadro em styles.css tem uma coluna para cada um. */
const PAST_DAYS = 14

/** Do mais antigo ao mais novo, sem o próprio dia. */
export function pastDaysOf(day: string) {
  return Array.from({ length: PAST_DAYS }, (_, index) => addDays(day, index - PAST_DAYS))
}

/** O mês do dia. Se os dias anteriores começam antes dele, os registros do mês passado vêm junto. */
export async function loadWithPastDays(day: string): Promise<Month> {
  const month = day.slice(0, 7)
  const firstMonth = pastDaysOf(day)[0].slice(0, 7)
  if (firstMonth === month) return load<Month>(`/api/months/${month}`)

  const [previous, current] = await Promise.all([
    load<Month>(`/api/months/${firstMonth}`),
    load<Month>(`/api/months/${month}`),
  ])
  return {
    habits: current.habits.map((habit) => {
      const earlier = previous.habits.find(({ id }) => id === habit.id)
      return { ...habit, days: [...(earlier?.days ?? []), ...habit.days] }
    }),
    days: [...previous.days, ...current.days],
  }
}
