import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router'
import { expect, test } from 'vitest'
import { benchPress, testGoal } from '../testGoals.ts'
import type { GoalSummary } from '../types.ts'
import { RegisterPage } from './RegisterPage.tsx'

/** Mostra onde a pessoa chegou e com qual pedido. */
function Destination() {
  const { pathname, state } = useLocation()
  const navigate = useNavigate()
  return (
    <>
      <p>{`${pathname} ${JSON.stringify(state)}`}</p>
      <button onClick={() => navigate(-1)}>Voltar</button>
    </>
  )
}

function openRegister(...goals: GoalSummary[]) {
  render(
    <MemoryRouter initialEntries={['/metas', '/metas/registrar']}>
      <Routes>
        <Route path="/metas" element={<Outlet context={{ goals }} />}>
          <Route index element={<p>Tela Ano</p>} />
          <Route path="registrar" element={<RegisterPage />} />
          <Route path=":goalId/medidas/:measureId" element={<Destination />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
  return userEvent.setup()
}

const english = testGoal([{ name: 'Gramática' }, { name: 'Vocabulário' }], { id: 2, name: 'Inglês' })
const upcoming = benchPress({}, { id: 3, name: 'Corrida', startDate: '2027-09-01', situation: 'NOT_STARTED' }).goal

test('lista metas e medidas que já aceitam registro', () => {
  openRegister(benchPress().goal, english, upcoming)

  expect(screen.getByRole('heading', { name: 'O que você quer registrar?' })).toBeTruthy()
  expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual([
    'Supino',
    'Gramática',
    'Vocabulário',
    'Cancelar',
  ])
  expect(screen.getByRole('heading', { name: 'Inglês' })).toBeTruthy()
  expect(screen.queryByText('Corrida')).toBeNull()
})

test('escolher abre o registro da medida, e voltar leva ao ano', async () => {
  const user = openRegister(benchPress().goal, english)

  await user.click(screen.getByRole('link', { name: 'Vocabulário' }))
  expect(screen.getByText('/metas/2/medidas/2 {"register":true}')).toBeTruthy()

  await user.click(screen.getByRole('button', { name: 'Voltar' }))
  expect(screen.getByText('Tela Ano')).toBeTruthy()
})

test('cancelar volta ao ano', async () => {
  const user = openRegister(benchPress().goal)

  await user.click(screen.getByRole('link', { name: 'Cancelar' }))

  expect(screen.getByText('Tela Ano')).toBeTruthy()
})

test('sem nada para registrar, volta ao ano', () => {
  openRegister(upcoming)

  expect(screen.getByText('Tela Ano')).toBeTruthy()
})
