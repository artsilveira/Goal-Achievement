import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { ApiError, request } from '../api.ts'
import { benchPress } from '../testGoals.ts'
import { testHabit } from '../testHabits.ts'
import type { Habit } from '../types.ts'
import { HabitsPage } from './HabitsPage.tsx'

vi.mock('../api.ts', async (original) => ({ ...(await original()), request: vi.fn() }))

const requestMock = vi.mocked(request)

afterEach(() => {
  vi.resetAllMocks()
  vi.useRealTimers()
})

function openHabits(...habits: Habit[]) {
  requestMock.mockResolvedValueOnce(habits)
  render(
    <MemoryRouter>
      <Routes>
        <Route element={<Outlet context={{ goals: [benchPress({}, { name: '12 livros' }).goal] }} />}>
          <Route path="/" element={<HabitsPage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
  return userEvent.setup()
}

test('cada hábito mostra a meta, a frequência e o quadro de 6 meses', async () => {
  openHabits(testHabit({ goalId: 1, days: ['2027-03-01', '2027-06-10', '2027-06-15'] }))
  const reading = within(await screen.findByRole('region', { name: 'Ler' }))

  expect(reading.getByText('para 12 livros')).toBeTruthy()
  expect(reading.getByText('Feito hoje.')).toBeTruthy()
  expect(reading.getByRole('img', { name: 'Últimos 6 meses: 3 dias feitos.' })).toBeTruthy()
  expect(reading.getByRole('link', { name: 'Editar Ler' }).getAttribute('href')).toBe('/hoje/habitos/1')
})

test('os que pararam ficam no fim, sem o quadro', async () => {
  openHabits(testHabit({ endDate: '2027-06-01' }), testHabit({ id: 2, name: 'Treinar' }))

  const names = (await screen.findAllByRole('region')).map((region) => region.getAttribute('aria-labelledby'))

  expect(names).toEqual(['habit-2', 'habit-1'])
  expect(screen.getByText('Parou em 1º de junho.')).toBeTruthy()
  expect(screen.getAllByRole('img')).toHaveLength(1)
})

test('sem hábitos, convida a criar um', async () => {
  openHabits()

  expect((await screen.findByRole('link', { name: 'Criar hábito' })).getAttribute('href')).toBe('/hoje/habitos/novo')
})

test('na virada do dia, voltar ao app busca de novo', async () => {
  openHabits(testHabit({ days: ['2027-06-15'] }))
  await screen.findByText('Feito hoje.')
  vi.useFakeTimers({ now: new Date('2027-06-16T12:00:00Z'), toFake: ['Date'] })
  requestMock.mockResolvedValueOnce([testHabit({ days: ['2027-06-15'], today: '2027-06-16' })])

  await act(async () => fireEvent(document, new Event('visibilitychange')))

  expect(await screen.findByText('Hoje ainda não.')).toBeTruthy()
})

test('se a lista não carregar, dá para tentar de novo', async () => {
  requestMock.mockRejectedValueOnce(new ApiError(0, 'Sem conexão.'))
  const user = openHabits(testHabit())
  await screen.findByRole('alert')

  await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))

  expect(await screen.findByRole('region', { name: 'Ler' })).toBeTruthy()
})
