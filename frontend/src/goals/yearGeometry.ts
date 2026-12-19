import { formatShortMonth } from '../format.ts'
import type { GoalSummary } from '../types.ts'
import type { GoalColumn } from './goalColumns.ts'

const AXIS_MONTHS = ['01-01', '04-01', '07-01', '10-01', '12-31']
/** Mais perto que isso, o nome do mês ficaria por cima de "hoje". */
const MIN_DISTANCE_FROM_TODAY = 7

/** Altura de uma data no ano de hoje: 0 em 1º de janeiro, 100 em 31 de dezembro. Fora do ano, fica na ponta. */
export function yearPosition(date: string, today: string) {
  const year = today.slice(0, 4)
  const start = Date.parse(`${year}-01-01`)
  const end = Date.parse(`${year}-12-31`)
  return Math.min(1, Math.max(0, (Date.parse(date) - start) / (end - start))) * 100
}

export function touchesYear({ startDate, deadline, today }: GoalSummary) {
  const year = today.slice(0, 4)
  return startDate.slice(0, 4) <= year && deadline.slice(0, 4) >= year
}

/** A coluna vai do início ao prazo e é preenchida até a data equivalente ao progresso. */
export function yearColumn({ startDate, deadline, today }: GoalSummary, { pace }: Pick<GoalColumn, 'pace'>) {
  const bottom = yearPosition(startDate, today)
  return {
    bottom,
    height: yearPosition(deadline, today) - bottom,
    filled: Math.max(0, yearPosition(pace.equivalentDate, today) - bottom),
  }
}

export function axisMonths(today: string) {
  const todayPosition = yearPosition(today, today)
  return AXIS_MONTHS.map((monthAndDay) => {
    const date = `${today.slice(0, 4)}-${monthAndDay}`
    return { label: formatShortMonth(date), position: yearPosition(date, today) }
  }).filter(({ position }) => Math.abs(position - todayPosition) >= MIN_DISTANCE_FROM_TODAY)
}
