import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { ApiError, request } from '../api.ts'
import { benchPress, stepGoal } from '../testGoals.ts'
import type { Goal, GoalSummary } from '../types.ts'
import { EditGoalPage } from './EditGoalPage.tsx'
import { GoalPage } from './GoalPage.tsx'
import { GoalsLayout } from './GoalsLayout.tsx'
import { GoalsPage } from './GoalsPage.tsx'
import { YearPage } from './YearPage.tsx'

vi.mock('../api.ts', async (original) => ({ ...(await original()), request: vi.fn() }))

const requestMock = vi.mocked(request)

afterEach(() => {
  vi.resetAllMocks()
  vi.useRealTimers()
})

function openApp(goals: GoalSummary[]) {
  requestMock.mockResolvedValueOnce(goals)
  render(
    <MemoryRouter initialEntries={['/metas/ano']}>
      <Routes>
        <Route element={<GoalsLayout onLeave={vi.fn()} />}>
          <Route path="/metas" element={<GoalsPage />} />
          <Route path="/metas/ano" element={<YearPage />} />
          <Route path="/metas/:goalId" element={<GoalPage />} />
          <Route path="/metas/:goalId/editar" element={<EditGoalPage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
  return userEvent.setup()
}

/** A lista de metas busca os hábitos ao abrir. */
async function openList(user: ReturnType<typeof userEvent.setup>) {
  requestMock.mockResolvedValueOnce([])
  await user.click(screen.getByRole('link', { name: 'Metas' }))
  await screen.findByRole('heading', { name: 'Suas metas' })
}

async function backToYear(user: ReturnType<typeof userEvent.setup>) {
  await openList(user)
  await user.click(screen.getByRole('link', { name: 'Ano' }))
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

  await backToYear(user)

  expect(screen.getByRole('link', { name: 'Supino: 34 kg, atrás do ritmo.' })).toBeTruthy()
  expect(requestMock.mock.calls.filter(([path]) => path === '/api/goals')).toHaveLength(1)
})

test('o ano acompanha uma meta que mudou em outro aparelho', async () => {
  const user = openApp([withValue(33)])
  requestMock.mockResolvedValueOnce(withValue(35))
  await user.click(await screen.findByRole('link', { name: /33 kg/ }))
  await screen.findByRole('heading', { name: /^35 kg/ })

  await backToYear(user)

  expect(screen.getByRole('link', { name: /^Supino: 35 kg/ })).toBeTruthy()
})

test('na virada do dia, voltar ao app anda a janela de 6 meses', async () => {
  // Em 31/12/2027 a janela começa em 1º/07/2027; em 1º/01/2028, um dia depois.
  const goalsOn = (today: string) => [
    benchPress({}, { today }).goal,
    benchPress({}, { id: 2, name: 'Corrida', today, startDate: '2027-03-01', deadline: '2027-07-01' }).goal,
  ]
  openApp(goalsOn('2027-12-31'))
  await screen.findAllByTestId('column')
  expect(screen.getAllByTestId('column')).toHaveLength(2)
  vi.useFakeTimers({ now: new Date('2028-01-01T12:00:00Z'), toFake: ['Date'] })
  requestMock.mockResolvedValueOnce(goalsOn('2028-01-01'))

  await comeBackToApp()

  expect(screen.getAllByTestId('column')).toHaveLength(1)
  expect(screen.getByRole('link', { name: /^Supino/ })).toBeTruthy()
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
  requestMock.mockResolvedValueOnce(goal)
  await user.click(await screen.findByRole('link', { name: new RegExp(`^${name}`) }))
  let failSaving!: (failure: Error) => void
  requestMock.mockReturnValueOnce(new Promise((_, reject) => (failSaving = reject)))
  for (const button of buttons) await user.click(await screen.findByRole('button', { name: button }))
  await backToYear(user)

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
  await user.click(await screen.findByRole('link', { name: /^Dev/ }))
  requestMock.mockRejectedValueOnce(new ApiError(0, 'Sem conexão. Confira a internet e tente de novo.'))

  await user.click(await screen.findByRole('button', { name: 'Concluir próxima etapa' }))

  expect((await screen.findByRole('alert')).textContent).toBe('Sem conexão. Confira a internet e tente de novo.')
  expect(screen.queryByRole('button', { name: 'Fechar' })).toBeNull()
})

/** Abre a edição do supino, toca no botão e volta à meta pela lista antes de a resposta chegar. */
async function leaveWhileSending(buttons: string[]) {
  const user = openApp([withValue(33)])
  requestMock.mockResolvedValueOnce(withValue(33))
  await user.click(await screen.findByRole('link', { name: /^Supino/ }))
  requestMock.mockResolvedValueOnce(withValue(33))
  await user.click(await screen.findByRole('link', { name: 'Editar meta' }))
  let finish!: (changed?: Goal) => void
  let fail!: (failure: Error) => void
  for (const name of buttons) {
    const button = await screen.findByRole<HTMLButtonElement>('button', { name })
    await waitFor(() => expect(button.disabled).toBe(false), { timeout: 1500 })
    if (name === buttons.at(-1)) {
      requestMock.mockReturnValueOnce(new Promise((resolve, reject) => ((finish = resolve), (fail = reject))))
    }
    await user.click(button)
  }
  await openList(user)
  requestMock.mockResolvedValueOnce(withValue(33))
  await user.click(screen.getByRole('link', { name: /^Supino/ }))
  await screen.findByRole('heading', { name: /^33 kg/ })
  return { finish, fail }
}

test('uma edição que demora aparece na meta já aberta de novo', async () => {
  const { finish } = await leaveWhileSending(['Salvar'])

  await act(async () => finish(benchPress({ targetValue: 50 }).goal))

  expect(screen.getByRole('heading', { name: '33 kg. Faltam 17 até dezembro.' })).toBeTruthy()
})

test('uma exclusão que demora fecha a meta já aberta de novo', async () => {
  const { finish } = await leaveWhileSending(['Excluir meta', 'Excluir'])
  requestMock.mockResolvedValueOnce([])

  await act(async () => finish())

  expect(screen.queryByRole('heading', { name: /^33 kg/ })).toBeNull()
  expect(screen.queryByRole('link', { name: /^Supino/ })).toBeNull()
  expect(screen.getByRole('link', { name: 'Metas' }).getAttribute('aria-current')).toBe('page')
})

test('se a edição falha depois de sair da tela, o aviso aparece no topo', async () => {
  const { fail } = await leaveWhileSending(['Salvar'])

  await act(async () => fail(new ApiError(0, 'Sem conexão.')))

  expect(screen.getByRole('alert').textContent).toContain('A mudança em Supino não foi salva. Sem conexão.')
})
