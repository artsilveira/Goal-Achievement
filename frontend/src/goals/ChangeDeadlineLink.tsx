import { Link } from 'react-router'
import type { Goal } from '../types.ts'

/** Só aparece quando o prazo terminou sem a meta ser batida. */
export function ChangeDeadlineLink({ goal }: { goal: Goal }) {
  if (goal.situation !== 'ENDED') return null
  return (
    <Link className="link mt-2 self-start py-1" to={`/metas/${goal.id}/editar`}>
      Mudar o prazo
    </Link>
  )
}
