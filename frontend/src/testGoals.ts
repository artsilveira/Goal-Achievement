import type { Goal, Measure, Pace, StepsPace } from './types.ts'

const DAY = 86_400_000

type GoalOptions = Partial<Omit<Goal, 'measures' | 'steps' | 'stepsPace'>>
type MeasureOptions = Partial<Omit<Measure, 'pace'>> & { pace?: Partial<Pace> }

/** Supino do protótipo: de 30 para 40 kg, em 2027, com 33 kg em 15 de junho. */
export function benchPress(options: MeasureOptions = {}, goalOptions: GoalOptions = {}): { goal: Goal; measure: Measure } {
  const goal = testGoal([options], goalOptions)
  return { goal, measure: goal.measures[0] }
}

export function testGoal(measures: MeasureOptions[], options: GoalOptions = {}): Goal {
  const goal: Goal = {
    id: 1,
    name: 'Supino',
    startDate: '2027-01-01',
    deadline: '2027-12-31',
    today: '2027-06-15',
    situation: 'BEHIND',
    measures: [],
    stepsPace: null,
    steps: [],
    ...options,
  }
  goal.measures = measures.map((measure, index) => testMeasure(goal, index, measure))
  return goal
}

/** Dev do protótipo, em 2027: etapas 1, 2, 3… feitas em dias seguidos a partir de 10 de janeiro. */
export function stepGoal(completed: number, pace: Partial<StepsPace> = {}, options: GoalOptions = {}): Goal {
  const total = pace.total ?? 12
  const situation = pace.situation ?? 'AHEAD'
  const goal = testGoal([], { id: 3, name: 'Dev', situation, ...options })
  const dueDate = (step: number) =>
    addDays(goal.startDate, Math.round((step / total) * days(goal.startDate, goal.deadline)))
  const equivalentDate = pace.equivalentDate ?? dueDate(completed)

  goal.steps = Array.from({ length: total }, (_, index) => ({
    id: index + 1,
    name: `Etapa ${index + 1}`,
    completedOn: index < completed ? addDays('2027-01-10', index) : null,
  }))
  goal.stepsPace = {
    completed,
    total,
    expected: 5,
    nextStepDue: completed < total ? dueDate(completed + 1) : null,
    equivalentDate,
    weeksDifference: days(goal.today, equivalentDate) / 7,
    situation,
    reachedOn: null,
    ...pace,
  }
  return goal
}

/** Calcula só o básico do ritmo; situação e avisos, que são da API, vêm do teste. */
function testMeasure(goal: Goal, index: number, options: MeasureOptions): Measure {
  const startValue = options.startValue ?? 30
  const targetValue = options.targetValue ?? 40
  const current = options.pace?.current ?? 33
  const distance = targetValue - startValue
  const duration = days(goal.startDate, goal.deadline)
  const elapsed = Math.min(1, Math.max(0, days(goal.startDate, goal.today) / duration))
  const progress = (current - startValue) / distance
  const expected = startValue + distance * elapsed
  const daysLeft = days(goal.today, goal.deadline)

  return {
    id: index + 1,
    name: 'Carga de cada lado',
    unit: 'kg',
    entries: [{ date: '2027-06-12', value: 33, note: null }],
    ...options,
    startValue,
    targetValue,
    pace: {
      current,
      best: current,
      progress,
      elapsed,
      expected,
      difference: (current - expected) * Math.sign(distance),
      projection: null,
      perMonth: daysLeft >= 30 ? (targetValue - current) / (daysLeft / 30.44) : null,
      equivalentDate: addDays(goal.startDate, Math.round(Math.min(1, Math.max(0, progress)) * duration)),
      weeksDifference: ((progress - elapsed) * duration) / 7,
      situation: 'BEHIND',
      reachedOn: null,
      notice: 'NONE',
      noticeSince: null,
      ...options.pace,
    },
  }
}

function addDays(date: string, amount: number) {
  return new Date(Date.parse(date) + amount * DAY).toISOString().slice(0, 10)
}

function days(from: string, to: string) {
  return (Date.parse(to) - Date.parse(from)) / DAY
}
