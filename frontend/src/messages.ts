import {
  capitalize,
  formatCalculated,
  formatDay,
  formatHours,
  formatMonth,
  formatSteps,
  formatValue,
} from './format.ts'
import { columnsOf, valueToShow, type GoalColumn } from './goals/goalColumns.ts'
import { isActiveOn } from './habits/habitPeriod.ts'
import type { Change, Goal, GoalSummary, Habit, Measure, Month, Situation } from './types.ts'

/** Vermelho (late) indica atraso em relação ao ritmo, nunca um dia ruim. */
export type Message = { tone: 'good' | 'late' | 'calm'; lead: string; rest: string }

const DAY_IN_MS = 86_400_000
const DAYS_PER_MONTH = 30.44
const FREQUENCY_DAYS = 28
const listFormat = new Intl.ListFormat('pt-BR')

/** Do nível 1 ao 5. */
export const MOODS = ['Muito mal', 'Mal', 'Neutro', 'Bem', 'Muito bem']

export function headline(goal: Goal, measure: Measure): string {
  const { pace, targetValue, unit } = measure
  const value = formatValue(valueToShow(measure), unit)
  if (pace.situation === 'REACHED') return `${value}. Você conseguiu.`
  if (pace.situation === 'ENDED') return `${value}. O alvo era ${formatValue(targetValue)}.`

  const missing = formatValue(Math.abs(targetValue - pace.current))
  const verb = isPlural(missing) ? 'Faltam' : 'Falta'
  return `${value}. ${verb} ${missing} até ${formatMonth(goal.deadline, goal.today)}.`
}

/** Título de uma meta com várias medidas. */
export function goalHeadline(goal: Goal): string {
  switch (goal.situation) {
    case 'NOT_STARTED':
      return startsOn(goal)
    case 'ENDED':
      return endedOn(goal)
    case 'REACHED':
      return 'Meta batida!'
    case 'BEHIND':
      return `${mostBehind(goal).name} está segurando esta meta.`
    default:
      return 'Tudo no ritmo.'
  }
}

export function messageAfterEntry(goal: Goal, measure: Measure, change: Change): Message {
  const { pace, unit } = measure
  if (pace.situation === 'REACHED' || pace.situation === 'ENDED') return dailyMessage(goal, measure)
  if (change.kind === 'WORSE' && pace.notice === 'LASTING_DROP') return dailyMessage(goal, measure)

  const words = directionWords(measure)
  const amount = formatValue(change.amount, unit)

  if (change.kind === 'WORSE') {
    const keepsCurrent = pace.current === change.previousCurrent
    return {
      tone: 'calm',
      lead: `Hoje ${isPlural(amount) ? 'foram' : 'foi'} ${amount} ${words.worse}.`,
      rest: keepsCurrent
        ? `Um dia só não muda seu ritmo: seu melhor recente continua ${formatValue(pace.current, unit)}. Se isso durar 3 semanas, você recebe um aviso.`
        : `${distanceFromPace(measure)} ${whatIsLeft(goal, measure)}`,
    }
  }
  if (change.kind === 'SAME') {
    return {
      tone: 'calm',
      lead: 'Igual ao seu melhor recente.',
      rest: `${distanceFromPace(measure)} ${whatIsLeft(goal, measure)}`,
    }
  }

  const improved = `${words.improved} ${amount}`
  const gap = formatCalculated(Math.abs(pace.difference), unit)
  if (pace.situation === 'BEHIND') {
    const verb = isPlural(gap) ? 'faltam' : 'falta'
    return {
      tone: 'good',
      lead: `${improved}.`,
      rest: `Agora ${verb} ${gap} para voltar ao ritmo. ${whatIsLeft(goal, measure)}`,
    }
  }
  const standing =
    pace.situation === 'AHEAD'
      ? `passou ${gap} do ritmo`
      : `${change.previousSituation === 'BEHIND' ? 'voltou ao' : 'segue no'} ritmo`
  return { tone: 'good', lead: `${improved} e ${standing}.`, rest: whatIsLeft(goal, measure) }
}

/** Vale a primeira condição verdadeira, na ordem da seção 4 do documento do projeto. */
export function dailyMessage(goal: Goal, measure: Measure): Message {
  const { pace, targetValue, unit } = measure

  if (pace.situation === 'NOT_STARTED') {
    return { tone: 'calm', lead: startsOn(goal), rest: '' }
  }
  if (pace.situation === 'REACHED') {
    return {
      tone: 'good',
      lead: goal.situation === 'REACHED' ? 'Meta batida!' : 'Alvo alcançado!',
      rest: `Você chegou a ${formatValue(targetValue, unit)} ${whenReached(goal, pace.reachedOn!)}.`,
    }
  }
  if (pace.situation === 'ENDED') {
    return {
      tone: 'calm',
      lead: endedOn(goal),
      rest: `Você chegou a ${formatValue(pace.best, unit)} de ${formatValue(targetValue)}.`,
    }
  }

  const toneOfPace = pace.situation === 'BEHIND' ? 'late' : 'calm'
  if (pace.notice === 'NO_ENTRIES') {
    return {
      tone: 'calm',
      lead: `Faz ${timeSinceNotice(goal, measure)} sem registro.`,
      rest: 'O ritmo pode estar desatualizado.',
    }
  }
  if (pace.notice === 'LASTING_DROP') {
    return {
      tone: toneOfPace,
      lead: `${directionWords(measure).worseThan} ${formatValue(pace.best, unit)} há ${timeSinceNotice(goal, measure)}.`,
      rest: 'Se fizer sentido, ajuste o alvo ou o prazo.',
    }
  }
  if (pace.notice === 'STALLED') {
    return {
      tone: toneOfPace,
      lead: `Sem avanço há ${timeSinceNotice(goal, measure)}.`,
      rest: `${distanceFromPace(measure)} ${whatIsLeft(goal, measure)}`,
    }
  }

  const gap = formatCalculated(Math.abs(pace.difference), unit)
  const rest = whatIsLeft(goal, measure)
  if (pace.situation === 'BEHIND') return { tone: 'late', lead: `${gap} atrás do ritmo.`, rest }
  if (pace.situation === 'AHEAD') return { tone: 'good', lead: `${gap} adiante do ritmo.`, rest }
  return { tone: 'good', lead: 'No ritmo.', rest }
}

/** Só para metas de etapas. */
export function stepsHeadline(goal: Goal): string {
  const { completed, total, situation } = goal.stepsPace!
  const count = `${completed} de ${formatSteps(total)}`
  if (situation === 'REACHED') return `${count}. Você conseguiu.`
  if (situation === 'ENDED') return `${count}. O prazo terminou.`

  const missing = total - completed
  return `${count}. ${missing === 1 ? 'Falta' : 'Faltam'} ${missing} até ${formatMonth(goal.deadline, goal.today)}.`
}

/** Só para metas de etapas. */
export function stepsMessage(goal: Goal): Message {
  const { completed, total, expected, nextStepDue, equivalentDate, situation, reachedOn } = goal.stepsPace!

  switch (situation) {
    case 'NOT_STARTED':
      return { tone: 'calm', lead: startsOn(goal), rest: '' }
    case 'REACHED': {
      const all = total === 1 ? 'a única etapa' : `as ${total} etapas`
      return { tone: 'good', lead: 'Meta batida!', rest: `Você concluiu ${all} ${whenReached(goal, reachedOn!)}.` }
    }
    case 'ENDED':
      return { tone: 'calm', lead: endedOn(goal), rest: `Você concluiu ${completed} de ${formatSteps(total)}.` }
    case 'BEHIND':
      return {
        tone: 'late',
        lead: `${daysOrWeeks(daysBetween(equivalentDate, goal.today))} atrás do ritmo.`,
        rest: `Conclua ${formatSteps(expected - completed)} para voltar ao ritmo.`,
      }
    default: {
      const ahead = daysOrWeeks(daysBetween(goal.today, equivalentDate))
      const when = nextStepDue === goal.today ? 'hoje' : `até ${formatDay(nextStepDue!, goal.today)}`
      return {
        tone: 'good',
        lead: situation === 'AHEAD' ? `${ahead} adiante do ritmo.` : 'No ritmo.',
        rest: `Conclua a próxima ${when} para manter o ritmo.`,
      }
    }
  }
}

/** Frase de destaque do gráfico do ano, que mostra a data equivalente na altura da coluna. */
export function yearMessage(goals: GoalSummary[]): { lead: string; rest: string } {
  const worst = findMostBehind(goals)
  if (worst) {
    const { goal, column } = worst
    const { name, pace } = column
    const daysBehind = daysBetween(pace.equivalentDate, goal.today)
    // Só acontece no dia do início, com um valor pior que a partida.
    if (daysBehind === 0) return { lead: `${name} ainda não saiu do ponto de partida`, rest: '' }
    return {
      lead: `${name} ainda está em ${equivalentTime(goal, column)}`,
      rest: `${timeBehind(daysBehind)} atrás do ritmo.`,
    }
  }

  const { lead, rest } = messageWithoutDelays(goals)
  return { lead: `${lead}.`, rest }
}

/** As metas em uma frase, para a tela Hoje: a mais atrasada e como estão as outras. */
export function goalsMessage(goals: GoalSummary[]): { lead: string; rest: string } {
  const worst = findMostBehind(goals)
  if (!worst) return messageWithoutDelays(goals)

  const { goal, column } = worst
  const daysBehind = daysBetween(column.pace.equivalentDate, goal.today)
  // Só acontece no dia do início, com um valor pior que a partida.
  const distance = daysBehind === 0 ? '' : `${daysOrWeeks(daysBehind)} `
  const others = goals.filter(({ id }) => id !== goal.id)
  const alsoBehind = others.filter(({ situation }) => situation === 'BEHIND').length
  const onTime = others.filter(({ situation }) => situation === 'ON_PACE' || situation === 'AHEAD').length
  return { lead: `${column.name} está ${distance}atrás do ritmo`, rest: describeOthers(alsoBehind, onTime) }
}

function describeOthers(behind: number, onTime: number) {
  if (behind === 1) return 'Outra meta também está atrás.'
  if (behind > 1) return `Outras ${behind} metas também estão atrás.`
  if (onTime === 0) return ''
  return onTime === 1 ? 'A outra meta está no ritmo.' : 'As outras metas estão no ritmo.'
}

export function findMostBehind(goals: GoalSummary[]) {
  return goals
    .flatMap((goal) => columnsOf(goal).map((column) => ({ goal, column })))
    .filter(({ column }) => column.pace.situation === 'BEHIND')
    .sort((one, other) => one.column.pace.weeksDifference - other.column.pace.weeksDifference)
    .at(0)
}

function messageWithoutDelays(goals: GoalSummary[]) {
  const hasRunningGoal = goals.some(({ startDate, deadline, today }) => startDate <= today && today <= deadline)
  if (hasRunningGoal) return { lead: 'Tudo no ritmo', rest: '' }

  const [next] = goals
    .filter((goal) => goal.situation === 'NOT_STARTED')
    .sort((one, other) => one.startDate.localeCompare(other.startDate))
  return {
    lead: 'Nenhuma meta em andamento',
    rest: next ? `${next.name} começa em ${formatDay(next.startDate, next.today)}.` : '',
  }
}

/** A situação em uma linha. Vem em tempo, e não em kg ou notas, para dar para comparar metas diferentes. */
export function goalStatus(goal: GoalSummary): { tone: Message['tone']; text: string } {
  if (goal.situation === 'NOT_STARTED') return { tone: 'calm', text: startsOn(goal) }
  if (goal.situation === 'ENDED') return { tone: 'calm', text: endedOn(goal) }
  if (goal.situation === 'REACHED') return { tone: 'good', text: 'Meta batida!' }
  if (goal.situation === 'ON_PACE') return { tone: 'good', text: 'No ritmo.' }

  const { equivalentDate } = goal.stepsPace ?? mostBehind(goal).pace
  if (goal.situation === 'AHEAD') {
    return { tone: 'good', text: `${daysOrWeeks(daysBetween(goal.today, equivalentDate))} adiante do ritmo.` }
  }
  const daysBehind = daysBetween(equivalentDate, goal.today)
  // Só acontece no dia do início, com um valor pior que a partida.
  if (daysBehind === 0) return { tone: 'late', text: 'Atrás do ritmo.' }
  const measureName = goal.measures.length > 1 ? `${mostBehind(goal).name}: ` : ''
  return { tone: 'late', text: `${measureName}${daysOrWeeks(daysBehind)} atrás do ritmo.` }
}

/** Diz se hoje já foi e com que frequência. Falhar um dia não é atraso, então nada aqui fica vermelho. */
export function frequencyMessage(habit: Habit): Message {
  const { startDate, endDate, today, days } = habit
  if (startDate > today) return { tone: 'calm', lead: `Começa em ${formatDay(startDate, today)}.`, rest: '' }
  if (endDate && endDate < today) return { tone: 'calm', lead: `Parou em ${formatDay(endDate, today)}.`, rest: '' }

  const recent = recentDays(habit)
  const recentText = recent ? `${capitalize(recent.text)}${recent.average}.` : ''
  const lastDone = days.at(-1)
  if (lastDone === today) return { tone: 'good', lead: 'Feito hoje.', rest: recentText }

  const lastTime = lastDone ? `A última vez foi ${timeAgo(daysBetween(lastDone, today))}. ` : ''
  return { tone: 'calm', lead: 'Hoje ainda não.', rest: `${lastTime}${recentText}` }
}

/** O hábito em uma linha, na lista de metas. */
export function habitLine(habit: Habit) {
  const recent = recentDays(habit)
  return `${habit.name}: ${recent ? recent.text : 'começou hoje'}`
}

/** Conta as últimas 4 semanas ou, em hábito mais novo, desde o início. No primeiro dia não há o que contar. */
function recentDays({ startDate, today, days: doneDays }: Habit) {
  const daysSinceStart = daysBetween(startDate, today) + 1
  if (daysSinceStart === 1) return null
  const days = Math.min(FREQUENCY_DAYS, daysSinceStart)
  const period = `${daysSinceStart < FREQUENCY_DAYS ? 'primeiros' : 'últimos'} ${days} dias`
  const done = doneDays.filter((day) => daysBetween(day, today) < days).length
  if (done === 0) return { text: `nenhum dos ${period}`, average: '' }
  if (done === days) return { text: `todos os ${period}`, average: '' }

  const perWeek = (done / days) * 7
  const average = perWeek < 1 ? ', menos de 1 por semana' : `, cerca de ${Math.round(perWeek)} por semana`
  return { text: `${done} dos ${period}`, average: days < 7 ? '' : average }
}

/** Um dia do mês em palavras. Vazio em habits quando nenhum hábito valia naquele dia. */
export function daySummary({ habits, days }: Month, day: string) {
  const { mood, sleepHours } = days.find((log) => log.day === day) ?? { mood: null, sleepHours: null }
  const activeHabits = habits.filter((habit) => isActiveOn(habit, day))
  const done = activeHabits.filter((habit) => habit.days.includes(day)).map(({ name }) => name)

  const sleepText = sleepHours === null ? 'Sono sem registro.' : `Dormiu ${formatHours(sleepHours)}.`
  const moodText = mood === null ? 'Humor sem registro.' : `Humor: ${MOODS[mood - 1].toLowerCase()}.`
  const habitsText = done.length > 0 ? `Fez: ${listFormat.format(done)}.` : 'Nenhum hábito feito.'
  return {
    log: mood === null && sleepHours === null ? 'Sem sono nem humor registrados.' : `${sleepText} ${moodText}`,
    habits: activeHabits.length > 0 ? habitsText : '',
  }
}

function timeAgo(days: number) {
  return days === 1 ? 'ontem' : `há ${duration(days)}`
}

const SITUATION_TEXT: Record<Situation, string> = {
  NOT_STARTED: 'ainda não começou',
  REACHED: 'alvo alcançado',
  ENDED: 'prazo encerrado',
  ON_PACE: 'no ritmo',
  AHEAD: 'adiante do ritmo',
  BEHIND: 'atrás do ritmo',
}

/** Diz com palavras o que a coluna mostra com altura e cor, para quem usa leitor de tela. */
export function describeGoal(goal: GoalSummary): string {
  if (goal.situation === 'NOT_STARTED') return `${goal.name}: começa em ${formatDay(goal.startDate, goal.today)}.`
  if (goal.stepsPace) {
    const { completed, total, situation } = goal.stepsPace
    return `${goal.name}: ${completed} de ${formatSteps(total)}, ${SITUATION_TEXT[situation]}.`
  }
  const columns = columnsOf(goal)
  const descriptions = columns.map(({ name, value, pace }) => {
    const prefix = columns.length > 1 ? `${name} ` : ''
    return `${prefix}${value}, ${SITUATION_TEXT[pace.situation]}`
  })
  return `${goal.name}: ${descriptions.join('; ')}.`
}

/** No mês atual, "ainda está em junho" não diria nada; aí vale o dia. */
function equivalentTime({ today }: GoalSummary, { pace }: GoalColumn) {
  const isThisMonth = pace.equivalentDate.slice(0, 7) === today.slice(0, 7)
  return isThisMonth ? formatDay(pace.equivalentDate, today) : formatMonth(pace.equivalentDate, today)
}

/** Conta desde a data equivalente: weeksDifference passaria do tempo de meta com um valor pior que a partida. */
function timeBehind(days: number) {
  return `${days === 1 ? 'É' : 'São'} ${daysOrWeeks(days)}`
}

/** Distância até o ritmo, igual em todas as telas. */
function daysOrWeeks(days: number) {
  if (days < 14) return days === 1 ? '1 dia' : `${days} dias`
  return `${Math.round(days / 7)} semanas`
}

function startsOn(goal: GoalSummary) {
  return `Começa em ${formatDay(goal.startDate, goal.today)}.`
}

function endedOn(goal: GoalSummary) {
  return `O prazo terminou em ${formatDay(goal.deadline, goal.today)}.`
}

function mostBehind(goal: GoalSummary) {
  return goal.measures
    .filter(({ pace }) => pace.situation !== 'REACHED')
    .reduce((worst, measure) => (measure.pace.weeksDifference < worst.pace.weeksDifference ? measure : worst))
}

function directionWords({ startValue, targetValue }: Measure) {
  return targetValue > startValue
    ? { improved: 'Subiu', improve: 'suba', worse: 'a menos', worseThan: 'Abaixo de' }
    : { improved: 'Baixou', improve: 'baixe', worse: 'a mais', worseThan: 'Acima de' }
}

function distanceFromPace({ pace, unit }: Measure) {
  if (pace.situation === 'ON_PACE') return 'Você está no ritmo.'
  const side = pace.situation === 'AHEAD' ? 'adiante' : 'atrás'
  return `Você está ${formatCalculated(Math.abs(pace.difference), unit)} ${side} do ritmo.`
}

/** Perto do prazo a API não manda o valor por mês, porque ele deixa de fazer sentido. */
function whatIsLeft(goal: Goal, measure: Measure) {
  const { pace, targetValue, unit } = measure
  if (pace.perMonth === null) {
    const missing = formatValue(Math.abs(targetValue - pace.current), unit)
    const verb = isPlural(missing) ? 'Faltam' : 'Falta'
    return `${verb} ${missing} até ${formatDay(goal.deadline, goal.today)}.`
  }
  const perMonth = formatCalculated(Math.abs(pace.perMonth), unit)
  return `Para bater ${formatValue(targetValue)} em ${formatMonth(goal.deadline, goal.today)}, ${directionWords(measure).improve} cerca de ${perMonth} por mês.`
}

function whenReached(goal: Goal, reachedOn: string) {
  const daysEarly = daysBetween(reachedOn, goal.deadline)
  if (daysEarly < 0) return 'depois do prazo'
  if (daysEarly === 0) return 'no último dia do prazo'
  const isOverTwoMonths = daysEarly > 2 * DAYS_PER_MONTH
  return `${isOverTwoMonths ? 'mais de ' : ''}${duration(daysEarly)} antes do prazo`
}

function timeSinceNotice(goal: Goal, measure: Measure) {
  return duration(daysBetween(measure.pace.noticeSince!, goal.today))
}

/** Dias até 2 semanas, semanas até 8 e, daí em diante, meses completos. */
function duration(days: number) {
  if (days < 14) return days === 1 ? '1 dia' : `${days} dias`
  if (days < 56) return `${Math.floor(days / 7)} semanas`
  return `${Math.max(2, Math.floor(days / DAYS_PER_MONTH))} meses`
}

function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY_IN_MS)
}

/**
 * Em português, o plural começa em 2: "falta 1,5 kg", "faltam 2 kg". Olha o número já
 * formatado porque 1,96 pode aparecer como "1,96" ou arredondado para "2".
 */
function isPlural(shownAmount: string) {
  const isBelowTwo = /^[01](?![\d.])/.test(shownAmount)
  return !isBelowTwo
}
