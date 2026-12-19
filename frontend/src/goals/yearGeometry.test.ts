import { expect, test } from 'vitest'
import { benchPress, stepGoal } from '../testGoals.ts'
import { columnsOf } from './goalColumns.ts'
import { axisMonths, touchesYear, yearColumn, yearPosition } from './yearGeometry.ts'

const TODAY = '2027-06-15'

function columnOf({ goal, measure }: ReturnType<typeof benchPress>) {
  const { bottom, height, filled } = yearColumn(goal, measure)
  return [bottom, height, filled].map((number) => Math.round(number * 100) / 100)
}

test('o ano vai de 1º de janeiro, embaixo, a 31 de dezembro, em cima', () => {
  expect(yearPosition('2027-01-01', TODAY)).toBe(0)
  expect(yearPosition(TODAY, TODAY)).toBeCloseTo(45.33, 2)
  expect(yearPosition('2027-12-31', TODAY)).toBe(100)
  expect(yearPosition('2026-11-10', TODAY)).toBe(0)
  expect(yearPosition('2028-02-01', TODAY)).toBe(100)
})

test('em ano bissexto, 31 de dezembro continua no topo', () => {
  expect(yearPosition('2028-12-31', '2028-01-01')).toBe(100)
  expect(yearPosition('2028-12-30', '2028-01-01')).toBeLessThan(100)
})

test('a coluna é preenchida até a data equivalente ao progresso', () => {
  expect(columnOf(benchPress())).toEqual([0, 100, 29.95])
})

test('meta que ainda não começou ocupa só o próprio período, vazia', () => {
  const goal = { startDate: '2027-09-01', situation: 'NOT_STARTED' } as const
  expect(columnOf(benchPress({ pace: { current: 30 } }, goal))).toEqual([66.76, 33.24, 0])
})

test('meta encerrada termina no prazo', () => {
  const [bottom, height] = columnOf(benchPress({}, { startDate: '2027-02-01', deadline: '2027-03-31' }))
  expect([bottom, height]).toEqual([8.52, 15.93])
})

test('meta de mais de um ano ocupa o ano inteiro', () => {
  const twoYears = { startDate: '2026-07-01', deadline: '2028-06-30' }

  expect(columnOf(benchPress({ pace: { current: 31 } }, twoYears))).toEqual([0, 100, 0])
  expect(columnOf(benchPress({ pace: { equivalentDate: '2027-03-15' } }, twoYears))).toEqual([0, 100, 20.05])
})

test('abaixo da partida a coluna fica vazia, e acima do alvo fica cheia', () => {
  expect(columnOf(benchPress({ pace: { current: 25 } }))).toEqual([0, 100, 0])
  expect(columnOf(benchPress({ pace: { current: 45 } }))).toEqual([0, 100, 100])
})

test.each([
  ['ON_PACE', TODAY, 45.33],
  ['BEHIND', '2027-05-02', 33.24],
] as const)('a coluna de etapas vai até a data equivalente: %s', (situation, equivalentDate, expected) => {
  const goal = stepGoal(5, { situation, equivalentDate })

  expect(yearColumn(goal, columnsOf(goal)[0]).filled).toBeCloseTo(expected, 2)
})

test.each([
  ['2026-01-01', '2026-12-31', false],
  ['2026-01-01', '2027-01-01', true],
  ['2027-12-31', '2028-12-31', true],
  ['2028-01-01', '2028-12-31', false],
])('de %s a %s, a meta toca 2027: %s', (startDate, deadline, expected) => {
  expect(touchesYear(benchPress({}, { startDate, deadline }).goal)).toBe(expected)
})

test.each([
  [TODAY, ['jan', 'abr', 'out', 'dez']],
  ['2028-01-01', ['abr', 'jul', 'out', 'dez']],
  ['2027-12-31', ['jan', 'abr', 'jul', 'out']],
])('em %s, some o mês que ficaria em cima de "hoje"', (today, expected) => {
  expect(axisMonths(today).map(({ label }) => label)).toEqual(expected)
})
