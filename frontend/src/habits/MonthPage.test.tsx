import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ApiError, request } from '../api.ts'
import { testHabit, testMonth, TODAY } from '../testHabits.ts'
import type { Month } from '../types.ts'
import { MonthPage } from './MonthPage.tsx'
import { save } from './requests.ts'

vi.mock('../api.ts', async (original) => ({ ...(await original()), request: vi.fn() }))

const requestMock = vi.mocked(request)

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(`${TODAY}T12:00:00Z`), toFake: ['Date'] })
})

afterEach(() => {
  vi.resetAllMocks()
  vi.useRealTimers()
})

function openMonth(month: Month, entry: string | { pathname: string; state: unknown } = '/mes') {
  requestMock.mockResolvedValueOnce(month)
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route element={<Outlet context={{ goals: [] }} />}>
          <Route path="/mes" element={<MonthPage />} />
          <Route path="/mes/:month" element={<MonthPage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
  return userEvent.setup()
}

const summary = async () => (await screen.findByRole('region', { name: 'Dia escolhido' })).textContent

test('cada hábito conta os dias feitos dos que já valiam no mês', async () => {
  openMonth(
    testMonth({
      habits: [
        testHabit({ days: ['2027-06-01', '2027-06-14', TODAY] }),
        testHabit({ id: 2, name: 'Treinar', startDate: '2027-06-11', days: ['2027-06-12'] }),
        testHabit({ id: 3, name: 'Correr', endDate: '2027-06-04', days: [] }),
        testHabit({ id: 4, name: 'Nadar', startDate: '2027-06-20' }),
      ],
    }),
  )

  expect((await screen.findAllByRole('listitem')).map((item) => item.textContent)).toEqual([
    'Ler3 de 15',
    'Treinar1 de 5',
    'Correr0 de 4',
    'Nadarcomeça 20 jun',
  ])
})

test('o quadro separa dia feito, dia sem fazer e dia que não valia', async () => {
  openMonth(testMonth({ habits: [testHabit({ startDate: '2027-06-10', days: ['2027-06-12'] })] }))

  const cells = within(await screen.findByRole('listitem')).getAllByTestId('cell')

  expect(cells).toHaveLength(30)
  const kinds = cells.map((cell) => cell.getAttribute('data-kind'))
  expect(kinds.filter((kind) => kind === 'done')).toHaveLength(1)
  expect(kinds.filter((kind) => kind === 'missed')).toHaveLength(5)
  expect(kinds[11]).toBe('done')
  expect(kinds[8]).toBe('off')
  expect(kinds[15]).toBe('off')
})

test('humor e sono aparecem com a média das horas', async () => {
  openMonth(
    testMonth({
      days: [
        { day: '2027-06-01', mood: 4, sleepHours: 7 },
        { day: '2027-06-02', mood: 5, sleepHours: 7.5 },
        { day: '2027-06-04', mood: 2, sleepHours: null },
      ],
    }),
  )

  expect(await screen.findByText('média de 7,3 h')).toBeTruthy()
  expect(screen.getAllByTestId('mood')).toHaveLength(3)
  expect(screen.getAllByTestId('sleep')).toHaveLength(2)
})

test('sem humor nem sono, diz que não há registro', async () => {
  openMonth(testMonth())

  expect(await screen.findAllByText('sem registro')).toHaveLength(2)
})

test('começa em hoje e os botões andam um dia por vez, sem passar de hoje', async () => {
  const user = openMonth(testMonth({ habits: [testHabit({ days: ['2027-06-14'] })] }))
  expect(await summary()).toContain('Terça, 15 de junho')
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Próximo dia' }).disabled).toBe(true)

  await user.click(screen.getByRole('button', { name: 'Dia anterior' }))

  expect(await summary()).toContain('Segunda, 14 de junho')
  expect(await summary()).toContain('Fez: Ler.')
  expect(screen.getByRole('link', { name: 'Corrigir este dia' }).getAttribute('href')).toBe('/mes/dia/2027-06-14')
})

test('tocar no quadro escolhe o dia da coluna, e o futuro vira hoje', async () => {
  openMonth(testMonth())
  const chart = await screen.findByTestId('chart')
  // No computador, os nomes ficam ao lado: quem diz onde começa cada dia é a régua.
  vi.spyOn(screen.getByTestId('axis'), 'getBoundingClientRect').mockReturnValue({ left: 20, width: 300 } as DOMRect)

  fireEvent.click(chart, { clientX: 20 + 115 })
  expect(await summary()).toContain('Sábado, 12 de junho')

  fireEvent.click(chart, { clientX: 5 })
  expect(await summary()).toContain('Sábado, 12 de junho')

  fireEvent.click(chart, { clientX: 20 + 299 })
  expect(await summary()).toContain('Terça, 15 de junho')
})

test('um mês passado abre no primeiro dia e deixa ir ao seguinte', async () => {
  const user = openMonth(testMonth(), '/mes/2027-05')
  expect(await screen.findByRole('heading', { name: 'Maio de 2027' })).toBeTruthy()
  expect(await summary()).toContain('Sábado, 1º de maio')
  expect(screen.getByRole('link', { name: 'Mês anterior' }).getAttribute('href')).toBe('/mes/2027-04')

  requestMock.mockResolvedValueOnce(testMonth())
  await user.click(screen.getByRole('link', { name: 'Próximo mês' }))

  expect(await screen.findByRole('heading', { name: 'Junho de 2027' })).toBeTruthy()
  expect(await summary()).toContain('Terça, 15 de junho')
  expect(screen.queryByRole('link', { name: 'Próximo mês' })).toBeNull()
})

test('ao voltar de um dia, o mês continua nele', async () => {
  openMonth(testMonth(), { pathname: '/mes/2027-06', state: { day: '2027-06-03' } })

  expect(await summary()).toContain('Quinta, 3 de junho')
})

test('o que acabou de ser marcado já conta, mesmo com o envio em andamento', async () => {
  let finish!: (value: undefined) => void
  requestMock.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
  void save('/api/habits/1/days/2027-06-15', { method: 'PUT' })
  openMonth(testMonth())
  await act(async () => {})
  expect(requestMock).toHaveBeenCalledTimes(1)

  await act(async () => finish(undefined))

  expect(await screen.findByRole('listitem')).toBeTruthy()
})

test('se o mês não carregar, dá para tentar de novo', async () => {
  requestMock.mockRejectedValueOnce(new ApiError(0, 'Sem conexão.'))
  const user = openMonth(testMonth())
  await screen.findByRole('alert')

  await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))

  expect(await screen.findByRole('listitem')).toBeTruthy()
})
