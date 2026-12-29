import { expect, test } from 'vitest'
import { addDays } from './format.ts'
import { frequencyMessage } from './messages.ts'
import type { GoalFrequency } from './types.ts'

const TODAY = '2027-06-15'

/** Recebe há quantos dias cada dia foi feito: 0 é hoje. */
function message(daysAgo: number[], options: Partial<GoalFrequency> = {}) {
  const { lead, rest } = frequencyMessage({
    id: 1,
    name: 'Leitura',
    startDate: '2027-01-01',
    today: TODAY,
    markedDays: daysAgo.map((days) => addDays(TODAY, -days)).toReversed(),
    registeredDays: [],
    ...options,
  })
  return `${lead} ${rest}`.trim()
}

const everyOtherDay = Array.from({ length: 14 }, (_, index) => index * 2)

test.each([
  ['feito hoje', everyOtherDay, 'Feito hoje. 14 dos últimos 28 dias, cerca de 4 por semana.'],
  ['feito ontem', [1, 3, 5, 8], 'Hoje ainda não. A última vez foi ontem. 4 dos últimos 28 dias, cerca de 1 por semana.'],
  ['parado há dias', [5], 'Hoje ainda não. A última vez foi há 5 dias. 1 dos últimos 28 dias, menos de 1 por semana.'],
  ['parado há semanas', [40], 'Hoje ainda não. A última vez foi há 5 semanas. Nenhum dos últimos 28 dias.'],
  ['nunca feito', [], 'Hoje ainda não. Nenhum dos últimos 28 dias.'],
  ['todos os dias', Array.from({ length: 28 }, (_, days) => days), 'Feito hoje. Todos os últimos 28 dias.'],
])('%s', (_, daysAgo, expected) => {
  expect(message(daysAgo)).toBe(expected)
})

test('meta nova conta só desde o início', () => {
  expect(message([0, 1, 4], { startDate: '2027-06-06' })).toBe(
    'Feito hoje. 3 dos primeiros 10 dias, cerca de 2 por semana.',
  )
  expect(message([0, 1], { startDate: '2027-06-12' })).toBe('Feito hoje. 2 dos primeiros 4 dias.')
})

test('no primeiro dia não há o que comparar', () => {
  expect(message([0], { startDate: TODAY })).toBe('Feito hoje.')
  expect(message([], { startDate: TODAY })).toBe('Hoje ainda não.')
})

test('um dia marcado e com registro conta uma vez', () => {
  expect(message([0, 1], { registeredDays: ['2027-06-14', TODAY] })).toBe(
    'Feito hoje. 2 dos últimos 28 dias, menos de 1 por semana.',
  )
})
