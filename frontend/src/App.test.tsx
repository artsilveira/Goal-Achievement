import { render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from './App.tsx'
import { currentUser, request } from './api.ts'
import { benchPress, testGoal } from './testGoals.ts'

vi.mock('./api.ts', async (original) => ({ ...(await original()), currentUser: vi.fn(), request: vi.fn() }))

const goals = [benchPress().goal, testGoal([{}, {}], { id: 2, name: 'Inglês' })]

beforeEach(() => {
  // O jsdom não tem scrollIntoView.
  Element.prototype.scrollIntoView = vi.fn()
  vi.mocked(currentUser).mockResolvedValue({ email: 'ana@exemplo.com' })
  vi.mocked(request).mockImplementation(async (path) => (path === '/api/goals' ? goals : goals[0]))
})

afterEach(() => {
  vi.resetAllMocks()
  window.location.hash = ''
})

async function openTabs(hash: string) {
  window.location.hash = hash
  render(<App />)
  const links = within(await screen.findByRole('navigation', { name: 'Metas' })).getAllByRole('link')
  return {
    names: links.map((link) => link.textContent),
    open: links.filter((link) => link.getAttribute('aria-current') === 'page').map((link) => link.textContent),
  }
}

test.each(['', '#/entrar'])('o app abre na aba Ano, partindo de "%s"', async (hash) => {
  const { names, open } = await openTabs(hash)

  expect(names).toEqual(['Ano', 'Frequência', 'Supino', 'Inglês', 'Nova meta'])
  expect(open).toEqual(['Ano'])
  expect(screen.getByRole('heading', { name: /ainda está em/ })).toBeTruthy()
})

test('com uma meta aberta, só a aba dela fica marcada', async () => {
  const { open } = await openTabs('#/metas/1')

  expect(open).toEqual(['Supino'])
})
