import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ApiError, request } from '../api.ts'
import { benchPress, stepGoal } from '../testGoals.ts'
import type { Goal, GoalSummary } from '../types.ts'
import { GoalPage } from './GoalPage.tsx'
import { GoalsLayout } from './GoalsLayout.tsx'
import { YearPage } from './YearPage.tsx'

vi.mock('../api.ts', async (original) => ({ ...(await original()), request: vi.fn() }))

const requestMock = vi.mocked(request)

beforeEach(() => {
  // O jsdom não tem scrollIntoView.
  Element.prototype.scrollIntoView = vi.fn()
})

afterEach(() => {
  vi.resetAllMocks()
  vi.useRealTimers()
})

function openApp(goals: GoalSummary[]) {
  requestMock.mockResolvedValueOnce(goals)
  render(
    <MemoryRouter initialEntries={['/metas']}>
      <Routes>
        <Route path="/metas" element={<GoalsLayout onLeave={vi.fn()} />}>
          <Route index element={<YearPage />} />
          <Route path=":goalId" element={<GoalPage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
  return userEvent.setup()
}

async function comeBackToApp() {
  // Com a máquina ocupada, a lista pode aparecer antes de o React ligar o ouvinte do evento.
  await act(async () => {})
  await act(async () => fireEvent(document, new Event('visibilitychange')))
}

const withValue = (current: number) => benchPress({ pace: { current } }).goal

test('depois de registrar, a coluna do ano já está atualizada, sem buscar a lista de novo', async () => {
  const user = openApp([withValue(33)])
  requestMock.mockResolvedValueOnce(withValue(33))
  await user.click(await screen.findByRole('link', { name: 'Supino: 33 kg, atrás do ritmo.' }))
  await user.click(await screen.findByRole('button', { name: 'Registrar' }))
  requestMock.mockResolvedValueOnce({ goal: withValue(34), change: null })
  await user.click(screen.getByRole('button', { name: 'Registrar' }))
  await screen.findByRole('heading', { name: '34 kg. Faltam 6 até dezembro.' })

  await user.click(screen.getByRole('link', { name: 'Ano' }))

  expect(screen.getByRole('link', { name: 'Supino: 34 kg, atrás do ritmo.' })).toBeTruthy()
  expect(requestMock).toHaveBeenCalledTimes(3)
})

test('o ano acompanha uma meta que mudou em outro aparelho', async () => {
  const user = openApp([withValue(33)])
  requestMock.mockResolvedValueOnce(withValue(35))
  await user.click(await screen.findByRole('link', { name: /33 kg/ }))
  await screen.findByRole('heading', { name: /^35 kg/ })

  await user.click(screen.getByRole('link', { name: 'Ano' }))

  expect(screen.getByRole('link', { name: /^Supino: 35 kg/ })).toBeTruthy()
})

test('na virada do ano, voltar ao app mostra o ano novo', async () => {
  const goalsOn = (today: string) => [
    benchPress({}, { today }).goal,
    benchPress({}, { id: 2, name: 'Corrida', today, startDate: '2027-07-01', deadline: '2028-06-30' }).goal,
  ]
  openApp(goalsOn('2027-12-31'))
  await screen.findByText('até 2028')
  expect(screen.getAllByTestId('column')).toHaveLength(2)
  vi.useFakeTimers({ now: new Date('2028-01-01T12:00:00Z'), toFake: ['Date'] })
  requestMock.mockResolvedValueOnce(goalsOn('2028-01-01'))

  await comeBackToApp()

  expect(screen.getAllByTestId('column')).toHaveLength(1)
  expect(screen.queryByText('até 2028')).toBeNull()
  expect(screen.getByRole('link', { name: 'Supino' })).toBeTruthy()
})

test('se só a primeira meta já é de hoje, voltar ao app ainda atualiza as outras', async () => {
  vi.useFakeTimers({ now: new Date('2027-06-16T12:00:00Z'), toFake: ['Date'] })
  const runningOn = (today: string) => benchPress({}, { id: 2, name: 'Corrida', today }).goal
  openApp([benchPress({}, { today: '2027-06-16' }).goal, runningOn('2027-06-15')])
  await screen.findAllByTestId('column')
  requestMock.mockResolvedValueOnce([])

  await comeBackToApp()

  expect(requestMock).toHaveBeenCalledTimes(2)
})

test('se a lista não atualiza na virada do dia, avisa e deixa tentar de novo', async () => {
  const user = openApp([withValue(33)])
  await screen.findByRole('link', { name: /33 kg/ })
  vi.useFakeTimers({ now: new Date('2027-06-16T12:00:00Z'), toFake: ['Date'] })
  requestMock.mockRejectedValueOnce(new ApiError(0, 'Sem conexão. Confira a internet e tente de novo.'))
  await comeBackToApp()
  expect(screen.getByRole('alert').textContent).toContain('Sem conexão.')
  expect(screen.getByRole('link', { name: /33 kg/ })).toBeTruthy()

  requestMock.mockResolvedValueOnce([benchPress({ pace: { current: 35 } }, { today: '2027-06-16' }).goal])
  await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))

  expect(await screen.findByRole('link', { name: /35 kg/ })).toBeTruthy()
  expect(screen.queryByRole('alert')).toBeNull()
})

test.each([
  ['uma conclusão', 'Dev', stepGoal(6), ['Concluir próxima etapa']],
  ['um registro', 'Supino', withValue(33), ['Registrar', 'Registrar']],
])('se %s falha depois da troca de aba, o aviso aparece no topo', async (_, name, goal: Goal, buttons) => {
  const user = openApp([withValue(33), stepGoal(6)])
  const tabs = within(await screen.findByRole('navigation', { name: 'Metas' }))
  requestMock.mockResolvedValueOnce(goal)
  await user.click(tabs.getByRole('link', { name }))
  let failSaving!: (failure: Error) => void
  requestMock.mockReturnValueOnce(new Promise((_, reject) => (failSaving = reject)))
  for (const button of buttons) await user.click(await screen.findByRole('button', { name: button }))
  await user.click(tabs.getByRole('link', { name: 'Ano' }))

  await act(async () => failSaving(new ApiError(0, 'Sem conexão. Confira a internet e tente de novo.')))

  expect(screen.getByRole('alert').textContent).toContain(
    `A mudança em ${name} não foi salva. Sem conexão. Confira a internet e tente de novo.`,
  )
  await user.click(screen.getByRole('button', { name: 'Fechar' }))
  expect(screen.queryByRole('alert')).toBeNull()
})

test('sem trocar de aba, a falha aparece só na tela da meta', async () => {
  const user = openApp([stepGoal(6)])
  requestMock.mockResolvedValueOnce(stepGoal(6))
  await user.click(await screen.findByRole('link', { name: 'Dev' }))
  requestMock.mockRejectedValueOnce(new ApiError(0, 'Sem conexão. Confira a internet e tente de novo.'))

  await user.click(await screen.findByRole('button', { name: 'Concluir próxima etapa' }))

  expect((await screen.findByRole('alert')).textContent).toBe('Sem conexão. Confira a internet e tente de novo.')
  expect(screen.queryByRole('button', { name: 'Fechar' })).toBeNull()
})
