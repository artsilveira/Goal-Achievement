const valueFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2, signDisplay: 'negative' })
const calculatedFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1, signDisplay: 'negative' })
const monthFormat = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' })
const shortMonthFormat = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' })
const weekdayFormat = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'UTC' })
const shortWeekdayFormat = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: 'UTC' })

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

export function formatWeekday(date: string) {
  return weekdayFormat.format(new Date(date))
}

export function formatShortWeekday(date: string) {
  return shortWeekdayFormat.format(new Date(date)).replace('.', '')
}

/** Em AAAA-MM-DD, no mesmo fuso que a API usa. Nas metas já criadas, vale o "today" que vem dela. */
export function todayInSaoPaulo() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
}

export function addDays(date: string, amount: number) {
  return new Date(Date.parse(date) + amount * DAY).toISOString().slice(0, 10)
}

function dayOfMonth(date: string) {
  const day = Number(date.slice(8))
  return day === 1 ? '1º' : String(day)
}

function withUnit(number: string, unit?: string | null) {
  return unit ? `${number} ${unit}` : number
}
