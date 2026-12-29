import { render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from './App.tsx'
import { currentUser, request } from './api.ts'
import { benchPress, testGoal } from './testGoals.ts'

vi.mock('./api.ts', async (original) => ({ ...(await original()), currentUser: vi.fn(), request: vi.fn() }))

const goals = [benchPress().goal, testGoal([{}, {}], { id: 2, name: 'Inglês' })]

beforeEach(() => {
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
  const links = within(await screen.findByRole('navigation', { name: 'Principal' })).getAllByRole('link')
  return {
    names: links.map((link) => link.textContent),
    open: links.filter((link) => link.getAttribute('aria-current') === 'page').map((link) => link.textContent),
  }
}

test.each(['', '#/entrar'])('o app abre na aba Ano, partindo de "%s"', async (hash) => {
  const { names, open } = await openTabs(hash)

  expect(names).toEqual(['Ano', 'Metas', 'Frequência'])
  expect(open).toEqual(['Ano'])
  expect(screen.getByRole('heading', { name: /ainda está em/ })).toBeTruthy()
})

test.each(['#/metas', '#/metas/1', '#/metas/1/editar', '#/metas/nova'])('em "%s", a aba marcada é Metas', async (hash) => {
  const { open } = await openTabs(hash)

  expect(open).toEqual(['Metas'])
})
