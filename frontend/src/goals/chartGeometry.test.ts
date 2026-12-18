import { expect, test } from 'vitest'
import { benchPress } from '../testGoals.ts'
import { chartGeometry } from './chartGeometry.ts'

const WIDTH = 300
const HEIGHT = 140

test('o gráfico vai do início ao prazo, com a partida embaixo e o alvo em cima', () => {
  const { goal, measure } = benchPress()
  const { toPoint, pace } = chartGeometry(goal, measure, WIDTH, HEIGHT)

  const start = toPoint(goal.startDate, 30)
  const end = toPoint(goal.deadline, 40)

  expect(start.x).toBe(0)
  expect(end.x).toBe(WIDTH)
  expect(start.y).toBeGreaterThan(end.y)
  expect(pace).toEqual([start, end])
  expect(toPoint('2027-07-02', 35).x).toBeCloseTo(WIDTH / 2, 0)
})

test('os registros começam na partida e seguem em ordem de data', () => {
  const { goal, measure } = benchPress({
    entries: [
      { date: '2027-04-14', value: 31, note: null },
      { date: '2027-06-12', value: 33, note: null },
    ],
  })
  const { toPoint, entries } = chartGeometry(goal, measure, WIDTH, HEIGHT)

  const expected = [toPoint('2027-01-01', 30), toPoint('2027-04-14', 31), toPoint('2027-06-12', 33)]
  expect(entries).toBe(expected.map(({ x, y }) => `${x},${y}`).join(' '))
})

test('um registro no dia do início ocupa o lugar da partida', () => {
  const { goal, measure } = benchPress({ entries: [{ date: '2027-01-01', value: 31, note: null }] })
  const { toPoint, entries } = chartGeometry(goal, measure, WIDTH, HEIGHT)

  const { x, y } = toPoint('2027-01-01', 31)
  expect(entries).toBe(`${x},${y}`)
})

test('valores abaixo da partida e acima do alvo continuam dentro do gráfico', () => {
  const { goal, measure } = benchPress({
    entries: [
      { date: '2027-02-01', value: 25, note: null },
      { date: '2027-06-12', value: 45, note: null },
    ],
  })
  const { toPoint } = chartGeometry(goal, measure, WIDTH, HEIGHT)

  for (const value of [25, 30, 40, 45]) {
    expect(toPoint('2027-06-12', value).y).toBeGreaterThanOrEqual(0)
    expect(toPoint('2027-06-12', value).y).toBeLessThanOrEqual(HEIGHT)
  }
  expect(toPoint('2027-06-12', 45).y).toBeLessThan(toPoint('2027-06-12', 40).y)
})

test('em meta que desce, o alvo fica embaixo', () => {
  const { goal, measure } = benchPress({ startValue: 90, targetValue: 80, pace: { current: 86 }, entries: [] })
  const { toPoint, ticks } = chartGeometry(goal, measure, WIDTH, HEIGHT)

  expect(toPoint(goal.deadline, 80).y).toBeGreaterThan(toPoint(goal.startDate, 90).y)
  expect(ticks.map((tick) => tick.value)).toEqual([90, 85, 80])
})

test('a projeção vai do último registro até o prazo', () => {
  const { goal, measure } = benchPress({ pace: { projection: 36.6 } })
  const { toPoint, projection } = chartGeometry(goal, measure, WIDTH, HEIGHT)

  expect(projection).toEqual([toPoint('2027-06-12', 33), toPoint('2027-12-31', 36.6)])
})

test('a projeção para no alvo quando ele chega antes do prazo', () => {
  const { goal, measure } = benchPress({
    pace: { current: 36, projection: 43.2, situation: 'AHEAD' },
    entries: [{ date: '2027-06-15', value: 36, note: null }],
  })
  const { toPoint, projection } = chartGeometry(goal, measure, WIDTH, HEIGHT)

  const end = projection![1]
  expect(end.y).toBe(toPoint('2027-12-31', 40).y)
  expect(end.x).toBeGreaterThan(toPoint('2027-06-15', 36).x)
  expect(end.x).toBeLessThan(WIDTH)
})

test('sem projeção na API, não desenha projeção', () => {
  const { goal, measure } = benchPress({ pace: { projection: null } })

  expect(chartGeometry(goal, measure, WIDTH, HEIGHT).projection).toBeNull()
})
