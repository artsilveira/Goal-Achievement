import { addDays, formatShortMonth } from '../format.ts'
import type { GoalSummary } from '../types.ts'
import type { GoalColumn } from './goalColumns.ts'

/** Meio ano para cada lado: hoje fica sempre no meio da tela, em qualquer época do ano. */
const HALF_WINDOW_DAYS = 183
/** Os meses marcados no eixo, um por trimestre. */
const AXIS_MONTHS = ['01', '04', '07', '10']
/** Mais perto que isso, o nome do mês ficaria por cima de "hoje". */
const MIN_DISTANCE_FROM_TODAY = 7

function windowOf(today: string) {
  return { start: addDays(today, -HALF_WINDOW_DAYS), end: addDays(today, HALF_WINDOW_DAYS) }
}

/** Altura de uma data na janela: 0 seis meses atrás, 50 hoje, 100 daqui a seis meses. Fora dela, fica na ponta. */
export function yearPosition(date: string, today: string) {
  const { start, end } = windowOf(today)
  const fraction = (Date.parse(date) - Date.parse(start)) / (Date.parse(end) - Date.parse(start))
  return Math.min(1, Math.max(0, fraction)) * 100
}

export function touchesWindow({ startDate, deadline, today }: GoalSummary) {
  const { start, end } = windowOf(today)
  return startDate <= end && deadline >= start
}

/** Se a meta passa do topo, até quando ela vai. */
export function endsAfterWindow({ deadline, today }: GoalSummary) {
  return deadline > windowOf(today).end
}

/** O mês, com o ano quando ele não é o de hoje: "dez", "jun/28". */
export function windowLabel(date: string, today: string) {
  const month = formatShortMonth(date)
  return date.slice(0, 4) === today.slice(0, 4) ? month : `${month}/${date.slice(2, 4)}`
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

/** O primeiro dia de cada trimestre que cai na janela, de baixo para cima. */
export function axisMonths(today: string) {
  const { start, end } = windowOf(today)
  const todayPosition = yearPosition(today, today)
  const years = [Number(start.slice(0, 4)), Number(end.slice(0, 4))]
  const dates = [...new Set(years)].flatMap((year) => AXIS_MONTHS.map((month) => `${year}-${month}-01`))

  return dates
    .filter((date) => date >= start && date <= end)
    .map((date) => ({ label: windowLabel(date, today), position: yearPosition(date, today) }))
    .filter(({ position }) => Math.abs(position - todayPosition) >= MIN_DISTANCE_FROM_TODAY)
}
