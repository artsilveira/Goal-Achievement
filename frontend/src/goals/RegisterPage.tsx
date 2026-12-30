import { Link, Navigate, useOutletContext } from 'react-router'
import type { GoalSummary } from '../types.ts'
import type { GoalsContext } from './GoalsLayout.tsx'

type RegisterLink = { text: string; to: string; state?: { register: true } }

/** Metas e medidas na mesma lista, para escolher com um toque só. */
export function RegisterPage() {
  const { goals } = useOutletContext<GoalsContext>()
  const options = goals.map((goal) => ({ goal, links: registerLinks(goal) })).filter(({ links }) => links.length > 0)
  if (options.length === 0) return <Navigate to="/hoje" replace />

  return (
    <div className="narrow">
      <h1 className="title mb-4">O que você quer registrar?</h1>
      <ul className="mb-4">
        {options.map(({ goal, links }) => (
          <li key={goal.id} className="border-t border-line py-3">
            {links.length > 1 && <h2 className="text-sm text-muted">{goal.name}</h2>}
            {links.map(({ text, to, state }) => (
              // Toma o lugar da pergunta no histórico, para o botão voltar levar a hoje.
              <Link key={to} className="link block py-2" to={to} state={state} replace>
                {text}
              </Link>
            ))}
          </li>
        ))}
      </ul>
      <Link className="mt-auto py-3 text-center text-muted" to="/hoje" replace>
        Cancelar
      </Link>
    </div>
  )
}

/**
 * O que a meta aceita registrar agora. A medida já abre com o formulário; a meta de etapas abre a própria
 * tela, onde está o botão de concluir. Antes do início, ou com todas as etapas concluídas, não há nada.
 */
export function registerLinks({ id, name, situation, measures, stepsPace }: GoalSummary): RegisterLink[] {
  if (situation === 'NOT_STARTED') return []
  if (stepsPace) return situation === 'REACHED' ? [] : [{ text: name, to: `/metas/${id}` }]
  return measures.map((measure) => ({
    text: measures.length === 1 ? name : measure.name,
    to: `/metas/${id}/medidas/${measure.id}`,
    state: { register: true },
  }))
}
