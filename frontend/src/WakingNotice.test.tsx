import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { request } from './api.ts'
import { WakingNotice } from './WakingNotice.tsx'

const fetchMock = vi.fn<typeof fetch>()
const NOTICE = 'Está demorando mais que o normal. O servidor pode estar acordando, o que leva até 1 minuto.'

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

/** Um pedido que só responde quando o teste mandar. */
function pendingResponse() {
  let answer!: (response: Response) => void
  let fail!: (error: Error) => void
  fetchMock.mockImplementationOnce(
    () =>
      new Promise<Response>((resolve, reject) => {
        answer = resolve
        fail = reject
      }),
  )
  return { answer: () => answer(new Response(null, { status: 204 })), fail: () => fail(new TypeError('falhou')) }
}

async function wait(ms: number) {
  await act(() => vi.advanceTimersByTimeAsync(ms))
}

test('não aparece em pedidos rápidos', async () => {
  render(<WakingNotice />)
  const pending = pendingResponse()
  const sent = request('/api/goals')

  await wait(4_000)
  pending.answer()
  await act(() => sent)
  await wait(5_000)

  expect(screen.queryByText(NOTICE)).toBeNull()
})

test('aparece depois de 5 segundos e some quando a resposta chega', async () => {
  render(<WakingNotice />)
  const pending = pendingResponse()
  const sent = request('/api/goals')

  await wait(5_000)
  expect(screen.getByRole('status').textContent).toBe(NOTICE)

  pending.answer()
  await act(() => sent)
  expect(screen.queryByText(NOTICE)).toBeNull()
})

test('some também quando o pedido falha', async () => {
  render(<WakingNotice />)
  const pending = pendingResponse()
  const sent = request('/api/goals').catch(() => undefined)

  await wait(5_000)
  pending.fail()
  await act(() => sent)

  expect(screen.queryByText(NOTICE)).toBeNull()
})

test('com dois pedidos lentos, some só depois do último', async () => {
  render(<WakingNotice />)
  const first = pendingResponse()
  const firstSent = request('/api/goals')
  const second = pendingResponse()
  const secondSent = request('/api/goals/1')

  await wait(5_000)
  first.answer()
  await act(() => firstSent)
  expect(screen.getByRole('status').textContent).toBe(NOTICE)

  second.answer()
  await act(() => secondSent)
  expect(screen.queryByText(NOTICE)).toBeNull()
})
