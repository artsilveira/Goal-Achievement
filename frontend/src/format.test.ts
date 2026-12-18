import { expect, test } from 'vitest'
import { formatCalculated, formatDay, formatMonth, formatValue, parseDecimal } from './format.ts'

const TODAY = '2027-06-15'

test.each([
  ['31,25', 31.25],
  ['31.25', 31.25],
  [' 34 ', 34],
  ['1.234,5', 1234.5],
  ['-2', -2],
  ['0', 0],
])('lê o número digitado: %j', (text, expected) => {
  expect(parseDecimal(text)).toBe(expected)
})

test.each(['', ' ', 'abc', '31,255', '31,2,5', '12345678901', '1e3', '34 kg'])('recusa %j', (text) => {
  expect(parseDecimal(text)).toBeNull()
})

test('valores digitados aparecem com até 2 casas', () => {
  expect(formatValue(31.25, 'kg')).toBe('31,25 kg')
  expect(formatValue(33, 'kg')).toBe('33 kg')
  expect(formatValue(64, null)).toBe('64')
  expect(formatValue(1234.5)).toBe('1.234,5')
})

test('valores calculados aparecem com uma casa, e com duas quando são bem pequenos', () => {
  expect(formatCalculated(1.0927, 'kg')).toBe('1,1 kg')
  expect(formatCalculated(0.04, 'kg')).toBe('0,04 kg')
  expect(formatCalculated(8)).toBe('8')
})

test('datas levam o ano só quando é outro', () => {
  expect(formatDay('2027-08-01', TODAY)).toBe('1º de agosto')
  expect(formatDay('2027-12-31', TODAY)).toBe('31 de dezembro')
  expect(formatDay('2028-03-02', TODAY)).toBe('2 de março de 2028')
  expect(formatMonth('2027-12-31', TODAY)).toBe('dezembro')
  expect(formatMonth('2028-03-31', TODAY)).toBe('março de 2028')
})
