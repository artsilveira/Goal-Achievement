import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { expect, test } from 'vitest'
import { benchPress, stepGoal, testGoal } from '../testGoals.ts'
import type { GoalSummary } from '../types.ts'
import { GoalsPage } from './GoalsPage.tsx'

function openGoals(...goals: GoalSummary[]) {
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

test('cada meta é uma linha com valor, situação e prazo', () => {
  openGoals(benchPress().goal, english, stepGoal(6))

  expect(rows().map((row) => row.textContent)).toEqual([
    'Supino33 kg de 408 semanas atrás do ritmo.até dez',
    'Inglês2 medidasGramática: 13 semanas atrás do ritmo.até dez',
    'Dev6 de 12 etapas2 semanas adiante do ritmo.até dez',
  ])
})

test('tocar na linha abre a meta', async () => {
  const user = openGoals(benchPress().goal)

  await user.click(screen.getByRole('link', { name: /^Supino/ }))

  expect(screen.getByText('Meta aberta')).toBeTruthy()
})

test('as que ainda vão começar e as que terminaram ficam no fim', () => {
  openGoals(
    benchPress({ pace: { situation: 'ENDED' } }, { id: 1, name: 'Encerrada', situation: 'ENDED' }).goal,
    benchPress({ pace: { situation: 'NOT_STARTED' } }, { id: 2, name: 'Futura', situation: 'NOT_STARTED' }).goal,
    benchPress({}, { id: 3, name: 'Atrasada' }).goal,
    benchPress({ pace: { situation: 'AHEAD' } }, { id: 4, name: 'Adiantada', situation: 'AHEAD' }).goal,
  )

  expect(rows().map((row) => row.getAttribute('href'))).toEqual(['/metas/3', '/metas/4', '/metas/2', '/metas/1'])
})

test('a barra vai do início ao prazo, é preenchida até o progresso e tem um traço em hoje', () => {
  openGoals(benchPress().goal)

  // 33 de 30 para 40 é 30% do caminho, e 15 de junho é 45% do ano.
  expect(Math.round(parseFloat(screen.getByTestId('fill').style.width))).toBe(30)
  expect(Math.round(parseFloat(screen.getByTestId('today').style.left))).toBe(45)
})

test('cada medida tem a sua barra, com a cor da própria situação', () => {
  openGoals(english)

  const [grammar, vocabulary] = screen.getAllByTestId('fill')
  expect(grammar.className).toContain('bg-late')
  expect(vocabulary.className).toContain('bg-good')
  expect(screen.getAllByTestId('today')).toHaveLength(1)
})

test('fora do período da meta não há traço de hoje', () => {
  openGoals(
    benchPress(
      { pace: { current: 30, situation: 'NOT_STARTED' } },
      { startDate: '2027-09-01', situation: 'NOT_STARTED' },
    ).goal,
    benchPress({ pace: { situation: 'ENDED' } }, { id: 2, deadline: '2027-05-31', situation: 'ENDED' }).goal,
  )

  expect(screen.queryByTestId('today')).toBeNull()
})

test('dá para criar outra meta daqui', () => {
  openGoals(benchPress().goal)

  expect(screen.getByRole('link', { name: 'Nova meta' }).getAttribute('href')).toBe('/metas/nova')
})

test('sem metas, convida a criar a primeira', () => {
  openGoals()

  expect(screen.getByRole('heading', { name: 'Crie sua primeira meta' })).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Criar meta' }).getAttribute('href')).toBe('/metas/nova')
})
