import type { Habit } from '../types.ts'

/** Do início ao último dia de acompanhamento, se houver um. */
export function isActiveOn({ startDate, endDate }: Habit, day: string) {
  return startDate <= day && (!endDate || day <= endDate)
}
