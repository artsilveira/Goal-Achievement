import { render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from './App.tsx'
import { currentUser, request } from './api.ts'
import { benchPress, testGoal } from './testGoals.ts'
import { testHabit, testMonth } from './testHabits.ts'

vi.mock('./api.ts', async (original) => ({ ...(await original()), currentUser: vi.fn(), request: vi.fn() }))

const goals = [benchPress().goal, testGoal([{}, {}], { id: 2, name: 'Inglês' })]

beforeEach(() => {
  vi.mocked(currentUser).mockResolvedValue({ email: 'ana@exemplo.com' })
  vi.mocked(request).mockImplementation(async (path) => {
    if (path === '/api/goals') return goals
    if (path === '/api/habits') return [testHabit()]
    return path.startsWith('/api/months/') ? testMonth() : goals[0]
  })
})

afterEach(() => {
  vi.resetAllMocks()
  window.location.hash = ''
})

async function openTabs(hash: string) {
  window.location.hash = hash
  render(<App />)
  const links = within(await screen.findByRole('navigation', { name: 'Principal' })).getAllByRole('link')
  return {
    names: links.map((link) => link.textContent),
    open: links.filter((link) => link.getAttribute('aria-current') === 'page').map((link) => link.textContent),
  }
}

// Os dois últimos são telas antigas, que podem estar nos favoritos.
test.each(['', '#/entrar', '#/ano', '#/frequencia'])('o app abre na aba Hoje, partindo de "%s"', async (hash) => {
  const { names, open } = await openTabs(hash)

  expect(names).toEqual(['Hoje', 'Mês', 'Metas'])
  expect(open).toEqual(['Hoje'])
  expect(await screen.findByRole('heading', { name: 'Como foi o dia?' })).toBeTruthy()
})

test.each([
  ['#/hoje/habitos', 'Hoje', 'Seus hábitos'],
  ['#/hoje/habitos/novo', 'Hoje', 'Novo hábito'],
  ['#/hoje/habitos/1', 'Hoje', 'Editar hábito'],
  ['#/mes', 'Mês', /^\S+ de \d{4}$/],
  ['#/mes/2027-05', 'Mês', 'Maio de 2027'],
  ['#/mes/dia/2027-05-31', 'Mês', /^Segunda, 31 de maio/],
  ['#/metas', 'Metas', 'Suas metas'],
  ['#/metas/ano', 'Metas', /ainda está em/],
  ['#/metas/1', 'Metas', /^33 kg/],
  ['#/metas/1/editar', 'Metas', 'Editar meta'],
  ['#/metas/nova', 'Metas', 'Nova meta'],
])('"%s" abre a sua tela na aba %s', async (hash, tab, heading) => {
  const { open } = await openTabs(hash)

  expect(open).toEqual([tab])
  expect(await screen.findByRole('heading', { name: heading })).toBeTruthy()
})
