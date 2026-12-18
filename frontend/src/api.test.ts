import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ApiError, login, onSessionExpired, request } from './api.ts'

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  document.cookie = 'XSRF-TOKEN=token-de-teste'
})

afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllGlobals()
})

function respond(status: number, body?: unknown) {
  fetchMock.mockResolvedValueOnce(new Response(body === undefined ? null : JSON.stringify(body), { status }))
}

function sentHeaders(call = 0) {
  return new Headers(fetchMock.mock.calls[call][1]?.headers)
}

test('envia JSON com o token CSRF e devolve a resposta', async () => {
  respond(201, { id: 7 })

  const goal = await request<{ id: number }>('/api/goals', { method: 'POST', json: { name: 'Supino' } })

  expect(goal).toEqual({ id: 7 })
  expect(sentHeaders().get('X-XSRF-TOKEN')).toBe('token-de-teste')
  expect(sentHeaders().get('Content-Type')).toBe('application/json')
  expect(fetchMock.mock.calls[0][1]?.body).toBe('{"name":"Supino"}')
})

test('aceita resposta sem corpo', async () => {
  respond(204)

  expect(await request('/api/auth/logout', { method: 'POST' })).toBeUndefined()
})

test('usa a mensagem que veio da API', async () => {
  respond(400, { detail: 'A data não pode ser no futuro.' })

  const error = await request('/api/goals').catch((e: unknown) => e)

  expect(error).toBeInstanceOf(ApiError)
  expect(error).toMatchObject({ status: 400, message: 'A data não pode ser no futuro.' })
})

test('tem uma mensagem para erro sem explicação', async () => {
  fetchMock.mockResolvedValueOnce(new Response('<html>Bad gateway</html>', { status: 502 }))

  await expect(request('/api/goals')).rejects.toThrow('Algo deu errado. Tente de novo em instantes.')
})

test('explica a falha de rede', async () => {
  fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))

  await expect(request('/api/goals')).rejects.toThrow('Sem conexão. Confira a internet e tente de novo.')
})

test('avisa quando a sessão terminou, mas não quando a senha está errada', async () => {
  const listener = vi.fn()
  const stopListening = onSessionExpired(listener)

  respond(401, { detail: 'Email ou senha incorretos.' })
  await expect(login('ana@exemplo.com', 'errada')).rejects.toThrow('Email ou senha incorretos.')
  expect(listener).not.toHaveBeenCalled()

  respond(401)
  await expect(request('/api/goals')).rejects.toBeInstanceOf(ApiError)
  expect(listener).toHaveBeenCalledOnce()

  stopListening()
})

test('depois de entrar, busca a conta para receber o novo token CSRF', async () => {
  respond(204)
  respond(200, { email: 'ana@exemplo.com' })

  const user = await login('ana@exemplo.com', 'senha-de-teste')

  expect(user.email).toBe('ana@exemplo.com')
  expect(String(fetchMock.mock.calls[0][1]?.body)).toBe('email=ana%40exemplo.com&password=senha-de-teste')
  expect(fetchMock.mock.calls[1][0]).toBe('/api/auth/me')
})
