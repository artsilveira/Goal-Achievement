import { formatCalculated, formatDay, formatMonth, formatSteps, formatValue } from './format.ts'
import { columnsOf, valueToShow, type GoalColumn } from './goals/goalColumns.ts'
import type { Change, Goal, GoalFrequency, GoalSummary, Measure, Situation } from './types.ts'

/** Vermelho (late) indica atraso em relação ao ritmo, nunca um dia ruim. */
export type Message = { tone: 'good' | 'late' | 'calm'; lead: string; rest: string }

const DAY_IN_MS = 86_400_000
const DAYS_PER_MONTH = 30.44
const FREQUENCY_DAYS = 28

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

/** Frase de destaque da tela Ano. */
export function yearMessage(goals: GoalSummary[]): { lead: string; rest: string } {
  const behind = goals.flatMap((goal) =>
    columnsOf(goal)
      .filter(({ pace }) => pace.situation === 'BEHIND')
      .map((column) => ({ goal, column })),
  )
  if (behind.length > 0) {
    const { goal, column } = behind.reduce((worst, other) =>
      other.column.pace.weeksDifference < worst.column.pace.weeksDifference ? other : worst,
    )
    const { name, pace } = column
    const daysBehind = daysBetween(pace.equivalentDate, goal.today)
    // Só acontece no dia do início, com um valor pior que a partida.
    if (daysBehind === 0) return { lead: `${name} ainda não saiu do ponto de partida`, rest: '' }
    return {
      lead: `${name} ainda está em ${equivalentTime(goal, column)}`,
      rest: `${timeBehind(daysBehind)} atrás do ritmo.`,
    }
  }

  const hasRunningGoal = goals.some(({ startDate, deadline, today }) => startDate <= today && today <= deadline)
  if (hasRunningGoal) return { lead: 'Tudo no ritmo.', rest: '' }

  const [next] = goals
    .filter((goal) => goal.situation === 'NOT_STARTED')
    .sort((one, other) => one.startDate.localeCompare(other.startDate))
  return {
    lead: 'Nenhuma meta em andamento.',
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
export function frequencyMessage(frequency: GoalFrequency): Message {
  const { today, markedDays, registeredDays } = frequency
  const doneDays = [...new Set([...markedDays, ...registeredDays])].sort()
  const lastDone = doneDays.at(-1)
  const recent = recentFrequency(frequency, doneDays)
  if (lastDone === today) return { tone: 'good', lead: 'Feito hoje.', rest: recent }

  const lastTime = lastDone ? `A última vez foi ${timeAgo(daysBetween(lastDone, today))}. ` : ''
  return { tone: 'calm', lead: 'Hoje ainda não.', rest: `${lastTime}${recent}` }
}

/** Conta as últimas 4 semanas ou, em meta mais nova, desde o início. No primeiro dia não há o que contar. */
function recentFrequency({ startDate, today }: GoalFrequency, doneDays: string[]) {
  const daysSinceStart = daysBetween(startDate, today) + 1
  if (daysSinceStart === 1) return ''
  const days = Math.min(FREQUENCY_DAYS, daysSinceStart)
  const period = `${daysSinceStart < FREQUENCY_DAYS ? 'primeiros' : 'últimos'} ${days} dias`
  const done = doneDays.filter((day) => daysBetween(day, today) < days).length
  if (done === 0) return `Nenhum dos ${period}.`
  if (done === days) return `Todos os ${period}.`
  if (days < 7) return `${done} dos ${period}.`

  const perWeek = (done / days) * 7
  const average = perWeek < 1 ? 'menos de 1' : `cerca de ${Math.round(perWeek)}`
  return `${done} dos ${period}, ${average} por semana.`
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
