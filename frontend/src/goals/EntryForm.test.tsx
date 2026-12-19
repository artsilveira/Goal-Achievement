import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ApiError, request } from '../api.ts'
import { benchPress } from '../testGoals.ts'
import type { EntryResult } from '../types.ts'
import { EntryForm } from './EntryForm.tsx'

vi.mock('../api.ts', async (original) => ({ ...(await original()), request: vi.fn() }))

const requestMock = vi.mocked(request)
const onSaved = vi.fn()
const onCancel = vi.fn()
const { goal, measure } = benchPress()
const result: EntryResult = { goal, change: null }

beforeEach(() => {
  requestMock.mockResolvedValue(result)
})

afterEach(() => {
  vi.resetAllMocks()
})

function openForm(openMeasure = measure) {
  render(<EntryForm goal={goal} measure={openMeasure} onSaved={onSaved} onDeleted={vi.fn()} onCancel={onCancel} />)
  return userEvent.setup()
}

const valueField = () => screen.getByLabelText<HTMLInputElement>('Carga de cada lado, em kg')
const saveButton = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Registrar' })

async function typeValue(user: ReturnType<typeof userEvent.setup>, value: string) {
  await user.clear(valueField())
  await user.type(valueField(), value)
}

test('abre com o valor atual, e os botões mudam de 1 em 1', async () => {
  const user = openForm()
  expect(valueField().value).toBe('33')

  await user.click(screen.getByRole('button', { name: 'Aumentar 1' }))
  expect(valueField().value).toBe('34')

  await typeValue(user, '31,25')
  await user.click(screen.getByRole('button', { name: 'Diminuir 1' }))
  expect(valueField().value).toBe('30,25')
})

test('registra hoje por padrão, com vírgula e observação', async () => {
  const user = openForm()
  await typeValue(user, '31,25')
  await user.type(screen.getByLabelText('Observação, se quiser'), 'dormi mal')

  await user.click(saveButton())

  expect(requestMock).toHaveBeenCalledExactlyOnceWith('/api/measures/1/entries/2027-06-15', {
    method: 'PUT',
    json: { value: 31.25, note: 'dormi mal' },
  })
  expect(onSaved).toHaveBeenCalledExactlyOnceWith(result)
})

test('registra em outro dia, entre o início da meta e hoje', async () => {
  const user = openForm()
  const date = screen.getByLabelText<HTMLInputElement>('Data')
  expect([date.min, date.max]).toEqual(['2027-01-01', '2027-06-15'])

  fireEvent.change(date, { target: { value: '2027-05-15' } })
  await user.click(saveButton())

  expect(requestMock.mock.calls[0][0]).toBe('/api/measures/1/entries/2027-05-15')
})

test('se hoje já tem registro, abre com ele para corrigir', () => {
  openForm(benchPress({ entries: [{ date: '2027-06-15', value: 31, note: 'dormi mal' }] }).measure)

  expect(valueField().value).toBe('31')
  expect(screen.getByLabelText<HTMLInputElement>('Observação, se quiser').value).toBe('dormi mal')
})

test('ao trocar a data, a observação de hoje não vai para o outro dia', () => {
  openForm(
    benchPress({
      entries: [
        { date: '2027-06-12', value: 32, note: 'bom treino' },
        { date: '2027-06-15', value: 31, note: 'dormi mal' },
      ],
    }).measure,
  )
  const note = screen.getByLabelText<HTMLInputElement>('Observação, se quiser')

  fireEvent.change(screen.getByLabelText('Data'), { target: { value: '2027-06-12' } })
  expect([valueField().value, note.value]).toEqual(['32', 'bom treino'])

  fireEvent.change(screen.getByLabelText('Data'), { target: { value: '2027-06-01' } })
  expect([valueField().value, note.value]).toEqual(['33', ''])
})

test('ao trocar a data, o que já foi digitado continua', async () => {
  const user = openForm()
  await typeValue(user, '34')
  await user.type(screen.getByLabelText('Observação, se quiser'), 'novo')

  fireEvent.change(screen.getByLabelText('Data'), { target: { value: '2027-06-12' } })

  expect(valueField().value).toBe('34')
  expect(screen.getByLabelText<HTMLInputElement>('Observação, se quiser').value).toBe('novo')
})

test('avisa quando o registro vai substituir outro', () => {
  openForm()
  expect(screen.queryByText(/substitui/)).toBeNull()

  fireEvent.change(screen.getByLabelText('Data'), { target: { value: '2027-06-12' } })

  expect(screen.getByText('Este dia já tem 33 kg. O novo registro substitui o anterior.')).toBeTruthy()
})

test('dois toques enviam uma vez só', async () => {
  let finish!: (value: EntryResult) => void
  requestMock.mockReturnValue(new Promise((resolve) => (finish = resolve)))
  const user = openForm()

  await user.dblClick(saveButton())

  expect(saveButton().disabled).toBe(true)
  expect(requestMock).toHaveBeenCalledOnce()
  finish(result)
  await waitFor(() => expect(onSaved).toHaveBeenCalledOnce())
})

test('sem internet, avisa e mantém o que foi digitado', async () => {
  requestMock.mockRejectedValue(new ApiError(0, 'Sem conexão. Confira a internet e tente de novo.'))
  const user = openForm()
  await typeValue(user, '34')
  await user.type(screen.getByLabelText('Observação, se quiser'), 'bom treino')

  await user.click(saveButton())

  expect((await screen.findByRole('alert')).textContent).toBe('Sem conexão. Confira a internet e tente de novo.')
  expect(valueField().value).toBe('34')
  expect(screen.getByLabelText<HTMLInputElement>('Observação, se quiser').value).toBe('bom treino')
  expect(saveButton().disabled).toBe(false)
  expect(onSaved).not.toHaveBeenCalled()
})

test('recusa o que não é número sem chamar a API', async () => {
  const user = openForm()
  await typeValue(user, '31,255')

  await user.click(saveButton())

  expect(screen.getByRole('alert').textContent).toBe('Digite um número com até 2 casas decimais.')
  expect(requestMock).not.toHaveBeenCalled()
})

test('cancelar fecha sem enviar', async () => {
  const user = openForm()

  await user.click(screen.getByRole('button', { name: 'Cancelar' }))

  expect(onCancel).toHaveBeenCalledOnce()
  expect(requestMock).not.toHaveBeenCalled()
})
