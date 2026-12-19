import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useLocation, useNavigate } from 'react-router'
import { formatShortDay, formatValue } from '../format.ts'
import { dailyMessage, headline, messageAfterEntry, type Message } from '../messages.ts'
import type { EntryResult, Goal, Measure } from '../types.ts'
import { EntryForm } from './EntryForm.tsx'
import { PaceChart } from './PaceChart.tsx'

const RECENT_ENTRIES = 3
export const TONE_CLASS: Record<Message['tone'], string> = { good: 'text-good', late: 'text-late', calm: '' }

type Props = { goal: Goal; measure: Measure; onGoalChange: (goal: Goal) => void }

export function MeasurePanel({ goal, measure, onGoalChange }: Props) {
  const { pathname, state } = useLocation()
  const navigate = useNavigate()
  const opensRegistering = state?.register === true
  const [registering, setRegistering] = useState(opensRegistering)
  const [lastResult, setLastResult] = useState<EntryResult>()
  const registerButton = useRef<HTMLButtonElement>(null)
  // A mensagem fala de hoje, então não vale mais se a tela atravessou a noite aberta.
  const lastChange = lastResult?.goal.today === goal.today ? lastResult.change : null
  const message = lastChange ? messageAfterEntry(goal, measure, lastChange) : dailyMessage(goal, measure)

  // O pedido vale uma vez só: sem isto, voltar a esta tela abriria o formulário de novo. Apagar ao
  // fechar o formulário não serve, porque um registro lento puxaria de volta quem já mudou de aba.
  useEffect(() => {
    if (opensRegistering) navigate(pathname, { replace: true, state: null })
  }, [])

  /** O formulário some com o foco dentro dele; sem isto, quem usa teclado voltaria ao topo da página. */
  function closeForm() {
    flushSync(() => setRegistering(false))
    registerButton.current?.focus()
  }

  function showResult(result: EntryResult) {
    setLastResult(result)
    onGoalChange(result.goal)
    closeForm()
  }

  return (
    <>
      <p className="text-muted">{measure.name}</p>
      <h1 className="title">{headline(goal, measure)}</h1>
      <PaceChart goal={goal} measure={measure} />

      <p aria-live="polite">
        {!registering && (
          <>
            <strong className={TONE_CLASS[message.tone]}>{message.lead}</strong> {message.rest}
          </>
        )}
      </p>

      {registering ? (
        <EntryForm goal={goal} measure={measure} onSaved={showResult} onCancel={closeForm} />
      ) : (
        <>
          <EntryHistory goal={goal} measure={measure} />
          {measure.pace.situation !== 'NOT_STARTED' && (
            <button ref={registerButton} className="button mt-auto" onClick={() => setRegistering(true)}>
              Registrar
            </button>
          )}
        </>
      )}
    </>
  )
}

function EntryHistory({ goal, measure }: { goal: Goal; measure: Measure }) {
  const [showAll, setShowAll] = useState(false)
  const newestFirst = measure.entries.toReversed()
  if (newestFirst.length === 0) return null
  const visibleEntries = showAll ? newestFirst : newestFirst.slice(0, RECENT_ENTRIES)

  return (
    <div className="mt-4 mb-6">
      <table className="w-full text-sm">
        <caption className="sr-only">Registros</caption>
        <thead className="sr-only">
          <tr>
            <th>Data</th>
            <th>Valor</th>
            <th>Observação</th>
          </tr>
        </thead>
        <tbody>
          {visibleEntries.map((entry) => (
            <tr key={entry.date} className="border-t border-line align-baseline text-muted">
              <td className="py-2 pr-5 whitespace-nowrap">{formatShortDay(entry.date, goal.today)}</td>
              <td className="py-2 pr-5 font-bold whitespace-nowrap text-ink">{formatValue(entry.value, measure.unit)}</td>
              <td className="w-full py-2 wrap-anywhere">{entry.note}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!showAll && newestFirst.length > RECENT_ENTRIES && (
        <button className="link mt-2 text-sm" onClick={() => setShowAll(true)}>
          Ver todos os {newestFirst.length} registros
        </button>
      )}
    </div>
  )
}
