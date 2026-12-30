import type { Habit, Month } from './types.ts'

export const TODAY = '2027-06-15'

/** Ler, desde janeiro de 2027, visto em 15 de junho. */
export function testHabit(options: Partial<Habit> = {}): Habit {
  return { id: 1, name: 'Ler', goalId: null, startDate: '2027-01-01', endDate: null, today: TODAY, days: [], ...options }
}

export function testMonth(options: Partial<Month> = {}): Month {
  return { habits: [testHabit()], days: [], ...options }
}
