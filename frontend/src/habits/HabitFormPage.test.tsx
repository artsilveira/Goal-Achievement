import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ApiError, request } from '../api.ts'
import { benchPress } from '../testGoals.ts'
import { testHabit, TODAY } from '../testHabits.ts'
import type { Habit } from '../types.ts'
import { EditHabitPage, NewHabitPage } from './HabitFormPage.tsx'

vi.mock('../api.ts', async (original) => ({ ...(await original()), request: vi.fn() }))

const requestMock = vi.mocked(request)

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(`${TODAY}T12:00:00Z`), toFake: ['Date'] })
})

afterEach(() => {
  vi.resetAllMocks()
  vi.useRealTimers()
})

function open(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<Outlet context={{ goals: [benchPress({}, { id: 7, name: '12 livros' }).goal] }} />}>
          <Route path="/hoje" element={<p>Tela Hoje</p>} />
          <Route path="/hoje/habitos" element={<p>Tela Hábitos</p>} />
          <Route path="/hoje/habitos/novo" element={<NewHabitPage />} />
          <Route path="/hoje/habitos/:habitId" element={<EditHabitPage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
  return userEvent.setup()
}

function openEdit(habit: Habit) {
  requestMock.mockResolvedValueOnce([testHabit({ id: 99, name: 'Outro' }), habit])
  return open(`/hoje/habitos/${habit.id}`)
}

test('cria um hábito ligado a uma meta e volta para hoje', async () => {
  const user = open('/hoje/habitos/novo')
  await user.type(screen.getByLabelText('Nome do hábito'), 'Ler')
  await user.selectOptions(screen.getByLabelText('Serve a qual meta?'), '12 livros')
  requestMock.mockResolvedValueOnce(testHabit())

  await user.click(screen.getByRole('button', { name: 'Criar hábito' }))

  expect(requestMock).toHaveBeenCalledWith('/api/habits', {
    method: 'POST',
    json: { name: 'Ler', goalId: 7, startDate: TODAY },
  })
  expect(await screen.findByText('Tela Hoje')).toBeTruthy()
})

test('sem meta, o hábito existe sozinho; se só começa depois, volta para a lista', async () => {
  const user = open('/hoje/habitos/novo')
  await user.type(screen.getByLabelText('Nome do hábito'), 'Beber água')
  fireEvent.change(screen.getByLabelText('Início'), { target: { value: '2027-07-01' } })
  requestMock.mockResolvedValueOnce(testHabit())

  await user.click(screen.getByRole('button', { name: 'Criar hábito' }))

  expect(requestMock).toHaveBeenCalledWith('/api/habits', {
    method: 'POST',
    json: { name: 'Beber água', goalId: null, startDate: '2027-07-01' },
  })
  expect(await screen.findByText('Tela Hábitos')).toBeTruthy()
})

test('se a criação falhar, o que foi digitado continua na tela', async () => {
  const user = open('/hoje/habitos/novo')
  await user.type(screen.getByLabelText('Nome do hábito'), 'Ler')
  requestMock.mockRejectedValueOnce(new ApiError(0, 'Sem conexão.'))

  await user.click(screen.getByRole('button', { name: 'Criar hábito' }))

  expect((await screen.findByRole('alert')).textContent).toBe('Sem conexão.')
  expect(screen.getByLabelText<HTMLInputElement>('Nome do hábito').value).toBe('Ler')
})

test('editar muda nome, meta e último dia', async () => {
  const user = openEdit(testHabit({ goalId: 7 }))
  const name = await screen.findByLabelText<HTMLInputElement>('Nome do hábito')
  expect(name.value).toBe('Ler')
  expect(screen.getByLabelText<HTMLSelectElement>('Serve a qual meta?').value).toBe('7')
  await user.clear(name)
  await user.type(name, 'Ler 20 páginas')
  await user.selectOptions(screen.getByLabelText('Serve a qual meta?'), 'Nenhuma')
  fireEvent.change(screen.getByLabelText('Último dia, se quiser parar'), { target: { value: '2027-06-30' } })
  requestMock.mockResolvedValueOnce(testHabit())

  await user.click(screen.getByRole('button', { name: 'Salvar' }))

  expect(requestMock).toHaveBeenLastCalledWith('/api/habits/1', {
    method: 'PUT',
    json: { name: 'Ler 20 páginas', goalId: null, endDate: '2027-06-30' },
  })
  expect(await screen.findByText('Tela Hábitos')).toBeTruthy()
})

test('a meta que já saiu da lista não se perde ao salvar', async () => {
  const user = openEdit(testHabit({ goalId: 3 }))
  await screen.findByLabelText('Nome do hábito')
  requestMock.mockResolvedValueOnce(testHabit())

  await user.click(screen.getByRole('button', { name: 'Salvar' }))

  expect(requestMock).toHaveBeenLastCalledWith('/api/habits/1', {
    method: 'PUT',
    json: { name: 'Ler', goalId: 3, endDate: null },
  })
})

test('se a virada do dia não conseguir atualizar, o que foi digitado continua na tela', async () => {
  const user = openEdit(testHabit())
  await user.type(await screen.findByLabelText('Nome do hábito'), ' à noite')
  vi.setSystemTime(new Date('2027-06-16T12:00:00Z'))
  requestMock.mockRejectedValueOnce(new ApiError(0, 'Sem conexão.'))

  await act(async () => fireEvent(document, new Event('visibilitychange')))

  expect(requestMock).toHaveBeenCalledTimes(2)
  expect(screen.getByLabelText<HTMLInputElement>('Nome do hábito').value).toBe('Ler à noite')
})

test('excluir pede confirmação', async () => {
  const user = openEdit(testHabit())
  await user.click(await screen.findByRole('button', { name: 'Excluir hábito' }))
  expect(screen.getByText('Isto apaga Ler e todo o histórico. Não dá para desfazer.')).toBeTruthy()
  expect(requestMock).toHaveBeenCalledTimes(1)
  const confirm = screen.getByRole<HTMLButtonElement>('button', { name: 'Excluir' })
  await waitFor(() => expect(confirm.disabled).toBe(false), { timeout: 1500 })
  requestMock.mockResolvedValueOnce(undefined)

  await user.click(confirm)

  expect(requestMock).toHaveBeenLastCalledWith('/api/habits/1', { method: 'DELETE' })
  expect(await screen.findByText('Tela Hábitos')).toBeTruthy()
})

test('um hábito que não existe mais avisa', async () => {
  requestMock.mockResolvedValueOnce([])
  open('/hoje/habitos/1')

  expect((await screen.findByRole('alert')).textContent).toBe('Hábito não encontrado.')
})
