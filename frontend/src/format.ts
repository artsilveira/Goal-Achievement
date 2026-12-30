const valueFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2, signDisplay: 'negative' })
const calculatedFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1, signDisplay: 'negative' })
const monthFormat = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' })
const shortMonthFormat = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' })
const weekdayFormat = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'UTC' })

const DAY = 86_400_000

const PLAIN_NUMBER = /^-?\d{1,10}([.,]\d{1,2})?$/
const GROUPED_NUMBER = /^-?\d{1,3}(\.\d{3})+,\d{1,2}$/

/**
 * Lê um número digitado com vírgula ou ponto. Devolve null se não for um número
 * ou se tiver mais de 2 casas. "1.234" também é recusado: não dá para saber se
 * são mil ou um e pouco.
 */
export function parseDecimal(text: string): number | null {
  const typed = text.trim()
  if (PLAIN_NUMBER.test(typed)) return Number(typed.replace(',', '.'))
  if (GROUPED_NUMBER.test(typed)) return Number(typed.replaceAll('.', '').replace(',', '.'))
  return null
}

/** Texto para preencher um campo de número, sem ponto de milhar, que parseDecimal lê de volta. */
export function toInputText(value: number) {
  return String(Math.round(value * 100) / 100).replace('.', ',')
}

/** Para valores digitados pela pessoa. */
export function formatValue(value: number, unit?: string | null) {
  return withUnit(valueFormat.format(value), unit)
}

/** Para valores calculados: uma casa basta, a não ser que ela mostrasse zero. */
export function formatCalculated(value: number, unit?: string | null) {
  const format = Math.abs(value) < 0.1 ? valueFormat : calculatedFormat
  return withUnit(format.format(value), unit)
}

export function formatSteps(count: number) {
  return count === 1 ? '1 etapa' : `${count} etapas`
}

export function formatDay(date: string, today: string) {
  return `${dayOfMonth(date)} de ${formatMonth(date, today)}`
}

export function formatShortDay(date: string, today: string) {
  if (date === today) return 'hoje'
  const year = date.slice(0, 4)
  const day = `${dayOfMonth(date)} ${formatShortMonth(date)}`
  return year === today.slice(0, 4) ? day : `${day} ${year}`
}

export function formatShortMonth(date: string) {
  return shortMonthFormat.format(new Date(date)).replace('.', '')
}

export function formatMonth(date: string, today: string) {
  const month = monthFormat.format(new Date(date))
  const year = date.slice(0, 4)
  return year === today.slice(0, 4) ? month : `${month} de ${year}`
}

function formatWeekday(date: string) {
  return weekdayFormat.format(new Date(date))
}

/** "Terça, 15 de junho" */
export function formatDayTitle(day: string, today: string) {
  return `${capitalize(formatWeekday(day).replace('-feira', ''))}, ${formatDay(day, today)}`
}

/** "T" de terça, para o alto do quadro de dias. */
export function weekdayLetter(day: string) {
  return capitalize(formatWeekday(day)).charAt(0)
}

/** Recebe AAAA-MM: "Junho de 2027" */
export function formatMonthTitle(month: string) {
  return `${capitalize(monthFormat.format(new Date(month)))} de ${month.slice(0, 4)}`
}

/** Horas quebradas em horas e minutos: 7,5 vira "7 h 30". */
export function formatHours(value: number) {
  const hours = Math.floor(value)
  const minutes = Math.round((value - hours) * 60)
  if (minutes === 0) return `${hours} h`
  return hours === 0 ? `${minutes} min` : `${hours} h ${String(minutes).padStart(2, '0')}`
}

/** Em AAAA-MM-DD, no mesmo fuso que a API usa. Nas metas já criadas, vale o "today" que vem dela. */
export function todayInSaoPaulo() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
}

export function addDays(date: string, amount: number) {
  return new Date(Date.parse(date) + amount * DAY).toISOString().slice(0, 10)
}

/** Recebe e devolve AAAA-MM. */
export function addMonths(month: string, amount: number) {
  const date = new Date(month)
  date.setUTCMonth(date.getUTCMonth() + amount)
  return date.toISOString().slice(0, 7)
}

/** Todos os dias do mês, em AAAA-MM-DD. */
export function daysOfMonth(month: string) {
  const count = Number(addDays(`${addMonths(month, 1)}-01`, -1).slice(8))
  return Array.from({ length: count }, (_, index) => addDays(`${month}-01`, index))
}

export function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function dayOfMonth(date: string) {
  const day = Number(date.slice(8))
  return day === 1 ? '1º' : String(day)
}

function withUnit(number: string, unit?: string | null) {
  return unit ? `${number} ${unit}` : number
}
