/** Formatos da API. Datas vêm como texto, em AAAA-MM-DD. */

export type CurrentUser = { email: string }

export type Situation = 'NOT_STARTED' | 'REACHED' | 'ENDED' | 'ON_PACE' | 'AHEAD' | 'BEHIND'
export type Notice = 'NONE' | 'NO_ENTRIES' | 'LASTING_DROP' | 'STALLED'

export type Pace = {
  /** Melhor valor recente, usado nas contas. */
  current: number
  best: number
  progress: number
  elapsed: number
  expected: number
  /** Positiva quando adiante do ritmo, mesmo em metas que descem. */
  difference: number
  projection: number | null
  perMonth: number | null
  equivalentDate: string
  weeksDifference: number
  situation: Situation
  reachedOn: string | null
  notice: Notice
  noticeSince: string | null
}

export type Entry = { date: string; value: number; note: string | null }

export type Measure = {
  id: number
  name: string
  unit: string | null
  startValue: number
  targetValue: number
  pace: Pace
  entries: Entry[]
}

export type StepsPace = {
  completed: number
  total: number
  /** Etapas cujo prazo já passou. */
  expected: number
  /** Até quando concluir a próxima para manter o ritmo. Null com a meta parada. */
  nextStepDue: string | null
  equivalentDate: string
  weeksDifference: number
  situation: Situation
  reachedOn: string | null
}

export type Step = { id: number; name: string; completedOn: string | null }

/** Tem medidas ou etapas, nunca as duas. Em metas de número, stepsPace é null. */
export type Goal = {
  id: number
  name: string
  startDate: string
  deadline: string
  today: string
  situation: Situation
  measures: Measure[]
  stepsPace: StepsPace | null
  steps: Step[]
}

/** Algo do dia a dia, ligado ou não a uma meta. */
export type Habit = {
  id: number
  name: string
  goalId: number | null
  startDate: string
  /** Último dia de acompanhamento. Null enquanto o hábito continuar. */
  endDate: string | null
  today: string
  /** Dias feitos, em ordem, só os do período pedido. */
  days: string[]
}

export type NewHabit = { name: string; goalId: number | null; startDate: string }
export type EditedHabit = { name: string; goalId: number | null; endDate: string | null }

/** Null é o que não foi registrado. O humor vai de 1, muito mal, a 5, muito bem. */
export type DayLog = { day: string; mood: number | null; sleepHours: number | null }

export type Month = { habits: Habit[]; days: DayLog[] }

/** O que a lista de metas traz. Uma Goal inteira também serve como GoalSummary. */
export type MeasureSummary = Omit<Measure, 'startValue' | 'entries'>
export type GoalSummary = Omit<Goal, 'measures' | 'steps'> & { measures: MeasureSummary[] }

export type NewMeasure = { name: string; unit: string | null; startValue: number; targetValue: number }
export type NewGoal = {
  name: string
  startDate: string
  deadline: string
  measures: NewMeasure[]
  steps: string[]
}

/** Medida ou etapa apagada, com quantos registros ou conclusões a pessoa viu que ela tinha. */
export type RemovedItem = { id: number; history: number }

/** A meta inteira como deve ficar. Item sem id é novo. */
export type EditedGoal = {
  name: string
  deadline: string
  measures: (NewMeasure & { id?: number })[]
  steps: { id?: number; name: string }[]
  removed: RemovedItem[]
}

export type Change = {
  kind: 'IMPROVED' | 'SAME' | 'WORSE'
  amount: number
  previousCurrent: number
  previousSituation: Situation
}

export type EntryResult = { goal: Goal; change: Change | null }
