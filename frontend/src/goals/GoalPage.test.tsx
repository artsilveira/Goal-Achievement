import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { ApiError, request } from '../api.ts'
import { benchPress, testGoal } from '../testGoals.ts'
import type { Goal } from '../types.ts'
import { GoalPage } from './GoalPage.tsx'

vi.mock('../api.ts', async (original) => ({ ...(await original()), request: vi.fn() }))

const requestMock = vi.mocked(request)

afterEach(() => {
  vi.resetAllMocks()
})

function openGoal(goal: Goal) {
  requestMock.mockResolvedValueOnce(goal)
  render(
    <MemoryRouter initialEntries={['/metas/1']}>
      <Routes>
        <Route path="/metas/:goalId" element={<GoalPage />} />
        <Route path="/metas/:goalId/medidas/:measureId" element={<GoalPage />} />
      </Routes>
    </MemoryRouter>,
  )
  return userEvent.setup()
}

const afterEntry = benchPress({
  pace: { current: 34 },
  entries: [
    { date: '2027-06-12', value: 33, note: null },
    { date: '2027-06-15', value: 34, note: null },
  ],
}).goal

test('registrar troca a frase do dia a dia pela resposta ao registro', async () => {
  const user = openGoal(benchPress().goal)
  expect(await screen.findByText('1,5 kg atrás do ritmo.')).toBeTruthy()
  requestMock.mockResolvedValueOnce({
    goal: afterEntry,
    change: { kind: 'IMPROVED', amount: 1, previousCurrent: 33, previousSituation: 'BEHIND' },
  })

  await user.click(screen.getByRole('button', { name: 'Registrar' }))
  await user.click(screen.getByRole('button', { name: 'Aumentar 1' }))
  await user.click(screen.getByRole('button', { name: 'Registrar' }))

  expect(await screen.findByText('Subiu 1 kg.')).toBeTruthy()
  expect(screen.getByRole('heading', { name: '34 kg. Faltam 6 até dezembro.' })).toBeTruthy()
  expect(screen.getByRole('row', { name: /hoje 34 kg/ })).toBeTruthy()
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Registrar' }))
})

test('registro de um dia passado mostra a frase do dia a dia', async () => {
  const user = openGoal(benchPress().goal)
  await user.click(await screen.findByRole('button', { name: 'Registrar' }))
  requestMock.mockResolvedValueOnce({ goal: afterEntry, change: null })

  await user.click(screen.getByRole('button', { name: 'Registrar' }))

  expect(await screen.findByText('0,5 kg atrás do ritmo.')).toBeTruthy()
})

test('mostra os 3 últimos registros, e todos a pedido', async () => {
  const entries = ['2027-02-01', '2027-03-01', '2027-04-14', '2027-06-12'].map((date, index) => ({
    date,
    value: 30 + index,
    note: null,
  }))
  const user = openGoal(benchPress({ entries }).goal)
  await screen.findByText('12 jun')
  expect(screen.getByText('1º mar')).toBeTruthy()
  expect(screen.queryByText('1º fev')).toBeNull()

  await user.click(screen.getByRole('button', { name: 'Ver todos os 4 registros' }))

  expect(screen.getByText('1º fev')).toBeTruthy()
})

test('com várias medidas, cada uma abre a própria tela', async () => {
  const user = openGoal(testGoal([{ name: 'Vocabulário' }, { name: 'Gramática', pace: { current: 32 } }]))
  expect(await screen.findByRole('heading', { name: 'Gramática está segurando esta meta.' })).toBeTruthy()

  await user.click(screen.getByRole('link', { name: /Gramática/ }))

  expect(screen.getByRole('heading', { name: '32 kg. Faltam 8 até dezembro.' })).toBeTruthy()
  expect(requestMock).toHaveBeenCalledOnce()

  await user.click(screen.getByRole('link', { name: 'Todas as medidas' }))
  expect(screen.getByRole('link', { name: /Vocabulário/ })).toBeTruthy()
})

test('a linha de hoje só aparece nos gráficos pequenos durante a meta', async () => {
  const todayLine = '[data-testid=today]'
  openGoal(testGoal([{}, {}]))
  await screen.findAllByRole('link')
  expect(document.querySelectorAll(todayLine)).toHaveLength(2)
  cleanup()

  openGoal(testGoal([{}, {}], { today: '2026-12-18', situation: 'NOT_STARTED' }))
  await screen.findAllByRole('link')
  expect(document.querySelectorAll(todayLine)).toHaveLength(0)
})

test('antes de começar, não dá para registrar', async () => {
  openGoal(
    benchPress(
      { entries: [], pace: { current: 30, situation: 'NOT_STARTED' } },
      { startDate: '2027-07-01', situation: 'NOT_STARTED' },
    ).goal,
  )

  expect(await screen.findByText('Começa em 1º de julho.')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Registrar' })).toBeNull()
})

test('falha ao abrir pode ser tentada de novo', async () => {
  requestMock.mockRejectedValueOnce(new ApiError(0, 'Sem conexão. Confira a internet e tente de novo.'))
  const user = openGoal(benchPress().goal)
  expect((await screen.findByRole('alert')).textContent).toContain('Sem conexão.')

  await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))

  expect(await screen.findByText('1,5 kg atrás do ritmo.')).toBeTruthy()
})
