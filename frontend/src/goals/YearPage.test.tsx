import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { expect, test } from 'vitest'
import { benchPress, stepGoal, testGoal } from '../testGoals.ts'
import type { GoalSummary } from '../types.ts'
import { YearPage } from './YearPage.tsx'

function openYear(...goals: GoalSummary[]) {
  render(
    <MemoryRouter initialEntries={['/metas']}>
      <Routes>
        <Route path="/metas" element={<Outlet context={{ goals }} />}>
          <Route index element={<YearPage />} />
          <Route path=":goalId" element={<p>Meta aberta</p>} />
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
    { name: 'Listening', unit: null, targetValue: 80, startValue: 55, pace: { current: 68, situation: 'AHEAD' } },
  ],
  { id: 2, name: 'Inglês' },
)

test('cada medida é uma coluna, e tocar nela abre a meta', async () => {
  const user = openYear(benchPress().goal, english)
  expect(within(screen.getByRole('list')).getAllByRole('link')).toHaveLength(2)
  expect(screen.getAllByTestId('column')).toHaveLength(4)

  await user.click(screen.getByRole('link', { name: 'Supino: 33 kg, atrás do ritmo.' }))

  expect(screen.getByText('Meta aberta')).toBeTruthy()
})

test('meta de etapas é uma coluna só, com o total em cima e as concluídas embaixo', () => {
  openYear(stepGoal(6, {}, { deadline: '2027-11-30' }))
  const link = screen.getByRole('link', { name: 'Dev: 6 de 12 etapas, adiante do ritmo.' })

  expect(link.getAttribute('href')).toBe('/metas/3')
  expect(screen.getAllByTestId('column')).toHaveLength(1)
  expect(within(link).getByText('12 etapas')).toBeTruthy()
  expect(within(link).getByText('6 etapas')).toBeTruthy()
})

test('o título é a frase de destaque', () => {
  openYear(benchPress().goal, english)

  expect(screen.getByRole('heading', { name: 'Gramática ainda está em março' })).toBeTruthy()
  expect(screen.getByText('São 13 semanas atrás do ritmo.')).toBeTruthy()
})

test.each([
  ['ON_PACE', 'bg-good'],
  ['AHEAD', 'bg-good'],
  ['REACHED', 'bg-good'],
  ['BEHIND', 'bg-late'],
  ['ENDED', 'bg-late'],
] as const)('a cor acompanha a situação: %s', (situation, color) => {
  openYear(benchPress({ pace: { situation } }, { situation }).goal)

  expect(screen.getByTestId('fill').className).toContain(color)
})

test('o rótulo mostra o alvo, quantas medidas há ou até quando a meta passa do topo', () => {
  const deadline = '2027-11-30'
  openYear(
    benchPress({}, { deadline }).goal,
    testGoal([{ unit: null, targetValue: 80 }, { unit: null, targetValue: 80 }], { id: 2, deadline }),
    testGoal([{ targetValue: 80 }, { targetValue: 5 }], { id: 3, deadline }),
    benchPress({}, { id: 4 }).goal,
    benchPress({}, { id: 5, deadline: '2028-06-30' }).goal,
  )
  const [bench, languages, different, endOfYear, long] = screen.getAllByRole('link')

  expect(within(bench).getByText('40 kg')).toBeTruthy()
  expect(within(bench).getByText('33 kg')).toBeTruthy()
  expect(within(languages).getByText('80')).toBeTruthy()
  expect(within(different).getByText('2 medidas')).toBeTruthy()
  expect(within(endOfYear).getByText('até dez')).toBeTruthy()
  expect(within(long).getByText('até jun/28')).toBeTruthy()
})

test('meta que começa neste ano aparece vazia, com a data', () => {
  openYear(
    benchPress(
      { pace: { current: 30, situation: 'NOT_STARTED' } },
      { startDate: '2027-09-01', situation: 'NOT_STARTED' },
    ).goal,
  )

  expect(screen.getByText('começa 1º set')).toBeTruthy()
  expect(screen.queryByTestId('fill')).toBeNull()
})

test('metas fora dos 6 meses para cada lado não têm coluna', () => {
  const lastYear = benchPress(
    { pace: { situation: 'ENDED' } },
    { startDate: '2026-01-01', deadline: '2026-11-30', situation: 'ENDED' },
  ).goal
  const nextYear = benchPress(
    { pace: { situation: 'NOT_STARTED' } },
    { startDate: '2028-01-01', deadline: '2028-12-31', situation: 'NOT_STARTED' },
  ).goal
  openYear(lastYear, nextYear)

  expect(screen.queryByTestId('column')).toBeNull()
  expect(screen.queryByText('hoje')).toBeNull()
  expect(screen.getByRole('heading', { name: 'Nenhuma meta em andamento.' })).toBeTruthy()
})

test('sem metas, convida a criar a primeira', () => {
  openYear()

  expect(screen.getByRole('heading', { name: 'Crie sua primeira meta' })).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Criar meta' }).getAttribute('href')).toBe('/metas/nova')
})

const registerHref = () => screen.queryByRole('link', { name: 'Registrar progresso' })?.getAttribute('href')
const upcoming = benchPress(
  { pace: { current: 30, situation: 'NOT_STARTED' } },
  { id: 3, startDate: '2027-09-01', situation: 'NOT_STARTED' },
).goal

test('registrar progresso pergunta o que registrar quando há mais de uma opção', () => {
  openYear(benchPress().goal, english)
  expect(registerHref()).toBe('/metas/registrar')
})

test('uma meta só, mas com várias medidas, também pergunta', () => {
  openYear(english)
  expect(registerHref()).toBe('/metas/registrar')
})

test('registrar progresso vai direto quando só há uma opção', () => {
  openYear(benchPress().goal, upcoming)
  expect(registerHref()).toBe('/metas/1/medidas/1')
})

test('meta de etapas conta como uma opção', () => {
  openYear(stepGoal(6))
  expect(registerHref()).toBe('/metas/3')
  cleanup()

  openYear(stepGoal(6), benchPress().goal)
  expect(registerHref()).toBe('/metas/registrar')
})

test('antes de qualquer meta começar, não há o que registrar', () => {
  openYear(upcoming)
  expect(registerHref()).toBeUndefined()
})
