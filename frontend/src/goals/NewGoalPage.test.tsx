import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ApiError, request } from '../api.ts'
import { NewGoalPage } from './NewGoalPage.tsx'

vi.mock('../api.ts', async (original) => ({ ...(await original()), request: vi.fn() }))

const requestMock = vi.mocked(request)
const reloadGoals = vi.fn()

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2027, 0, 1, 12), toFake: ['Date'] })
  requestMock.mockResolvedValue({ id: 7 })
})

afterEach(() => {
  vi.useRealTimers()
  vi.resetAllMocks()
})

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/metas/nova']}>
      <Routes>
        <Route path="/metas" element={<Outlet context={{ goals: [], reloadGoals }} />}>
          <Route path="nova" element={<NewGoalPage />} />
          <Route path="7" element={<p>Meta aberta</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

async function fillGoal({ start = '30', target = '40' } = {}) {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Nome da meta'), 'Supino')
  fireEvent.change(screen.getByLabelText('Prazo'), { target: { value: '2027-12-31' } })
  await user.type(screen.getByLabelText('O que você vai medir'), 'Carga de cada lado')
  await user.type(screen.getByLabelText('Unidade, se tiver'), 'kg')
  await user.type(screen.getByLabelText('Partida'), start)
  await user.type(screen.getByLabelText('Alvo'), target)
  return user
}

const submitButton = () => screen.getByRole('button', { name: 'Criar meta' })

test('cria a meta e abre a tela dela', async () => {
  renderPage()
  const user = await fillGoal()

  await user.click(submitButton())

  expect(await screen.findByText('Meta aberta')).toBeTruthy()
  expect(reloadGoals).toHaveBeenCalled()
  expect(requestMock).toHaveBeenCalledExactlyOnceWith('/api/goals', {
    method: 'POST',
    json: {
      name: 'Supino',
      startDate: '2027-01-01',
      deadline: '2027-12-31',
      measures: [{ name: 'Carga de cada lado', unit: 'kg', startValue: 30, targetValue: 40 }],
      steps: [],
    },
  })
})

test('o prazo não pode já ter passado', () => {
  renderPage()

  expect(screen.getByLabelText<HTMLInputElement>('Prazo').min).toBe('2027-01-01')
})

test('aceita vírgula nos valores', async () => {
  renderPage()
  const user = await fillGoal({ start: '31,25' })

  await user.click(submitButton())

  expect(requestMock.mock.calls[0][1]?.json).toMatchObject({ measures: [{ startValue: 31.25 }] })
})

test('alvo igual à partida mostra o erro no campo e não envia', async () => {
  renderPage()
  const user = await fillGoal({ start: '40', target: '40' })

  await user.click(submitButton())

  const target = screen.getByLabelText('Alvo')
  expect(target.getAttribute('aria-invalid')).toBe('true')
  expect(document.getElementById(target.getAttribute('aria-describedby')!)?.textContent).toBe(
    'O alvo precisa ser diferente da partida.',
  )
  expect(document.activeElement).toBe(target)
  expect(requestMock).not.toHaveBeenCalled()
})

test('valor que não é número mostra o erro no campo', async () => {
  renderPage()
  const user = await fillGoal({ start: 'trinta' })

  await user.click(submitButton())

  expect(screen.getByText('Digite um número com até 2 casas decimais.')).toBeTruthy()
  expect(requestMock).not.toHaveBeenCalled()
})

test('vai até 5 medidas e nunca fica sem nenhuma', async () => {
  renderPage()
  const user = userEvent.setup()
  expect(screen.queryByRole('button', { name: /Remover/ })).toBeNull()

  for (let i = 0; i < 4; i++) await user.click(screen.getByRole('button', { name: 'Adicionar medida' }))

  expect(screen.getAllByLabelText('O que você vai medir')).toHaveLength(5)
  expect(screen.queryByRole('button', { name: 'Adicionar medida' })).toBeNull()

  await user.type(screen.getAllByLabelText('O que você vai medir')[1], 'Vocabulário')
  await user.click(screen.getByRole('button', { name: 'Remover medida 1' }))

  expect(screen.getAllByLabelText<HTMLInputElement>('O que você vai medir')[0].value).toBe('Vocabulário')
  expect(screen.getAllByLabelText('O que você vai medir')).toHaveLength(4)
})

test('erro da API aparece e mantém o que foi digitado', async () => {
  requestMock.mockRejectedValue(new ApiError(400, 'O prazo precisa ser pelo menos 28 dias depois do início.'))
  renderPage()
  const user = await fillGoal()

  await user.click(submitButton())

  expect((await screen.findByRole('alert')).textContent).toBe('O prazo precisa ser pelo menos 28 dias depois do início.')
  expect(screen.getByLabelText<HTMLInputElement>('Nome da meta').value).toBe('Supino')
  expect(submitButton()).toHaveProperty('disabled', false)
})
