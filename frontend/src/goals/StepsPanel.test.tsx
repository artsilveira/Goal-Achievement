import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { ApiError, request } from '../api.ts'
import { stepGoal } from '../testGoals.ts'
import type { Goal } from '../types.ts'
import { StepsPanel } from './StepsPanel.tsx'

vi.mock('../api.ts', async (original) => ({ ...(await original()), request: vi.fn() }))

const requestMock = vi.mocked(request)

afterEach(() => {
  vi.resetAllMocks()
})

function Panel({ initial }: { initial: Goal }) {
  const [goal, setGoal] = useState(initial)
  return <StepsPanel goal={goal} onGoalChange={setGoal} />
}

function openSteps(goal: Goal) {
  render(<Panel initial={goal} />, { wrapper: MemoryRouter })
  return userEvent.setup()
}

const rows = () => screen.getAllByRole('listitem').map((row) => row.textContent)
const mainButton = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Concluir próxima etapa' })

test('mostra quanto já foi, e a barra tem uma parte por etapa', () => {
  openSteps(stepGoal(6))

  expect(screen.getByRole('heading', { name: '6 de 12 etapas. Faltam 6 até dezembro.' })).toBeTruthy()
  expect(screen.getByText('2 semanas adiante do ritmo.')).toBeTruthy()
  const bar = screen.getByRole('img', { name: '6 de 12 etapas concluídas' })
  const parts = within(bar).getAllByTestId('part')
  expect(parts).toHaveLength(12)
  expect(parts.filter((part) => part.className.includes('bg-good'))).toEqual(parts.slice(0, 6))
  expect(parseFloat(screen.getByTestId('today').style.left)).toBeCloseTo(45.33, 2)
})

test.each([
  ['antes do início', '2026-12-31', false],
  ['no primeiro dia', '2027-01-01', true],
  ['no último dia', '2027-12-31', true],
  ['depois do prazo', '2028-01-01', false],
])('a marca de hoje %s', (_, today, expected) => {
  openSteps(stepGoal(6, {}, { today }))

  expect(screen.queryByTestId('today') !== null).toBe(expected)
})

test('as próximas vêm primeiro, e as concluídas depois, da mais recente para a mais antiga', async () => {
  const user = openSteps(stepGoal(6))

  expect(rows()).toEqual([
    'Etapa 7próxima',
    'Etapa 8Concluir',
    'Etapa 9Concluir',
    'Etapa 10Concluir',
    'Etapa 11Concluir',
    'Etapa 12Concluir',
    'Etapa 6feita em 15 janReabrir',
    'Etapa 5feita em 14 janReabrir',
    'Etapa 4feita em 13 janReabrir',
  ])

  await user.click(screen.getByRole('button', { name: 'Ver todas as 6 concluídas' }))

  expect(rows().slice(-3)).toEqual([
    'Etapa 3feita em 12 janReabrir',
    'Etapa 2feita em 11 janReabrir',
    'Etapa 1feita em 10 janReabrir',
  ])
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Reabrir Etapa 3' }))
})

test('concluídas no mesmo dia seguem a ordem das etapas, e as de hoje dizem hoje', () => {
  const goal = stepGoal(2)
  goal.steps.forEach((step) => (step.completedOn &&= goal.today))
  openSteps(goal)

  expect(rows().slice(-2)).toEqual(['Etapa 2feita hojeReabrir', 'Etapa 1feita hojeReabrir'])
})

test('antes do início, não dá para concluir', () => {
  openSteps(stepGoal(0, { situation: 'NOT_STARTED' }, { today: '2026-12-31' }))

  expect(screen.getAllByRole('listitem')).toHaveLength(12)
  expect(screen.queryByRole('button')).toBeNull()
})

test('com tudo concluído, só resta reabrir', () => {
  openSteps(stepGoal(12, { situation: 'REACHED', reachedOn: '2027-06-15' }))

  expect(screen.getByText('Meta batida!')).toBeTruthy()
  expect(screen.queryByRole('button', { name: /^Concluir/ })).toBeNull()
  expect(screen.getByRole('button', { name: 'Reabrir Etapa 12' })).toBeTruthy()
})

test('depois do prazo, ainda dá para concluir', () => {
  openSteps(stepGoal(9, { situation: 'ENDED' }, { today: '2028-01-01' }))

  expect(mainButton()).toBeTruthy()
})

test('concluir a próxima mostra a resposta da API e leva o foco ao título', async () => {
  const user = openSteps(stepGoal(6))
  requestMock.mockResolvedValueOnce(stepGoal(7))

  await user.click(mainButton())

  const heading = await screen.findByRole('heading', { name: '7 de 12 etapas. Faltam 5 até dezembro.' })
  expect(requestMock).toHaveBeenCalledExactlyOnceWith('/api/steps/7/completion', { method: 'PUT' })
  expect(document.activeElement).toBe(heading)
})

test.each([
  ['Concluir Etapa 9', '/api/steps/9/completion', 'PUT'],
  ['Reabrir Etapa 6', '/api/steps/6/completion', 'DELETE'],
])('%s, pela lista', async (name, path, method) => {
  const user = openSteps(stepGoal(6))
  requestMock.mockResolvedValueOnce(stepGoal(7))

  await user.click(screen.getByRole('button', { name }))

  expect(requestMock).toHaveBeenCalledExactlyOnceWith(path, { method })
})

test('toque duplo conclui uma etapa só, e depois o botão volta a aceitar', async () => {
  const user = openSteps(stepGoal(6))
  requestMock.mockResolvedValueOnce(stepGoal(7)).mockResolvedValueOnce(stepGoal(8))

  await user.click(mainButton())
  await screen.findByRole('heading', { name: /^7 de 12/ })
  await user.click(mainButton())
  expect(requestMock).toHaveBeenCalledOnce()

  await waitFor(() => expect(mainButton().disabled).toBe(false), { timeout: 1500 })
  await user.click(mainButton())

  expect(requestMock).toHaveBeenLastCalledWith('/api/steps/8/completion', { method: 'PUT' })
})

test('falha de conexão aparece, não muda a lista e libera os botões', async () => {
  const user = openSteps(stepGoal(6))
  requestMock.mockRejectedValueOnce(new ApiError(0, 'Sem conexão. Confira a internet e tente de novo.'))

  await user.click(mainButton())

  expect((await screen.findByRole('alert')).textContent).toContain('Sem conexão.')
  expect(rows()[0]).toBe('Etapa 7próxima')
  expect(mainButton().disabled).toBe(false)
})
