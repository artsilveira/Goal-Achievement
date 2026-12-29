import { expect, test } from 'vitest'
import { gridDays, lastSevenDays, monthLabels } from './frequencyGrid.ts'

// 15/06/2027 é uma terça.
const TODAY = '2027-06-15'

test('o quadro tem 26 semanas, começa em um domingo e termina hoje', () => {
  const days = gridDays(TODAY)

  expect(days[0]).toBe('2026-12-20')
  expect(days.at(-1)).toBe(TODAY)
  expect(days.length).toBe(25 * 7 + 3)
})

test('em um domingo, a última semana tem só um dia', () => {
  expect(gridDays('2027-06-13').length).toBe(25 * 7 + 1)
})

test('cada mês fica na semana do seu dia 1º', () => {
  expect(monthLabels(TODAY)).toEqual([
    { label: 'jan', week: 1 },
    { label: 'fev', week: 6 },
    { label: 'mar', week: 10 },
    { label: 'abr', week: 14 },
    { label: 'mai', week: 18 },
    { label: 'jun', week: 23 },
  ])
})

test('o mês da primeira semana aparece quando sobra espaço até o próximo', () => {
  // O quadro começa em 03/01/2027, e fevereiro só chega na quinta semana.
  expect(monthLabels('2027-06-29').slice(0, 2)).toEqual([
    { label: 'jan', week: 0 },
    { label: 'fev', week: 4 },
  ])
})

test('os últimos 7 dias terminam hoje', () => {
  expect(lastSevenDays('2027-03-02')).toEqual([
    '2027-02-24',
    '2027-02-25',
    '2027-02-26',
    '2027-02-27',
    '2027-02-28',
    '2027-03-01',
    '2027-03-02',
  ])
})
