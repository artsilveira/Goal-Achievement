import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { Link, MemoryRouter, Outlet, Route, Routes, useNavigate, type InitialEntry } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { ApiError, request } from '../api.ts'
import { benchPress, stepGoal, testGoal } from '../testGoals.ts'
import type { Goal } from '../types.ts'
import { GoalPage } from './GoalPage.tsx'

vi.mock('../api.ts', async (original) => ({ ...(await original()), request: vi.fn() }))

const requestMock = vi.mocked(request)
const updateGoal = vi.fn()

afterEach(() => {
  vi.resetAllMocks()
  vi.useRealTimers()
})

function openGoal(goal: Goal, tabs?: ReactNode, entry: InitialEntry = '/metas/1') {
  requestMock.mockResolvedValueOnce(goal)
  render(
    <MemoryRouter initialEntries={[entry]}>
      {tabs}
      <Routes>
        <Route element={<Outlet context={{ updateGoal }} />}>
          <Route path="/metas/:goalId" element={<GoalPage />} />
          <Route path="/metas/:goalId/medidas/:measureId" element={<GoalPage />} />
        </Route>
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

function BackButton() {
  const navigate = useNavigate()
  return <button onClick={() => navigate(-1)}>Voltar</button>
}

test('vindo do ano, a meta abre registrando, mas só da primeira vez', async () => {
  const tabs = (
    <>
      <Link to="/metas/2">Peso</Link>
      <BackButton />
    </>
  )
  const user = openGoal(benchPress().goal, tabs, { pathname: '/metas/1/medidas/1', state: { register: true } })
  expect((await screen.findByLabelText<HTMLInputElement>('Carga de cada lado, em kg')).value).toBe('33')

  requestMock.mockResolvedValueOnce(testGoal([{ name: 'Peso corporal' }], { id: 2 }))
  await user.click(screen.getByRole('link', { name: 'Peso' }))
  await screen.findByText('Peso corporal')
  requestMock.mockResolvedValueOnce(benchPress().goal)
  await user.click(screen.getByRole('button', { name: 'Voltar' }))

  expect(await screen.findByText('1,5 kg atrás do ritmo.')).toBeTruthy()
  expect(screen.queryByLabelText('Carga de cada lado, em kg')).toBeNull()
})

test('registro de um dia passado mostra a frase do dia a dia', async () => {
  const user = openGoal(benchPress().goal)
  await user.click(await screen.findByRole('button', { name: 'Registrar' }))
  requestMock.mockResolvedValueOnce({ goal: afterEntry, change: null })

  await user.click(screen.getByRole('button', { name: 'Registrar' }))

  expect(await screen.findByText('0,5 kg atrás do ritmo.')).toBeTruthy()
})

test('um registro que demora não troca a meta que está aberta', async () => {
  const user = openGoal(benchPress().goal, <Link to="/metas/2">Peso</Link>)
  await user.click(await screen.findByRole('button', { name: 'Registrar' }))
  let finishSaving!: (result: unknown) => void
  requestMock.mockReturnValueOnce(new Promise((resolve) => (finishSaving = resolve)))
  await user.click(screen.getByRole('button', { name: 'Registrar' }))
  requestMock.mockResolvedValueOnce(testGoal([{ name: 'Peso corporal' }], { id: 2 }))
  await user.click(screen.getByRole('link', { name: 'Peso' }))
  await screen.findByText('Peso corporal')

  await act(async () => finishSaving({ goal: afterEntry, change: null }))

  expect(screen.getByText('Peso corporal')).toBeTruthy()
  expect(updateGoal).toHaveBeenLastCalledWith(afterEntry)
})

test('uma conclusão que demora não troca a meta que está aberta', async () => {
  const user = openGoal(stepGoal(6), <Link to="/metas/2">Peso</Link>, '/metas/3')
  let finishSaving!: (result: unknown) => void
  requestMock.mockReturnValueOnce(new Promise((resolve) => (finishSaving = resolve)))
  await user.click(await screen.findByRole('button', { name: 'Concluir próxima etapa' }))
  requestMock.mockResolvedValueOnce(testGoal([{ name: 'Peso corporal' }], { id: 2 }))
  await user.click(screen.getByRole('link', { name: 'Peso' }))
  await screen.findByText('Peso corporal')

  const changed = stepGoal(7)
  await act(async () => finishSaving(changed))

  expect(screen.getByText('Peso corporal')).toBeTruthy()
  expect(updateGoal).toHaveBeenLastCalledWith(changed)
})

/** O relógio vai para 17 de junho; a meta foi aberta no dia 15. */
function twoDaysLater() {
  vi.useFakeTimers({ now: new Date('2027-06-17T12:00:00Z'), toFake: ['Date'] })
  requestMock.mockResolvedValueOnce(benchPress({}, { today: '2027-06-17' }).goal)
}

test('de volta ao app em outro dia, o registro vai para o dia certo', async () => {
  const user = openGoal(benchPress().goal)
  await user.click(await screen.findByRole('button', { name: 'Registrar' }))
  await user.click(screen.getByRole('button', { name: 'Aumentar 1' }))
  twoDaysLater()

  await act(async () => fireEvent(document, new Event('visibilitychange')))

  expect(screen.getByLabelText<HTMLInputElement>('Data').value).toBe('2027-06-17')
  expect(screen.getByLabelText<HTMLInputElement>('Carga de cada lado, em kg').value).toBe('34')
})

test('a resposta de um registro não continua na tela no dia seguinte', async () => {
  const user = openGoal(benchPress().goal)
  await user.click(await screen.findByRole('button', { name: 'Registrar' }))
  requestMock.mockResolvedValueOnce({
    goal: afterEntry,
    change: { kind: 'WORSE', amount: 3, previousCurrent: 34, previousSituation: 'BEHIND' },
  })
  await user.click(screen.getByRole('button', { name: 'Registrar' }))
  await screen.findByText('Hoje foram 3 kg a menos.')
  twoDaysLater()

  await act(async () => fireEvent(document, new Event('visibilitychange')))

  expect(screen.queryByText('Hoje foram 3 kg a menos.')).toBeNull()
})

test('voltar ao app no mesmo dia não recarrega nada', async () => {
  vi.useFakeTimers({ now: new Date('2027-06-15T15:00:00Z'), toFake: ['Date'] })
  openGoal(benchPress().goal)
  await screen.findByRole('button', { name: 'Registrar' })

  await act(async () => fireEvent(document, new Event('visibilitychange')))

  expect(requestMock).toHaveBeenCalledOnce()
})

test('na lista, uma medida batida ou encerrada mostra o melhor valor', async () => {
  const reached = { current: 35, best: 40, situation: 'REACHED', reachedOn: '2027-06-01' } as const
  openGoal(testGoal([{ pace: reached }, { pace: { current: 33, best: 36, situation: 'ENDED' } }]))

  expect(await screen.findByText('40 kg de 40')).toBeTruthy()
  expect(screen.getByText('36 kg de 40')).toBeTruthy()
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
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Corrigir registro de 1º fev' }))
})

const withNote = benchPress({ entries: [{ date: '2027-06-12', value: 33, note: 'bom treino' }] }).goal

async function openCorrection() {
  const user = openGoal(withNote)
  await user.click(await screen.findByRole('button', { name: 'Corrigir registro de 12 jun' }))
  return user
}

async function confirmDeletion(user: ReturnType<typeof userEvent.setup>) {
  const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Excluir' })
  await waitFor(() => expect(button.disabled).toBe(false), { timeout: 1500 })
  await user.click(button)
}

const registerButton = () => screen.getByRole('button', { name: 'Registrar' })

test('tocar em um registro abre a correção daquele dia', async () => {
  const user = await openCorrection()
  expect(screen.getByRole('heading', { name: 'Registro de 12 de junho' })).toBeTruthy()
  expect(screen.getByLabelText<HTMLInputElement>('Observação, se quiser').value).toBe('bom treino')
  expect(screen.queryByLabelText('Data')).toBeNull()
  expect(screen.queryByText(/substitui/)).toBeNull()
  const value = screen.getByLabelText('Carga de cada lado, em kg')
  await user.clear(value)
  await user.type(value, '32,5')
  requestMock.mockResolvedValueOnce({ goal: benchPress({ pace: { current: 32.5 } }).goal, change: null })

  await user.click(screen.getByRole('button', { name: 'Salvar' }))

  expect(await screen.findByRole('heading', { name: /^32,5 kg/ })).toBeTruthy()
  expect(requestMock).toHaveBeenLastCalledWith('/api/measures/1/entries/2027-06-12', {
    method: 'PUT',
    json: { value: 32.5, note: 'bom treino' },
  })
  expect(document.activeElement).toBe(registerButton())
})

test('excluir um registro pede confirmação e recalcula a meta', async () => {
  const user = await openCorrection()
  await user.click(screen.getByRole('button', { name: 'Excluir registro' }))
  const question = 'Isto apaga o registro de 12 de junho. Não dá para desfazer.'
  expect(document.activeElement).toBe(screen.getByRole('group', { name: question }))
  await user.click(screen.getByRole('button', { name: 'Voltar' }))
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Excluir registro' }))
  expect(requestMock).toHaveBeenCalledOnce()

  await user.click(screen.getByRole('button', { name: 'Excluir registro' }))
  requestMock.mockResolvedValueOnce(benchPress({ entries: [], pace: { current: 30 } }).goal)
  await confirmDeletion(user)

  expect(await screen.findByRole('heading', { name: /^30 kg/ })).toBeTruthy()
  expect(requestMock).toHaveBeenLastCalledWith('/api/measures/1/entries/2027-06-12', { method: 'DELETE' })
  expect(screen.queryByRole('table')).toBeNull()
  expect(document.activeElement).toBe(registerButton())
})

test('excluir o registro de hoje tira da tela a resposta que ele deu', async () => {
  const user = openGoal(benchPress().goal)
  await user.click(await screen.findByRole('button', { name: 'Registrar' }))
  requestMock.mockResolvedValueOnce({
    goal: afterEntry,
    change: { kind: 'IMPROVED', amount: 1, previousCurrent: 33, previousSituation: 'BEHIND' },
  })
  await user.click(registerButton())
  await screen.findByText('Subiu 1 kg.')

  await user.click(screen.getByRole('button', { name: 'Corrigir registro de hoje' }))
  await user.click(screen.getByRole('button', { name: 'Excluir registro' }))
  requestMock.mockResolvedValueOnce(benchPress().goal)
  await confirmDeletion(user)

  expect(await screen.findByText('1,5 kg atrás do ritmo.')).toBeTruthy()
})

test('cancelar a correção não muda nada, e registrar de novo abre no dia de hoje', async () => {
  const user = await openCorrection()

  await user.click(screen.getByRole('button', { name: 'Cancelar' }))

  expect(document.activeElement).toBe(registerButton())
  expect(requestMock).toHaveBeenCalledOnce()
  await user.click(registerButton())
  expect(screen.getByLabelText<HTMLInputElement>('Data').value).toBe('2027-06-15')
})

test('a linha inteira do registro abre a correção', async () => {
  const user = openGoal(withNote)

  await user.click(await screen.findByText('bom treino'))

  expect(screen.getByRole('heading', { name: 'Registro de 12 de junho' })).toBeTruthy()
})

test('enquanto salva, não dá para cancelar e abrir outro formulário', async () => {
  const user = await openCorrection()
  requestMock.mockReturnValueOnce(new Promise(() => {}))

  await user.click(screen.getByRole('button', { name: 'Salvar' }))

  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Cancelar' }).disabled).toBe(true)
})

test('falha ao excluir um registro mantém a tela aberta', async () => {
  const user = await openCorrection()
  await user.click(screen.getByRole('button', { name: 'Excluir registro' }))
  requestMock.mockRejectedValueOnce(new ApiError(0, 'Sem conexão. Confira a internet e tente de novo.'))

  await confirmDeletion(user)

  expect((await screen.findByRole('alert')).textContent).toContain('Sem conexão.')
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Excluir' }).disabled).toBe(false)
})

test('com várias medidas, cada uma abre a própria tela', async () => {
  const user = openGoal(testGoal([{ name: 'Vocabulário' }, { name: 'Gramática', pace: { current: 32 } }]))
  expect(await screen.findByRole('heading', { name: 'Gramática está segurando esta meta.' })).toBeTruthy()

  await user.click(screen.getByRole('link', { name: /Gramática/ }))

  expect(screen.getByRole('heading', { name: '32 kg. Faltam 8 até dezembro.' })).toBeTruthy()
  expect(requestMock).toHaveBeenCalledOnce()

  await user.click(screen.getByRole('link', { name: 'Supino' }))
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

test('a tela diz de qual meta é a medida', async () => {
  openGoal(benchPress().goal)

  expect(await screen.findByText('Supino')).toBeTruthy()
  expect(screen.getByText('Carga de cada lado')).toBeTruthy()
})

test('a medida com o mesmo nome da meta não repete o nome', async () => {
  openGoal(benchPress({ name: 'Supino' }).goal)

  expect(await screen.findAllByText('Supino')).toHaveLength(1)
})

const english = (situation: Goal['situation']) => testGoal([{ name: 'Vocabulário' }, { name: 'Gramática' }], { situation })

test.each([
  ['uma medida', benchPress().goal, '/metas/1'],
  ['várias medidas', english('BEHIND'), '/metas/1'],
  ['uma das medidas', english('BEHIND'), '/metas/1/medidas/2'],
  ['etapas', stepGoal(6), '/metas/3'],
])('a tela de %s leva à edição, e só', async (_, goal, path) => {
  openGoal(goal, undefined, path)

  const link = await screen.findByRole('link', { name: 'Editar meta' })
  expect(link.getAttribute('href')).toBe(`/metas/${goal.id}/editar`)
  expect(screen.queryByRole('link', { name: 'Mudar o prazo' })).toBeNull()
})

test.each([
  ['uma medida', benchPress({ pace: { situation: 'ENDED' } }, { situation: 'ENDED' }).goal, '/metas/1'],
  ['várias medidas', english('ENDED'), '/metas/1'],
  ['etapas', stepGoal(6, { situation: 'ENDED' }), '/metas/3'],
])('encerrada, a meta de %s oferece mudar o prazo', async (_, goal, path) => {
  openGoal(goal, undefined, path)

  const link = await screen.findByRole('link', { name: 'Mudar o prazo' })
  expect(link.getAttribute('href')).toBe(`/metas/${goal.id}/editar`)
})
