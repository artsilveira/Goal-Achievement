import type { Habit } from '../types.ts'

/** Do início ao último dia de acompanhamento, se houver um. */
export function isActiveOn({ startDate, endDate }: Habit, day: string) {
  return startDate <= day && (!endDate || day <= endDate)
}

type DayKind = 'done' | 'missed' | 'off'

/** Fora do período o dia não conta como falta. */
export function dayKind(habit: Habit, day: string): DayKind {
  if (!isActiveOn(habit, day)) return 'off'
  return habit.days.includes(day) ? 'done' : 'missed'
}

export const KIND_CLASS: Record<DayKind, string> = {
  done: 'bg-good',
  missed: 'bg-empty',
  off: 'border border-empty',
}
