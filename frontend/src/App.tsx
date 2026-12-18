import { useEffect, useState } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router'
import { currentUser, logout, onSessionExpired } from './api.ts'
import { AuthPage } from './auth/AuthPage.tsx'

type Session =
  | { status: 'loading' }
  | { status: 'failed'; message: string }
  | { status: 'out'; notice?: string }
  | { status: 'in'; email: string }

/** O HashRouter guarda a rota depois do #, então o backend não precisa conhecer as telas do React. */
export function App() {
  const [session, setSession] = useState<Session>({ status: 'loading' })

  async function loadSession() {
    setSession({ status: 'loading' })
    try {
      const user = await currentUser()
      setSession(user ? { status: 'in', email: user.email } : { status: 'out' })
    } catch (failure) {
      setSession({ status: 'failed', message: (failure as Error).message })
    }
  }

  useEffect(() => {
    void loadSession()
    return onSessionExpired(() => setSession({ status: 'out', notice: 'Sua sessão terminou. Entre de novo.' }))
  }, [])

  if (session.status === 'loading') return <main className="page" aria-busy="true" />

  if (session.status === 'failed') {
    return (
      <main className="page justify-center gap-4">
        <p role="alert">{session.message}</p>
        <button className="button" onClick={loadSession}>
          Tentar de novo
        </button>
      </main>
    )
  }

  if (session.status === 'out') {
    const enter = (email: string) => setSession({ status: 'in', email })
    return (
      <HashRouter>
        <Routes>
          <Route path="/criar-conta" element={<AuthPage key="register" mode="register" onEnter={enter} />} />
          <Route path="/entrar" element={<AuthPage key="login" mode="login" notice={session.notice} onEnter={enter} />} />
          <Route path="*" element={<Navigate to="/entrar" replace />} />
        </Routes>
      </HashRouter>
    )
  }

  async function leave() {
    await logout()
    setSession({ status: 'out' })
  }

  return (
    <HashRouter>
      <Routes>
        <Route
          path="/metas"
          element={
            <main className="page">
              <p>{session.email}</p>
              <button className="link" onClick={leave}>
                Sair
              </button>
            </main>
          }
        />
        <Route path="*" element={<Navigate to="/metas" replace />} />
      </Routes>
    </HashRouter>
  )
}
