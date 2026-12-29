import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { ApiError, request } from '../api.ts'
import type { GoalFrequency } from '../types.ts'
import { DOUBLE_TAP_PAUSE } from './Confirmation.tsx'
import { FrequencyPage } from './FrequencyPage.tsx'

vi.mock('../api.ts', async (original) => ({ ...(await original()), request: vi.fn() }))

const requestMock = vi.mocked(request)

afterEach(() => {
  vi.resetAllMocks()
  vi.useRealTimers()
})

function reading(options: Partial<GoalFrequency> = {}): GoalFrequency {
  return {
    id: 1,
    name: 'Leitura',
    startDate: '2027-01-01',
    today: '2027-06-15',
    markedDays: ['2027-06-14'],
    registeredDays: [],
    ...options,
  }
}

function openFrequency(...frequencies: GoalFrequency[]) {
  requestMock.mockResolvedValueOnce(frequencies)
  render(
    <MemoryRouter>
      <Routes>
        <Route element={<Outlet context={{}} />}>
          <Route path="/" element={<FrequencyPage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
  return userEvent.setup()
}

const day = <T extends HTMLElement>(name: string) => screen.findByRole<T>('button', { name })
const isPressed = (button: HTMLElement) => button.getAttribute('aria-pressed') === 'true'
const pauseAfterTap = () => act(() => new Promise((resolve) => setTimeout(resolve, DOUBLE_TAP_PAUSE + 50)))

test('um toque em hoje marca o dia, e outro desmarca', async () => {
  const user = openFrequency(reading())
  const today = await day('terça-feira, 15 de junho')
  expect(isPressed(today)).toBe(false)
  expect(screen.getByText('Hoje ainda não.')).toBeTruthy()

  requestMock.mockResolvedValueOnce(undefined)
  await user.click(today)

  expect(requestMock).toHaveBeenLastCalledWith('/api/goals/1/marked-days/2027-06-15', { method: 'PUT' })
  expect(await screen.findByText('Feito hoje.')).toBeTruthy()
  expect(isPressed(today)).toBe(true)

  await pauseAfterTap()
  requestMock.mockResolvedValueOnce(undefined)
  await user.click(today)

  expect(requestMock).toHaveBeenLastCalledWith('/api/goals/1/marked-days/2027-06-15', { method: 'DELETE' })
  expect(await screen.findByText('Hoje ainda não.')).toBeTruthy()
})

test('um toque duplo não marca e desmarca', async () => {
  const user = openFrequency(reading())
  const today = await day('terça-feira, 15 de junho')
  requestMock.mockResolvedValue(undefined)

  await user.dblClick(today)

  expect(await screen.findByText('Feito hoje.')).toBeTruthy()
  expect(requestMock).toHaveBeenCalledTimes(2)
})

test('marcar um dia não mexe nas outras metas', async () => {
  const user = openFrequency(reading(), reading({ id: 2, name: 'Inglês' }))
  const english = within(await screen.findByRole('region', { name: 'Inglês' }))
  requestMock.mockResolvedValueOnce(undefined)

  await user.click(english.getByRole('button', { name: 'terça-feira, 15 de junho' }))

  expect(await english.findByText('Feito hoje.')).toBeTruthy()
  expect(within(screen.getByRole('region', { name: 'Leitura' })).getByText('Hoje ainda não.')).toBeTruthy()
})

test('se não salvar, o dia continua como estava e o erro aparece', async () => {
  const user = openFrequency(reading())
  const today = await day('terça-feira, 15 de junho')
  requestMock.mockRejectedValueOnce(new ApiError(0, 'Sem conexão.'))

  await user.click(today)

  expect((await screen.findByRole('alert')).textContent).toBe('Sem conexão.')
  expect(isPressed(today)).toBe(false)
})

test('dia com registro já vem feito e só muda na tela da meta', async () => {
  const user = openFrequency(reading({ registeredDays: ['2027-06-13'] }))
  const sunday = await day('domingo, 13 de junho')
  expect(isPressed(sunday)).toBe(true)

  await user.click(sunday)

  expect(screen.getByText(/já conta pelo que você registrou/)).toBeTruthy()
  expect(requestMock).toHaveBeenCalledTimes(1)
})

test('dias antes do início da meta não aceitam toque', async () => {
  openFrequency(reading({ startDate: '2027-06-14' }))

  expect((await day<HTMLButtonElement>('domingo, 13 de junho')).disabled).toBe(true)
  expect((await day<HTMLButtonElement>('segunda-feira, 14 de junho')).disabled).toBe(false)
})

test('o quadro diz em palavras quantos dias foram feitos', async () => {
  openFrequency(reading({ markedDays: ['2027-03-01', '2027-06-14'], registeredDays: ['2027-06-14', '2027-06-10'] }))

  expect(await screen.findByRole('img', { name: 'Últimos 6 meses: 3 dias feitos.' })).toBeTruthy()
})

test('sem metas em andamento, convida a criar uma', async () => {
  openFrequency()

  expect(await screen.findByText('Nenhuma meta em andamento.')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Criar meta' })).toBeTruthy()
})

test('se a lista não carregar, dá para tentar de novo', async () => {
  requestMock.mockRejectedValueOnce(new ApiError(0, 'Sem conexão.'))
  const user = openFrequency(reading())
  await screen.findByRole('alert')

  await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))

  expect(await screen.findByRole('region', { name: 'Leitura' })).toBeTruthy()
})

test('na virada do dia, busca a lista de novo', async () => {
  openFrequency(reading())
  await screen.findByRole('region', { name: 'Leitura' })
  requestMock.mockResolvedValueOnce([reading({ today: '2027-06-16' })])

  await act(async () => {})
  await act(async () => fireEvent(document, new Event('visibilitychange')))

  expect(await day('quarta-feira, 16 de junho')).toBeTruthy()
})
