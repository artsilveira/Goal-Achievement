import { useEffect, useState } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router'
import { currentUser, logout, onSessionExpired } from './api.ts'
import { AuthPage } from './auth/AuthPage.tsx'
import { EditGoalPage } from './goals/EditGoalPage.tsx'
import { FrequencyPage } from './goals/FrequencyPage.tsx'
import { GoalPage } from './goals/GoalPage.tsx'
import { GoalsLayout } from './goals/GoalsLayout.tsx'
import { GoalsPage } from './goals/GoalsPage.tsx'
import { NewGoalPage } from './goals/NewGoalPage.tsx'
import { RegisterPage } from './goals/RegisterPage.tsx'
import { YearPage } from './goals/YearPage.tsx'

type Session =
  | { status: 'loading' }
  | { status: 'failed'; message: string }
  | { status: 'out'; notice?: string }
  | { status: 'in' }

/** O HashRouter guarda a rota depois do #, então o backend não precisa conhecer as telas do React. */
export function App() {
  const [session, setSession] = useState<Session>({ status: 'loading' })

  async function loadSession() {
    setSession({ status: 'loading' })
    try {
      const user = await currentUser()
      setSession(user ? { status: 'in' } : { status: 'out' })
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
    const enter = () => setSession({ status: 'in' })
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
    try {
      await logout()
      setSession({ status: 'out' })
    } catch (failure) {
      setSession({ status: 'failed', message: (failure as Error).message })
    }
  }

  return (
    <HashRouter>
      <Routes>
        <Route element={<GoalsLayout onLeave={leave} />}>
          <Route path="/ano" element={<YearPage />} />
          <Route path="/metas" element={<GoalsPage />} />
          <Route path="/metas/nova" element={<NewGoalPage />} />
          <Route path="/metas/:goalId" element={<GoalPage />} />
          <Route path="/metas/:goalId/editar" element={<EditGoalPage />} />
          <Route path="/metas/:goalId/medidas/:measureId" element={<GoalPage />} />
          <Route path="/frequencia" element={<FrequencyPage />} />
          <Route path="/registrar" element={<RegisterPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/ano" replace />} />
      </Routes>
    </HashRouter>
  )
}
