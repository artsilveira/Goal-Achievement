import { addDays, formatShortMonth } from '../format.ts'

/** Seis meses, como na tela Ano. Um ano inteiro deixaria os quadrados pequenos demais no celular. */
export const WEEKS = 26
/** Em semanas. Mais perto que isso, o nome de um mês encostaria no do seguinte. */
const MIN_LABEL_DISTANCE = 3

/** Os dias do quadro em ordem, do domingo da primeira semana até hoje. */
export function gridDays(today: string) {
  const weekday = new Date(today).getUTCDay()
  const daysBefore = (WEEKS - 1) * 7 + weekday
  return Array.from({ length: daysBefore + 1 }, (_, index) => addDays(today, index - daysBefore))
}

/** Cada mês na semana do seu dia 1º. O da primeira semana só entra se houver espaço. */
export function monthLabels(today: string) {
  const days = gridDays(today)
  const labels = days.flatMap((day, index) =>
    day.endsWith('-01') ? [{ label: formatShortMonth(day), week: Math.floor(index / 7) }] : [],
  )
  return labels[0].week >= MIN_LABEL_DISTANCE ? [{ label: formatShortMonth(days[0]), week: 0 }, ...labels] : labels
}

export function lastSevenDays(today: string) {
  return Array.from({ length: 7 }, (_, index) => addDays(today, index - 6))
}
