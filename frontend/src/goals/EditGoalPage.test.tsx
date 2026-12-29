import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, MemoryRouter, Outlet, Route, Routes, useNavigate } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { ApiError, request } from '../api.ts'
import { benchPress, stepGoal, testGoal } from '../testGoals.ts'
import type { Goal } from '../types.ts'
import { EditGoalPage } from './EditGoalPage.tsx'

vi.mock('../api.ts', async (original) => ({ ...(await original()), request: vi.fn() }))

const requestMock = vi.mocked(request)
const updateGoal = vi.fn()
const removeGoal = vi.fn()
const reportFailure = vi.fn()

afterEach(() => {
  vi.resetAllMocks()
})

function BackButton() {
  const navigate = useNavigate()
  return <button onClick={() => navigate(-1)}>Voltar no histórico</button>
}

async function openEdit(goal: Goal) {
  requestMock.mockResolvedValueOnce(goal)
  render(
    <MemoryRouter initialEntries={['/metas', `/metas/${goal.id}/editar`]} initialIndex={1}>
      <Link to="/metas/9/editar">Editar outra</Link>
      <Link to="/metas">Metas</Link>
      <BackButton />
      <Routes>
        <Route element={<Outlet context={{ updateGoal, removeGoal, reportFailure }} />}>
          <Route path="/metas" element="tela das metas" />
          <Route path="/metas/:goalId" element="tela da meta" />
          <Route path="/metas/:goalId/editar" element={<EditGoalPage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
  await screen.findByRole('heading', { name: 'Editar meta' })
  return userEvent.setup()
}

const field = (name: string) => screen.getByLabelText<HTMLInputElement>(name)
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name })
/** O botão que apaga só aceita depois da pausa contra toque duplo. */
async function confirm(user: ReturnType<typeof userEvent.setup>, name: string) {
  await waitFor(() => expect(button(name).disabled).toBe(false), { timeout: 1500 })
  await user.click(button(name))
}

const sent = () => requestMock.mock.calls[1]

const entriesOf = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    date: `2027-03-${String(index + 1).padStart(2, '0')}`,
    value: 60,
    note: null,
  }))

const english = () =>
  testGoal([
    { name: 'Vocabulário', entries: entriesOf(12) },
    { name: 'Gramática', entries: entriesOf(1) },
    { name: 'Listening', entries: [] },
  ])

test('abre com os valores da meta, sem poder mudar o início nem o tipo', async () => {
  await openEdit(benchPress({ startValue: 31.25 }).goal)

  expect(field('Nome da meta').value).toBe('Supino')
  expect(field('Prazo').value).toBe('2027-12-31')
  expect([field('O que você vai medir').value, field('Unidade, se tiver').value]).toEqual(['Carga de cada lado', 'kg'])
  expect([field('Partida').value, field('Alvo').value]).toEqual(['31,25', '40'])
  expect(screen.getByText('O início, 1º de janeiro, não muda.')).toBeTruthy()
  expect(screen.queryByLabelText('Início')).toBeNull()
  expect(screen.queryByRole('radio')).toBeNull()
})

test('salvar envia a meta inteira, com os ids, e volta à tela dela', async () => {
  const user = await openEdit(benchPress().goal)
  const changed = benchPress({}, { name: 'Supino reto' }).goal
  requestMock.mockResolvedValueOnce(changed)
  await user.type(field('Nome da meta'), ' reto')
  await user.click(button('Adicionar medida'))
  await user.type(screen.getAllByLabelText('O que você vai medir')[1], 'Séries')
  await user.type(screen.getAllByLabelText('Partida')[1], '1')
  await user.type(screen.getAllByLabelText('Alvo')[1], '5')

  await user.click(button('Salvar'))

  expect(await screen.findByText('tela da meta')).toBeTruthy()
  expect(sent()).toEqual([
    '/api/goals/1',
    {
      method: 'PUT',
      json: {
        name: 'Supino reto',
        deadline: '2027-12-31',
        measures: [
          { id: 1, name: 'Carga de cada lado', unit: 'kg', startValue: 30, targetValue: 40 },
          { id: undefined, name: 'Séries', unit: null, startValue: 1, targetValue: 5 },
        ],
        steps: [],
        removed: [],
      },
    },
  ])
  expect(updateGoal).toHaveBeenLastCalledWith(changed)
  await user.click(button('Voltar no histórico'))
  expect(screen.getByText('tela das metas')).toBeTruthy()
})

test.each([
  ['em andamento', '2027-01-01', '2027-12-31', '', '2027-06-15'],
  ['recente', '2027-06-01', '2027-12-31', '', '2027-06-29'],
  ['encerrada', '2027-01-01', '2027-05-31', '', '2027-06-15'],
])('meta %s: um prazo novo tem data mínima, e o atual pode ficar', async (_, startDate, deadline, unset, min) => {
  await openEdit(benchPress({}, { startDate, deadline }).goal)
  expect(field('Prazo').min).toBe(unset)

  fireEvent.change(field('Prazo'), { target: { value: '2028-03-31' } })

  expect(field('Prazo').min).toBe(min)
})

test('etapas têm um campo cada, e as novas vão para o fim', async () => {
  const user = await openEdit(stepGoal(1, { total: 2 }))
  requestMock.mockResolvedValueOnce(stepGoal(1))
  expect([field('Etapa 1').value, field('Etapa 2').value]).toEqual(['Etapa 1', 'Etapa 2'])
  expect(screen.getAllByText(/^feita em/).map((day) => day.textContent)).toEqual(['feita em 10 jan'])

  await user.clear(field('Etapa 1'))
  await user.type(field('Etapa 1'), 'Curso')
  await user.click(button('Adicionar etapa'))
  expect(document.activeElement).toBe(field('Etapa 3'))
  await user.keyboard('Vaga')
  await user.click(button('Salvar'))

  await screen.findByText('tela da meta')
  expect(sent()[1]!.json).toEqual({
    name: 'Dev',
    deadline: '2027-12-31',
    measures: [],
    steps: [
      { id: 1, name: 'Curso' },
      { id: 2, name: 'Etapa 2' },
      { id: undefined, name: 'Vaga' },
    ],
    removed: [],
  })
})

test('vai até 50 etapas e nunca fica sem nenhuma', async () => {
  const user = await openEdit(stepGoal(0, { total: 49 }))
  await user.click(button('Adicionar etapa'))
  expect(screen.queryByRole('button', { name: 'Adicionar etapa' })).toBeNull()
})

test('a última etapa não pode ser removida', async () => {
  const user = await openEdit(stepGoal(0, { total: 2 }))

  await user.click(button('Remover etapa 1'))

  expect(field('Etapa 1').value).toBe('Etapa 2')
  expect(screen.queryByRole('button', { name: /^Remover/ })).toBeNull()
})

test.each([
  ['uma medida', english, ['Remover medida 1'], 'Isto apaga Vocabulário e 12 registros. Não dá para desfazer.', [{ id: 1, history: 12 }]],
  ['um registro', english, ['Remover medida 2'], 'Isto apaga Gramática e 1 registro. Não dá para desfazer.', [{ id: 2, history: 1 }]],
  [
    'uma etapa concluída',
    () => stepGoal(6),
    ['Remover etapa 1'],
    'Isto apaga a etapa Etapa 1, já concluída. Não dá para desfazer.',
    [{ id: 1, history: 1 }],
  ],
  [
    'mais de um item',
    english,
    ['Remover medida 1', 'Remover medida 1'],
    'Isto apaga 2 itens com histórico: Vocabulário e Gramática. Não dá para desfazer.',
    [
      { id: 1, history: 12 },
      { id: 2, history: 1 },
    ],
  ],
])('apagar %s pede confirmação', async (_, goal, removals, question, removed) => {
  const user = await openEdit(goal())
  for (const removal of removals) await user.click(button(removal))

  await user.click(button('Salvar'))
  const confirmation = screen.getByRole('group', { name: question })
  expect(document.activeElement).toBe(confirmation)
  expect(requestMock).toHaveBeenCalledOnce()

  await user.click(button('Voltar'))
  expect(screen.queryByRole('group', { name: question })).toBeNull()
  expect(document.activeElement).toBe(button('Salvar'))

  requestMock.mockResolvedValueOnce(goal())
  await user.click(button('Salvar'))
  await confirm(user, 'Apagar e salvar')
  expect(await screen.findByText('tela da meta')).toBeTruthy()
  expect(sent()[1]!.json).toMatchObject({ removed })
})

test.each([
  ['medida sem registro', english, 'Remover medida 3'],
  ['etapa não concluída', () => stepGoal(6), 'Remover etapa 12'],
])('remover uma %s salva direto', async (_, goal, removal) => {
  const user = await openEdit(goal())
  requestMock.mockResolvedValueOnce(goal())

  await user.click(button(removal))
  await user.click(button('Salvar'))

  expect(await screen.findByText('tela da meta')).toBeTruthy()
})

test('um toque duplo em Salvar não confirma a exclusão', async () => {
  const user = await openEdit(english())
  await user.click(button('Remover medida 1'))

  await user.click(button('Salvar'))
  await user.click(button('Apagar e salvar'))

  expect(requestMock).toHaveBeenCalledOnce()
})

test('mexer no formulário fecha a confirmação', async () => {
  const user = await openEdit(english())
  await user.click(button('Remover medida 1'))
  await user.click(button('Salvar'))

  await user.type(field('Nome da meta'), '!')

  expect(screen.queryByRole('button', { name: 'Apagar e salvar' })).toBeNull()
  expect(button('Salvar')).toBeTruthy()

  await user.click(button('Salvar'))
  await user.click(button('Adicionar medida'))
  expect(screen.queryByRole('button', { name: 'Apagar e salvar' })).toBeNull()
})

test('alvo igual à partida mostra o erro no campo e não envia', async () => {
  const user = await openEdit(benchPress().goal)
  await user.clear(field('Alvo'))
  await user.type(field('Alvo'), '30')

  await user.click(button('Salvar'))

  expect(screen.getByText('O alvo precisa ser diferente da partida.')).toBeTruthy()
  await waitFor(() => expect(document.activeElement).toBe(field('Alvo')))
  expect(requestMock).toHaveBeenCalledOnce()
})

test('excluir a meta pede confirmação e abre a lista de metas', async () => {
  const user = await openEdit(benchPress().goal)
  await user.click(button('Excluir meta'))
  expect(
    screen.getByRole('group', { name: 'Isto apaga Supino e todo o histórico. Não dá para desfazer.' }),
  ).toBeTruthy()
  await user.click(button('Voltar'))
  expect(document.activeElement).toBe(button('Excluir meta'))
  expect(requestMock).toHaveBeenCalledOnce()

  requestMock.mockResolvedValueOnce(undefined)
  await user.click(button('Excluir meta'))
  await confirm(user, 'Excluir')

  expect(await screen.findByText('tela das metas')).toBeTruthy()
  expect(sent()).toEqual(['/api/goals/1', { method: 'DELETE' }])
  expect(removeGoal).toHaveBeenCalledExactlyOnceWith(1)
})

test('erro da API aparece e mantém o que foi digitado', async () => {
  const user = await openEdit(benchPress().goal)
  requestMock.mockRejectedValueOnce(new ApiError(0, 'Sem conexão. Confira a internet e tente de novo.'))
  await user.type(field('Nome da meta'), ' reto')

  await user.click(button('Salvar'))

  expect((await screen.findByRole('alert')).textContent).toBe('Sem conexão. Confira a internet e tente de novo.')
  expect(field('Nome da meta').value).toBe('Supino reto')
  expect(button('Salvar').disabled).toBe(false)
})

test('quem sai antes de terminar de salvar não é puxado de volta', async () => {
  const user = await openEdit(benchPress().goal)
  let finishSaving!: (goal: Goal) => void
  requestMock.mockReturnValueOnce(new Promise((resolve) => (finishSaving = resolve)))
  await user.click(button('Salvar'))
  expect(button('Salvar').disabled).toBe(true)
  await user.click(screen.getByRole('link', { name: 'Metas' }))

  const changed = benchPress({}, { name: 'Supino reto' }).goal
  await act(async () => finishSaving(changed))

  expect(screen.getByText('tela das metas')).toBeTruthy()
  expect(updateGoal).toHaveBeenLastCalledWith(changed)
})

test('abrir a edição de outra meta não mistura os campos', async () => {
  const user = await openEdit(benchPress().goal)
  await user.type(field('Nome da meta'), ' reto')
  requestMock.mockResolvedValueOnce(benchPress({}, { id: 9, name: 'Corrida' }).goal)

  await user.click(screen.getByRole('link', { name: 'Editar outra' }))

  await waitFor(() => expect(field('Nome da meta').value).toBe('Corrida'))
})
