import { expect, test } from 'vitest'
import { addDays } from './format.ts'
import { daySummary, frequencyMessage, goalsMessage, habitLine } from './messages.ts'
import { benchPress, stepGoal, testGoal } from './testGoals.ts'
import { TODAY, testHabit, testMonth } from './testHabits.ts'
import type { Habit } from './types.ts'

/** Recebe há quantos dias cada dia foi feito: 0 é hoje. */
function reading(daysAgo: number[], options: Partial<Habit> = {}) {
  return testHabit({ days: daysAgo.map((days) => addDays(TODAY, -days)).toReversed(), ...options })
}

function message(daysAgo: number[], options: Partial<Habit> = {}) {
  const { lead, rest } = frequencyMessage(reading(daysAgo, options))
  return `${lead} ${rest}`.trim()
}

const everyOtherDay = Array.from({ length: 14 }, (_, index) => index * 2)
const everyDay = Array.from({ length: 28 }, (_, days) => days)

test.each([
  ['feito hoje', everyOtherDay, 'Feito hoje. 14 dos últimos 28 dias, cerca de 4 por semana.'],
  ['feito ontem', [1, 3, 5, 8], 'Hoje ainda não. A última vez foi ontem. 4 dos últimos 28 dias, cerca de 1 por semana.'],
  ['parado há dias', [5], 'Hoje ainda não. A última vez foi há 5 dias. 1 dos últimos 28 dias, menos de 1 por semana.'],
  ['parado há semanas', [40], 'Hoje ainda não. A última vez foi há 5 semanas. Nenhum dos últimos 28 dias.'],
  ['nunca feito', [], 'Hoje ainda não. Nenhum dos últimos 28 dias.'],
  ['todos os dias', everyDay, 'Feito hoje. Todos os últimos 28 dias.'],
])('%s', (_, daysAgo, expected) => {
  expect(message(daysAgo)).toBe(expected)
})

test('hábito novo conta só desde o início', () => {
  expect(message([0, 1, 4], { startDate: '2027-06-06' })).toBe(
    'Feito hoje. 3 dos primeiros 10 dias, cerca de 2 por semana.',
  )
  expect(message([0, 1], { startDate: '2027-06-12' })).toBe('Feito hoje. 2 dos primeiros 4 dias.')
})

test('no primeiro dia não há o que comparar', () => {
  expect(message([0], { startDate: TODAY })).toBe('Feito hoje.')
  expect(message([], { startDate: TODAY })).toBe('Hoje ainda não.')
})

test('hábito que ainda não começou ou que já parou diz só isso', () => {
  expect(message([], { startDate: '2027-07-01' })).toBe('Começa em 1º de julho.')
  expect(message([10], { endDate: '2027-06-10' })).toBe('Parou em 10 de junho.')
  expect(message([0], { endDate: TODAY })).toContain('Feito hoje.')
})

test('na lista de metas, o hábito cabe em uma linha', () => {
  expect(habitLine(reading(everyOtherDay))).toBe('Ler: 14 dos últimos 28 dias')
  expect(habitLine(reading([]))).toBe('Ler: nenhum dos últimos 28 dias')
  expect(habitLine(reading(everyDay))).toBe('Ler: todos os últimos 28 dias')
  expect(habitLine(reading([0], { startDate: TODAY }))).toBe('Ler: começou hoje')
})

const training = testHabit({ id: 2, name: 'Treinar' })

test('o resumo do dia junta sono, humor e hábitos', () => {
  const month = testMonth({
    habits: [testHabit({ days: ['2027-06-10'] }), { ...training, days: ['2027-06-10', '2027-06-11'] }],
    days: [
      { day: '2027-06-10', mood: 4, sleepHours: 7.5 },
      { day: '2027-06-11', mood: null, sleepHours: 8 },
      { day: '2027-06-12', mood: 1, sleepHours: null },
    ],
  })

  expect(daySummary(month, '2027-06-10')).toEqual({ log: 'Dormiu 7 h 30. Humor: bem.', habits: 'Fez: Ler e Treinar.' })
  expect(daySummary(month, '2027-06-11')).toEqual({ log: 'Dormiu 8 h. Humor sem registro.', habits: 'Fez: Treinar.' })
  expect(daySummary(month, '2027-06-12')).toEqual({
    log: 'Sono sem registro. Humor: muito mal.',
    habits: 'Nenhum hábito feito.',
  })
  expect(daySummary(month, '2027-06-13').log).toBe('Sem sono nem humor registrados.')
})

test('sem hábito naquele dia, o resumo não cobra nada', () => {
  const month = testMonth({ habits: [testHabit({ startDate: '2027-06-10' })] })

  expect(daySummary(month, '2027-06-09').habits).toBe('')
})

const onPace = (id: number, name: string) =>
  benchPress({ pace: { situation: 'ON_PACE' } }, { id, name, situation: 'ON_PACE' }).goal
const english = testGoal(
  [
    { name: 'Gramática', targetValue: 80, startValue: 60, pace: { current: 64 } },
    { name: 'Vocabulário', targetValue: 80, startValue: 50, pace: { current: 64, situation: 'ON_PACE' } },
  ],
  { id: 2, name: 'Inglês' },
)
const upcoming = benchPress({ pace: { situation: 'NOT_STARTED' } }, { id: 9, startDate: '2027-09-01', situation: 'NOT_STARTED', name: 'Correr' }).goal

test.each([
  ['uma atrasada e o resto em dia', [english, stepGoal(6), onPace(5, 'Ler')], 'Gramática está 13 semanas atrás do ritmo', 'As outras metas estão no ritmo.'],
  ['uma atrasada e outra em dia', [english, stepGoal(6)], 'Gramática está 13 semanas atrás do ritmo', 'A outra meta está no ritmo.'],
  ['duas atrasadas', [benchPress().goal, english], 'Gramática está 13 semanas atrás do ritmo', 'Outra meta também está atrás.'],
  ['três atrasadas', [benchPress().goal, english, benchPress({}, { id: 7 }).goal], 'Gramática está 13 semanas atrás do ritmo', 'Outras 2 metas também estão atrás.'],
  ['só uma, atrasada', [benchPress().goal, upcoming], 'Supino está 8 semanas atrás do ritmo', ''],
  ['nenhuma atrasada', [onPace(1, 'Supino')], 'Tudo no ritmo', ''],
  ['nenhuma em andamento', [upcoming], 'Nenhuma meta em andamento', 'Correr começa em 1º de setembro.'],
])('metas na tela Hoje: %s', (_, goals, lead, rest) => {
  expect(goalsMessage(goals)).toEqual({ lead, rest })
})
