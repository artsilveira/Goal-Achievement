import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ApiError, request } from '../api.ts'
import { DOUBLE_TAP_PAUSE } from '../goals/Confirmation.tsx'
import { benchPress, stepGoal, testGoal } from '../testGoals.ts'
import { testHabit, testMonth, TODAY } from '../testHabits.ts'
import type { GoalSummary, Month } from '../types.ts'
import { DayPage } from './DayPage.tsx'
import { load } from './requests.ts'

vi.mock('../api.ts', async (original) => ({ ...(await original()), request: vi.fn() }))

const requestMock = vi.mocked(request)
const reportFailure = vi.fn()

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(`${TODAY}T12:00:00Z`), toFake: ['Date'] })
})

afterEach(() => {
  vi.resetAllMocks()
  vi.useRealTimers()
})

/** Aceita dois meses quando os dias anteriores começam no mês passado: ele vem primeiro. */
function openDay(months: Month | Month[], { path = '/hoje', goals = [] as GoalSummary[] } = {}) {
  for (const month of [months].flat()) requestMock.mockResolvedValueOnce(month)
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<Outlet context={{ goals, reportFailure }} />}>
          <Route path="/hoje" element={<DayPage />} />
          <Route path="/mes/dia/:day" element={<DayPage />} />
          <Route path="/mes/:month" element={<p>Tela Mês</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
  return userEvent.setup()
}

const button = (name: string | RegExp) => screen.findByRole('button', { name })
const kindsOf = (cells: HTMLElement[]) => cells.map((cell) => cell.getAttribute('data-kind'))
const isPressed = (element: HTMLElement) => element.getAttribute('aria-pressed') === 'true'
const pauseAfterTap = () => act(() => new Promise((resolve) => setTimeout(resolve, DOUBLE_TAP_PAUSE + 50)))

test('um toque marca o hábito, e outro desmarca', async () => {
  const user = openDay(testMonth())
  const reading = await button('Ler')
  expect(requestMock).toHaveBeenCalledWith('/api/months/2027-06')
  expect(isPressed(reading)).toBe(false)

  requestMock.mockResolvedValueOnce(undefined)
  await user.click(reading)
  expect(requestMock).toHaveBeenLastCalledWith('/api/habits/1/days/2027-06-15', { method: 'PUT' })
  expect(isPressed(reading)).toBe(true)

  await pauseAfterTap()
  requestMock.mockResolvedValueOnce(undefined)
  await user.click(reading)
  expect(requestMock).toHaveBeenLastCalledWith('/api/habits/1/days/2027-06-15', { method: 'DELETE' })
  expect(isPressed(reading)).toBe(false)
})

test('um toque duplo não marca e desmarca', async () => {
  const user = openDay(testMonth())
  const reading = await button('Ler')
  requestMock.mockResolvedValue(undefined)

  await user.dblClick(reading)

  expect(isPressed(reading)).toBe(true)
  expect(requestMock).toHaveBeenCalledTimes(2)
})

test('se não salvar, o hábito continua como estava e o erro aparece', async () => {
  const user = openDay(testMonth())
  requestMock.mockRejectedValueOnce(new ApiError(0, 'Sem conexão.'))

  await user.click(await button('Ler'))

  expect((await screen.findByRole('alert')).textContent).toBe('Sem conexão.')
  expect(isPressed(await button('Ler'))).toBe(false)
})

test('cada hábito mostra a meta a que serve, e só os do dia aparecem', async () => {
  openDay(
    testMonth({
      habits: [
        testHabit({ goalId: 1 }),
        testHabit({ id: 2, name: 'Parou ontem', endDate: '2027-06-14' }),
        testHabit({ id: 3, name: 'Começa amanhã', startDate: '2027-06-16' }),
        testHabit({ id: 4, name: 'Último dia', endDate: TODAY }),
      ],
    }),
    { goals: [benchPress({}, { name: '12 livros' }).goal] },
  )

  expect(await button('Ler para 12 livros')).toBeTruthy()
  expect(await button('Último dia')).toBeTruthy()
  expect(screen.queryByRole('button', { name: /Parou|Começa/ })).toBeNull()
})

test('cada hábito mostra os 14 dias anteriores', async () => {
  openDay(testMonth({ habits: [testHabit({ startDate: '2027-06-03', days: ['2027-06-03', '2027-06-14', TODAY] })] }))
  await button('Ler')

  const kinds = kindsOf(screen.getAllByTestId('past-habit'))
  expect(kinds).toHaveLength(14)
  expect(kinds.slice(0, 4)).toEqual(['off', 'off', 'done', 'missed'])
  expect(kinds.at(-1)).toBe('done')
})

test('sono e humor dos dias anteriores aparecem só onde há registro', async () => {
  openDay(
    testMonth({
      days: [
        { day: '2027-06-13', mood: 2, sleepHours: null },
        { day: '2027-06-14', mood: 5, sleepHours: 6 },
        { day: TODAY, mood: 3, sleepHours: 8 },
      ],
    }),
  )
  await button('Ler')

  expect(screen.getAllByTestId('past-sleep').map((bar) => bar.style.height)).toEqual(['50%'])
  expect(screen.getAllByTestId('past-mood')).toHaveLength(2)
})

test('no começo do mês, os dias anteriores vêm também do mês passado', async () => {
  openDay(
    [
      testMonth({
        habits: [testHabit({ days: ['2027-05-31'] }), testHabit({ id: 2, name: 'Parou', endDate: '2027-05-31' })],
        days: [{ day: '2027-05-31', mood: 4, sleepHours: 7 }],
      }),
      testMonth({ habits: [testHabit({ days: ['2027-06-01'] })] }),
    ],
    { path: '/mes/dia/2027-06-02' },
  )
  await button('Ler')

  expect(requestMock.mock.calls.map(([path]) => path)).toEqual(['/api/months/2027-05', '/api/months/2027-06'])
  expect(kindsOf(screen.getAllByTestId('past-habit')).slice(-3)).toEqual(['missed', 'done', 'done'])
  expect(screen.getAllByTestId('past-mood')).toHaveLength(1)
})

test('tocar em uma data abre aquele dia para corrigir', async () => {
  openDay(testMonth())

  const yesterday = await screen.findByRole('link', { name: 'Segunda, 14 de junho' })

  expect(yesterday.getAttribute('href')).toBe('/mes/dia/2027-06-14')
})

test('a coluna do dia conta os hábitos feitos', async () => {
  const user = openDay(testMonth({ habits: [testHabit({ days: [TODAY] }), testHabit({ id: 2, name: 'Treinar' })] }))
  expect(await screen.findByText('1 de 2')).toBeTruthy()

  requestMock.mockResolvedValueOnce(undefined)
  await user.click(await button('Treinar'))

  expect(screen.getByText('2 de 2')).toBeTruthy()
})

test('sem hábitos, convida a criar um', async () => {
  openDay(testMonth({ habits: [] }))

  expect((await screen.findByRole('link', { name: 'Criar hábito' })).getAttribute('href')).toBe('/hoje/habitos/novo')
})

test('tocar em um rosto registra o humor, e tocar de novo limpa', async () => {
  const user = openDay(testMonth())
  const good = await button('Bem')
  requestMock.mockResolvedValueOnce(undefined)
  await user.click(good)
  expect(requestMock).toHaveBeenLastCalledWith('/api/days/2027-06-15/mood', { method: 'PUT', json: { level: 4 } })
  expect(isPressed(good)).toBe(true)

  await pauseAfterTap()
  requestMock.mockResolvedValueOnce(undefined)
  await user.click(good)
  expect(requestMock).toHaveBeenLastCalledWith('/api/days/2027-06-15/mood', { method: 'PUT', json: { level: null } })
  expect(isPressed(good)).toBe(false)
})

test('o sono começa em 8 horas e muda de meia em meia', async () => {
  const user = openDay(testMonth())
  requestMock.mockResolvedValue(undefined)

  await user.click(await button('Meia hora a mais'))
  expect(screen.getByText('8 h')).toBeTruthy()
  await user.click(await button('Meia hora a menos'))
  expect(screen.getByText('7 h 30')).toBeTruthy()
  expect(requestMock).toHaveBeenLastCalledWith('/api/days/2027-06-15/sleep', { method: 'PUT', json: { hours: 7.5 } })

  await user.click(await button('Apagar'))
  expect(requestMock).toHaveBeenLastCalledWith('/api/days/2027-06-15/sleep', { method: 'PUT', json: { hours: null } })
  expect(screen.queryByText('7 h 30')).toBeNull()
})

test('toques seguidos no sono enviam um por vez, e o último vale', async () => {
  const user = openDay(testMonth({ days: [{ day: TODAY, mood: null, sleepHours: 8 }] }))
  const less = await button('Meia hora a menos')
  let finishFirst!: (value: undefined) => void
  requestMock.mockReturnValueOnce(new Promise((resolve) => (finishFirst = resolve)))
  await user.click(less)
  await user.click(less)
  await user.click(less)
  expect(screen.getByText('6 h 30')).toBeTruthy()
  expect(requestMock).toHaveBeenCalledTimes(2)

  requestMock.mockResolvedValueOnce(undefined)
  await act(async () => finishFirst(undefined))

  await waitFor(() => expect(requestMock).toHaveBeenCalledTimes(3))
  expect(requestMock).toHaveBeenLastCalledWith('/api/days/2027-06-15/sleep', { method: 'PUT', json: { hours: 6.5 } })
})

test('quem abre outra tela logo depois dos toques vê o último valor do sono', async () => {
  const user = openDay(testMonth({ days: [{ day: TODAY, mood: null, sleepHours: 8 }] }))
  const less = await button('Meia hora a menos')
  const finish: ((value: undefined) => void)[] = []
  requestMock.mockImplementation(() => new Promise((resolve) => finish.push(resolve)))
  await user.click(less)
  await user.click(less)

  void load('/api/months/2027-06')
  await act(async () => finish[0](undefined))

  expect(requestMock).toHaveBeenLastCalledWith('/api/days/2027-06-15/sleep', { method: 'PUT', json: { hours: 7 } })
  await act(async () => finish[1](undefined))
  expect(requestMock).toHaveBeenLastCalledWith('/api/months/2027-06')
})

test('se o sono não salvar, volta ao que estava salvo', async () => {
  const user = openDay(testMonth({ days: [{ day: TODAY, mood: null, sleepHours: 8 }] }))
  requestMock.mockRejectedValueOnce(new ApiError(0, 'Sem conexão.'))

  await user.click(await button('Meia hora a menos'))

  expect((await screen.findByRole('alert')).textContent).toBe('Sem conexão.')
  expect(screen.getByText('8 h')).toBeTruthy()
})

test.each([
  [0, 'Meia hora a menos'],
  [24, 'Meia hora a mais'],
])('com %s horas de sono, não passa do limite', async (sleepHours, name) => {
  const user = openDay(testMonth({ days: [{ day: TODAY, mood: null, sleepHours }] }))

  await user.click(await button(name))

  expect(requestMock).toHaveBeenCalledTimes(1)
})

test('hoje mostra como estão as metas e leva a registrar', async () => {
  openDay(testMonth(), { goals: [benchPress().goal, stepGoal(6)] })

  expect(await screen.findByRole('heading', { name: 'Supino está 8 semanas atrás do ritmo' })).toBeTruthy()
  expect(screen.getByText(/A outra meta está no ritmo\.$/)).toBeTruthy()
  // Só a mais atrasada ganha barra; a lista completa fica em Metas.
  expect(screen.getAllByTestId('fill')).toHaveLength(1)
  expect(screen.getByRole('link', { name: 'Registrar progresso' }).getAttribute('href')).toBe('/registrar')
})

test('com tudo no ritmo, não há barra de atraso', async () => {
  openDay(testMonth(), { goals: [stepGoal(6)] })

  expect(await screen.findByRole('heading', { name: 'Tudo no ritmo' })).toBeTruthy()
  expect(screen.queryByTestId('fill')).toBeNull()
})

const english = testGoal([{ name: 'Gramática' }, { name: 'Vocabulário' }], { id: 2, name: 'Inglês' })
const upcoming = benchPress({}, { id: 3, startDate: '2027-09-01', situation: 'NOT_STARTED' }).goal

test.each([
  ['pergunta o que registrar quando há mais de uma opção', [benchPress().goal, english], '/registrar'],
  ['também pergunta com uma meta só de várias medidas', [english], '/registrar'],
  ['vai direto quando só há uma opção', [benchPress().goal, upcoming], '/metas/1/medidas/1'],
  ['vai direto à meta de etapas', [stepGoal(6)], '/metas/3'],
  ['conta a meta de etapas como opção', [stepGoal(6), benchPress().goal], '/registrar'],
  ['some antes de qualquer meta começar', [upcoming], undefined],
])('registrar progresso %s', async (_, goals, href) => {
  openDay(testMonth(), { goals })
  await button('Ler')

  expect(screen.queryByRole('link', { name: 'Registrar progresso' })?.getAttribute('href')).toBe(href)
})

test('sem metas, oferece criar uma', async () => {
  openDay(testMonth())

  expect((await screen.findByRole('link', { name: 'Criar meta' })).getAttribute('href')).toBe('/metas/nova')
})

test('um dia passado pode ser corrigido e não fala de metas', async () => {
  const user = openDay(testMonth({ habits: [testHabit({ days: ['2027-05-31'] })] }), {
    path: '/mes/dia/2027-05-31',
    goals: [benchPress().goal],
  })
  expect(await screen.findByRole('heading', { name: 'Segunda, 31 de maio' })).toBeTruthy()
  expect(requestMock).toHaveBeenCalledWith('/api/months/2027-05')
  expect(isPressed(await button('Ler'))).toBe(true)
  expect(screen.queryByRole('link', { name: 'Registrar progresso' })).toBeNull()

  await user.click(screen.getByRole('link', { name: 'Voltar ao mês' }))

  expect(screen.getByText('Tela Mês')).toBeTruthy()
})

test('na virada do dia, a tela passa para o dia novo', async () => {
  openDay(testMonth())
  expect(await screen.findByRole('heading', { name: 'Terça, 15 de junho' })).toBeTruthy()
  vi.setSystemTime(new Date('2027-07-01T12:00:00Z'))
  requestMock.mockResolvedValueOnce(testMonth()).mockResolvedValueOnce(testMonth())

  await act(async () => {})
  await act(async () => fireEvent(document, new Event('visibilitychange')))

  expect(await screen.findByRole('heading', { name: 'Quinta, 1º de julho' })).toBeTruthy()
  expect(requestMock).toHaveBeenLastCalledWith('/api/months/2027-07')
})

test('se o dia não carregar, dá para tentar de novo', async () => {
  requestMock.mockRejectedValueOnce(new ApiError(0, 'Sem conexão.'))
  const user = openDay(testMonth())
  await screen.findByRole('alert')

  await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))

  expect(await button('Ler')).toBeTruthy()
})
