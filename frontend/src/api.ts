import type { CurrentUser } from './types.ts'

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

type RequestOptions = { method?: string; json?: unknown; form?: Record<string, string> }

const sessionListeners = new Set<() => void>()
const slowListeners = new Set<(isSlow: boolean) => void>()
const SLOW_AFTER_MS = 5_000
let slowRequests = 0

/** Chama o ouvinte quando a API recusa um pedido porque a sessão terminou. */
export function onSessionExpired(listener: () => void) {
  sessionListeners.add(listener)
  return () => {
    sessionListeners.delete(listener)
  }
}

/** Avisa quando algum pedido passa de 5 segundos sem resposta, e quando o último deles termina. */
export function onSlowRequest(listener: (isSlow: boolean) => void) {
  slowListeners.add(listener)
  return () => {
    slowListeners.delete(listener)
  }
}

function changeSlowRequests(change: number) {
  const wasSlow = slowRequests > 0
  slowRequests += change
  const isSlow = slowRequests > 0
  if (wasSlow !== isSlow) slowListeners.forEach((listener) => listener(isSlow))
}

export async function request<T>(path: string, { method = 'GET', json, form }: RequestOptions = {}): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' })
  const csrfToken = readCookie('XSRF-TOKEN')
  if (method !== 'GET' && csrfToken) headers.set('X-XSRF-TOKEN', csrfToken)
  if (json !== undefined) headers.set('Content-Type', 'application/json')
  const body = json !== undefined ? JSON.stringify(json) : form && new URLSearchParams(form)

  let response: Response
  let isSlow = false
  const slowTimer = setTimeout(() => {
    isSlow = true
    changeSlowRequests(+1)
  }, SLOW_AFTER_MS)
  try {
    response = await fetch(path, { method, headers, body })
  } catch {
    throw new ApiError(0, 'Sem conexão. Confira a internet e tente de novo.')
  } finally {
    clearTimeout(slowTimer)
    if (isSlow) changeSlowRequests(-1)
  }

  if (response.ok) {
    const text = await response.text()
    return (text ? JSON.parse(text) : undefined) as T
  }
  if (response.status === 401 && !path.startsWith('/api/auth/')) {
    sessionListeners.forEach((listener) => listener())
  }
  throw new ApiError(response.status, await readDetail(response))
}

/** Devolve null quando ninguém entrou. Também renova o token CSRF, que o Spring troca ao entrar e ao sair. */
export async function currentUser(): Promise<CurrentUser | null> {
  try {
    return await request<CurrentUser>('/api/auth/me')
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}

export async function login(email: string, password: string): Promise<CurrentUser> {
  await request('/api/auth/login', { method: 'POST', form: { email, password } })
  return request<CurrentUser>('/api/auth/me')
}

export async function register(email: string, password: string): Promise<CurrentUser> {
  await request('/api/auth/register', { method: 'POST', json: { email, password } })
  return login(email, password)
}

export async function logout(): Promise<void> {
  await request('/api/auth/logout', { method: 'POST' })
  await currentUser()
}

function readCookie(name: string) {
  const cookie = document.cookie.split('; ').find((item) => item.startsWith(`${name}=`))
  return cookie && decodeURIComponent(cookie.slice(name.length + 1))
}

async function readDetail(response: Response): Promise<string> {
  try {
    const problem = (await response.json()) as { detail?: string }
    if (problem.detail) return problem.detail
  } catch {
    // Sem JSON na resposta, como em um erro do proxy: fica a mensagem geral.
  }
  return 'Algo deu errado. Tente de novo em instantes.'
}
