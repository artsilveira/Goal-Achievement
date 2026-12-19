import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ApiError, request } from '../api.ts'
import { NewGoalPage, parseSteps } from './NewGoalPage.tsx'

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

async function fillSteps(text: string) {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Nome da meta'), 'Dev')
  fireEvent.change(screen.getByLabelText('Prazo'), { target: { value: '2027-12-31' } })
  await user.click(screen.getByRole('radio', { name: 'Etapas' }))
  fireEvent.change(stepsField(), { target: { value: text } })
  return user
}

const stepsField = () => screen.getByLabelText<HTMLTextAreaElement>('Etapas, uma por linha')

test('a meta pode ser medida em números ou em etapas, e trocar não apaga o que foi digitado', async () => {
  renderPage()
  const user = userEvent.setup()
  expect(screen.getByRole('group', { name: 'Como medir' })).toBeTruthy()
  expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Números' }).checked).toBe(true)
  expect(screen.queryByLabelText('Etapas, uma por linha')).toBeNull()
  await user.type(screen.getByLabelText('O que você vai medir'), 'Carga')

  await user.click(screen.getByRole('radio', { name: 'Etapas' }))
  expect(screen.queryByLabelText('O que você vai medir')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Adicionar medida' })).toBeNull()
  await user.type(stepsField(), 'Currículo')

  await user.click(screen.getByRole('radio', { name: 'Números' }))
  expect(screen.getByLabelText<HTMLInputElement>('O que você vai medir').value).toBe('Carga')
  await user.click(screen.getByRole('radio', { name: 'Etapas' }))
  expect(stepsField().value).toBe('Currículo')
})

test('cada linha com texto vira uma etapa', async () => {
  expect(parseSteps('Curso de Spring Boot\r\n\r\n  Currículo  \n')).toEqual(['Curso de Spring Boot', 'Currículo'])
  renderPage()
  const user = await fillSteps('Curso de Spring Boot\n\n  Currículo  \n')

  await user.click(submitButton())

  expect(await screen.findByText('Meta aberta')).toBeTruthy()
  expect(requestMock.mock.calls[0][1]?.json).toEqual({
    name: 'Dev',
    startDate: '2027-01-01',
    deadline: '2027-12-31',
    measures: [],
    steps: ['Curso de Spring Boot', 'Currículo'],
  })
})

test('em números, um rascunho de etapas não é enviado', async () => {
  renderPage()
  const user = await fillSteps('Currículo')
  await user.click(screen.getByRole('radio', { name: 'Números' }))
  await user.type(screen.getByLabelText('O que você vai medir'), 'Carga')
  await user.type(screen.getByLabelText('Partida'), '30')
  await user.type(screen.getByLabelText('Alvo'), '40')

  await user.click(submitButton())

  expect(requestMock.mock.calls[0][1]?.json).toMatchObject({ measures: [{ name: 'Carga' }], steps: [] })
})

const longStep = 'a'.repeat(41)

test.each([
  ['Escreva pelo menos uma etapa.', ' \n '],
  ['A meta pode ter até 50 etapas. Você escreveu 51.', 'Etapa\n'.repeat(51)],
  [`Esta etapa passa de 40 caracteres: “${longStep}”`, `Curso\n${longStep}`],
])('erro nas etapas: %s', async (message, text) => {
  renderPage()
  const user = await fillSteps(text)

  await user.click(submitButton())

  expect(stepsField().getAttribute('aria-invalid')).toBe('true')
  expect(document.getElementById(stepsField().getAttribute('aria-describedby')!)?.textContent).toBe(message)
  await waitFor(() => expect(document.activeElement).toBe(stepsField()))
  expect(requestMock).not.toHaveBeenCalled()
})

test('uma linha só com caracteres invisíveis não vira etapa', () => {
  expect(parseSteps('Curso\n\u200B\nCurrículo')).toEqual(['Curso', 'Currículo'])
})
