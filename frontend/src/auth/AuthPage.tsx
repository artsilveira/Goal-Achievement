import { useState, type SubmitEvent } from 'react'
import { Link } from 'react-router'
import { login, register } from '../api.ts'

type Props = {
  mode: 'login' | 'register'
  notice?: string
  onEnter: (email: string) => void
}

const TEXTS = {
  login: {
    title: 'Entrar',
    password: 'current-password',
    question: 'Ainda não tem conta?',
    other: { to: '/criar-conta', label: 'Criar conta' },
  },
  register: {
    title: 'Criar conta',
    password: 'new-password',
    question: 'Já tem conta?',
    other: { to: '/entrar', label: 'Entrar' },
  },
} as const

export function AuthPage({ mode, notice, onEnter }: Props) {
  const texts = TEXTS[mode]
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  async function submit(event: SubmitEvent) {
    event.preventDefault()
    setSending(true)
    setError('')
    try {
      const user = await (mode === 'login' ? login : register)(email, password)
      onEnter(user.email)
    } catch (failure) {
      setError((failure as Error).message)
      setSending(false)
    }
  }

  return (
    <main className="page justify-center">
      <h1 className="title mb-2">{texts.title}</h1>
      <p className="mb-6 text-muted">{notice ?? 'Acompanhe suas metas e veja se chega lá a tempo.'}</p>

      <form className="flex flex-col gap-4" onSubmit={submit}>
        <label className="field">
          Email
          <input
            className="input"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label className="field">
          Senha
          <input
            className="input"
            type="password"
            autoComplete={texts.password}
            minLength={mode === 'register' ? 8 : undefined}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          {mode === 'register' && <span className="text-sm font-normal text-muted">Pelo menos 8 caracteres.</span>}
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="button mt-2" disabled={sending}>
          {texts.title}
        </button>
      </form>

      <p className="mt-6 text-center text-muted">
        {texts.question}{' '}
        <Link className="link text-ink" to={texts.other.to}>
          {texts.other.label}
        </Link>
      </p>
    </main>
  )
}
