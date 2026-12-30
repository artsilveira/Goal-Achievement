import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ApiError, request } from '../api.ts'
import { benchPress, stepGoal, testGoal } from '../testGoals.ts'
import { testHabit } from '../testHabits.ts'
import type { GoalSummary } from '../types.ts'
import { GoalsPage } from './GoalsPage.tsx'

vi.mock('../api.ts', async (original) => ({ ...(await original()), request: vi.fn() }))

const requestMock = vi.mocked(request)

beforeEach(() => {
  requestMock.mockResolvedValue([])
})

afterEach(() => {
  vi.resetAllMocks()
})

async function openGoals(...goals: GoalSummary[]) {
  render(
    <MemoryRouter initialEntries={['/metas']}>
      <Routes>
        <Route element={<Outlet context={{ goals }} />}>
          <Route path="/metas" element={<GoalsPage />} />
          <Route path="/metas/:goalId" element={<p>Meta aberta</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
  await screen.findByRole('heading', { level: 1 })
  return userEvent.setup()
}

const english = testGoal(
  [
    { name: 'Gramática', unit: null, targetValue: 80, startValue: 60, pace: { current: 64 } },
    { name: 'Vocabulário', unit: null, targetValue: 80, startValue: 50, pace: { current: 64, situation: 'ON_PACE' } },
  ],
  { id: 2, name: 'Inglês' },
)

const rows = () => within(screen.getByRole('list')).getAllByRole('link')

test('cada meta é uma linha com valor, situação e prazo', async () => {
  await openGoals(benchPress().goal, english, stepGoal(6))

  expect(rows().map((row) => row.textContent)).toEqual([
    'Supino33 de 40 kg8 semanas atrás do ritmo.até dez',
    'Inglês2 medidasGramática: 13 semanas atrás do ritmo.até dez',
    'Dev6 de 12 etapas2 semanas adiante do ritmo.até dez',
  ])
})

test('tocar na linha abre a meta', async () => {
  const user = await openGoals(benchPress().goal)

  await user.click(screen.getByRole('link', { name: /^Supino/ }))

  expect(screen.getByText('Meta aberta')).toBeTruthy()
})

test('as que ainda vão começar e as que terminaram ficam no fim', async () => {
  await openGoals(
    benchPress({ pace: { situation: 'ENDED' } }, { id: 1, name: 'Encerrada', situation: 'ENDED' }).goal,
    benchPress({ pace: { situation: 'NOT_STARTED' } }, { id: 2, name: 'Futura', situation: 'NOT_STARTED' }).goal,
    benchPress({}, { id: 3, name: 'Atrasada' }).goal,
    benchPress({ pace: { situation: 'AHEAD' } }, { id: 4, name: 'Adiantada', situation: 'AHEAD' }).goal,
  )

  expect(rows().map((row) => row.getAttribute('href'))).toEqual(['/metas/3', '/metas/4', '/metas/2', '/metas/1'])
})

test('a barra vai do início ao prazo, é preenchida até o progresso e tem um traço em hoje', async () => {
  await openGoals(benchPress().goal)

  // 33 de 30 para 40 é 30% do caminho, e 15 de junho é 45% do ano.
  expect(Math.round(parseFloat(screen.getByTestId('fill').style.width))).toBe(30)
  expect(Math.round(parseFloat(screen.getByTestId('today').style.left))).toBe(45)
})

test('cada medida tem a sua barra, com a cor da própria situação', async () => {
  await openGoals(english)

  const [grammar, vocabulary] = screen.getAllByTestId('fill')
  expect(grammar.className).toContain('bg-late')
  expect(vocabulary.className).toContain('bg-good')
  expect(screen.getAllByTestId('today')).toHaveLength(1)
})

test('fora do período da meta não há traço de hoje', async () => {
  await openGoals(
    benchPress(
      { pace: { current: 30, situation: 'NOT_STARTED' } },
      { startDate: '2027-09-01', situation: 'NOT_STARTED' },
    ).goal,
    benchPress({ pace: { situation: 'ENDED' } }, { id: 2, deadline: '2027-05-31', situation: 'ENDED' }).goal,
  )

  expect(screen.queryByTestId('today')).toBeNull()
})

test('dá para criar outra meta daqui', async () => {
  await openGoals(benchPress().goal)

  expect(screen.getByRole('link', { name: 'Nova meta' }).getAttribute('href')).toBe('/metas/nova')
})

test('sem metas, convida a criar a primeira', async () => {
  await openGoals()

  expect(screen.getByRole('heading', { name: 'Crie sua primeira meta' })).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Criar meta' }).getAttribute('href')).toBe('/metas/nova')
})

test('os hábitos em andamento aparecem na meta a que servem', async () => {
  requestMock.mockResolvedValue([
    testHabit({ goalId: 1, days: ['2027-06-14', '2027-06-15'] }),
    testHabit({ id: 2, name: 'Parou', goalId: 1, endDate: '2027-06-14' }),
    testHabit({ id: 3, name: 'Beber água' }),
  ])

  await openGoals(benchPress().goal, stepGoal(6))

  const [bench, dev] = rows()
  expect(bench.textContent).toContain('Ler: 2 dos últimos 28 dias')
  expect(bench.textContent).not.toContain('Parou')
  expect(dev.textContent).not.toContain('Ler')
  expect(screen.queryByText(/Beber água/)).toBeNull()
})

test('se os hábitos não carregarem, as metas aparecem com o aviso', async () => {
  requestMock.mockRejectedValue(new ApiError(0, 'Sem conexão.'))

  await openGoals(benchPress().goal)

  expect(rows()).toHaveLength(1)
  expect(screen.getByRole('alert').textContent).toBe('Os hábitos não carregaram. Sem conexão.')
})

test('a troca leva ao gráfico do ano', async () => {
  await openGoals(benchPress().goal)

  expect(screen.getByRole('link', { name: 'Lista' }).getAttribute('aria-current')).toBe('page')
  expect(screen.getByRole('link', { name: 'Ano' }).getAttribute('href')).toBe('/metas/ano')
})
