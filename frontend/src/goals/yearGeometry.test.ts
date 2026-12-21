import { expect, test } from 'vitest'
import { benchPress, stepGoal } from '../testGoals.ts'
import { columnsOf } from './goalColumns.ts'
import { axisMonths, touchesWindow, windowLabel, yearColumn, yearPosition } from './yearGeometry.ts'

// Com hoje em 15/06/2027, a janela vai de 14/12/2026 a 15/12/2027: 366 dias.
const TODAY = '2027-06-15'

function columnOf({ goal, measure }: ReturnType<typeof benchPress>) {
  const { bottom, height, filled } = yearColumn(goal, measure)
  return [bottom, height, filled].map((number) => Math.round(number * 100) / 100)
}

test('hoje fica no meio, com 6 meses embaixo e 6 em cima', () => {
  expect(yearPosition(TODAY, TODAY)).toBe(50)
  expect(yearPosition('2026-12-14', TODAY)).toBe(0)
  expect(yearPosition('2027-12-15', TODAY)).toBe(100)
  expect(yearPosition('2027-01-01', TODAY)).toBeCloseTo(4.92, 2)
  expect(yearPosition('2026-11-10', TODAY)).toBe(0)
  expect(yearPosition('2028-02-01', TODAY)).toBe(100)
})

test('a coluna vai do início ao prazo e é preenchida até a data equivalente ao progresso', () => {
  expect(columnOf(benchPress({ pace: { equivalentDate: '2027-03-15' } }))).toEqual([4.92, 95.08, 19.95])
})

test('meta que ainda não começou ocupa só o próprio período, vazia', () => {
  const goal = { startDate: '2027-09-01', situation: 'NOT_STARTED' } as const
  expect(columnOf(benchPress({ pace: { current: 30 } }, goal))).toEqual([71.31, 28.69, 0])
})

test('meta encerrada termina no prazo', () => {
  const [bottom, height] = columnOf(benchPress({}, { startDate: '2027-02-01', deadline: '2027-03-31' }))
  expect([bottom, height]).toEqual([13.39, 15.85])
})

test('meta mais longa que a janela ocupa a janela inteira', () => {
  const twoYears = { startDate: '2026-07-01', deadline: '2028-06-30' }

  expect(columnOf(benchPress({ pace: { current: 31 } }, twoYears))).toEqual([0, 100, 0])
  expect(columnOf(benchPress({ pace: { equivalentDate: '2027-03-15' } }, twoYears))).toEqual([0, 100, 24.86])
})

test('abaixo da partida a coluna fica vazia, e acima do alvo fica cheia', () => {
  expect(columnOf(benchPress({ pace: { current: 25 } }))).toEqual([4.92, 95.08, 0])
  expect(columnOf(benchPress({ pace: { current: 45 } }))).toEqual([4.92, 95.08, 95.08])
})

test.each([
  ['ON_PACE', TODAY, 45.08],
  ['BEHIND', '2027-05-02', 33.06],
] as const)('a coluna de etapas vai até a data equivalente: %s', (situation, equivalentDate, expected) => {
  const goal = stepGoal(5, { situation, equivalentDate })

  expect(yearColumn(goal, columnsOf(goal)[0]).filled).toBeCloseTo(expected, 2)
})

test.each([
  ['2026-01-01', '2026-12-13', false],
  ['2026-01-01', '2026-12-14', true],
  ['2027-12-15', '2028-12-31', true],
  ['2027-12-16', '2028-12-31', false],
])('de %s a %s, a meta toca a janela: %s', (startDate, deadline, expected) => {
  expect(touchesWindow(benchPress({}, { startDate, deadline }).goal)).toBe(expected)
})

test.each([
  [TODAY, ['jan', 'abr', 'out']],
  ['2026-12-21', ['jul', 'out', 'abr/27']],
  ['2027-02-10', ['out/26', 'jan', 'abr', 'jul']],
])('em %s, os meses de outro ano levam o ano, e some o que ficaria em cima de "hoje"', (today, expected) => {
  expect(axisMonths(today).map(({ label }) => label)).toEqual(expected)
})

test('o rótulo de um mês só leva o ano quando ele não é o de hoje', () => {
  expect(windowLabel('2027-12-31', TODAY)).toBe('dez')
  expect(windowLabel('2028-06-30', TODAY)).toBe('jun/28')
})
