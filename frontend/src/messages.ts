import { formatCalculated, formatDay, formatMonth, formatValue } from './format.ts'
import type { Change, Goal, GoalSummary, Measure, MeasureSummary, Situation } from './types.ts'

/** Vermelho (late) indica atraso em relação ao ritmo, nunca um dia ruim. */
export type Message = { tone: 'good' | 'late' | 'calm'; lead: string; rest: string }

const DAY_IN_MS = 86_400_000
const DAYS_PER_MONTH = 30.44

/** Depois de batida ou encerrada, a medida mostra o melhor valor: uma queda não desfaz o que foi alcançado. */
export function valueToShow({ pace }: Pick<Measure, 'pace'>) {
  return pace.situation === 'REACHED' || pace.situation === 'ENDED' ? pace.best : pace.current
}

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

/** Frase de destaque da tela Ano. */
export function yearMessage(goals: GoalSummary[]): { lead: string; rest: string } {
  const behind = goals.flatMap((goal) =>
    goal.measures.filter(({ pace }) => pace.situation === 'BEHIND').map((measure) => ({ goal, measure })),
  )
  if (behind.length > 0) {
    const { goal, measure } = behind.reduce((worst, other) =>
      other.measure.pace.weeksDifference < worst.measure.pace.weeksDifference ? other : worst,
    )
    const name = goal.measures.length === 1 ? goal.name : measure.name
    const daysBehind = daysBetween(measure.pace.equivalentDate, goal.today)
    // Só acontece no dia do início, com um valor pior que a partida.
    if (daysBehind === 0) return { lead: `${name} ainda não saiu do ponto de partida`, rest: '' }
    return {
      lead: `${name} ainda está em ${equivalentTime(goal, measure)}`,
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
  const measures = goal.measures.map((measure) => {
    const name = goal.measures.length > 1 ? `${measure.name} ` : ''
    return `${name}${formatValue(valueToShow(measure), measure.unit)}, ${SITUATION_TEXT[measure.pace.situation]}`
  })
  return `${goal.name}: ${measures.join('; ')}.`
}

/** No mês atual, "ainda está em junho" não diria nada; aí vale o dia. */
function equivalentTime({ today }: GoalSummary, { pace }: MeasureSummary) {
  const isThisMonth = pace.equivalentDate.slice(0, 7) === today.slice(0, 7)
  return isThisMonth ? formatDay(pace.equivalentDate, today) : formatMonth(pace.equivalentDate, today)
}

/** Conta desde a data equivalente: weeksDifference passaria do tempo de meta com um valor pior que a partida. */
function timeBehind(days: number) {
  if (days === 1) return 'É 1 dia'
  return days < 14 ? `São ${days} dias` : `São ${Math.round(days / 7)} semanas`
}

function startsOn(goal: Goal) {
  return `Começa em ${formatDay(goal.startDate, goal.today)}.`
}

function endedOn(goal: Goal) {
  return `O prazo terminou em ${formatDay(goal.deadline, goal.today)}.`
}

function mostBehind(goal: Goal) {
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
