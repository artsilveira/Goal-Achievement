import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useLocation, useNavigate } from 'react-router'
import { formatShortDay, formatValue } from '../format.ts'
import { dailyMessage, headline, messageAfterEntry, type Message } from '../messages.ts'
import type { Entry, EntryResult, Goal, Measure } from '../types.ts'
import { ChangeDeadlineLink } from './ChangeDeadlineLink.tsx'
import { EntryForm } from './EntryForm.tsx'
import { PaceChart } from './PaceChart.tsx'

const RECENT_ENTRIES = 3
export const TONE_CLASS: Record<Message['tone'], string> = { good: 'text-good', late: 'text-late', calm: '' }

type Props = { goal: Goal; measure: Measure; onGoalChange: (goal: Goal) => void }

export function MeasurePanel({ goal, measure, onGoalChange }: Props) {
  const { pathname, state } = useLocation()
  const navigate = useNavigate()
  const opensRegistering = state?.register === true
  // O registro em correção, ou 'new' para um registro novo.
  const [openForm, setOpenForm] = useState<Entry | 'new' | undefined>(opensRegistering ? 'new' : undefined)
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
    flushSync(() => setOpenForm(undefined))
    registerButton.current?.focus()
  }

  function showResult(result: EntryResult) {
    setLastResult(result)
    onGoalChange(result.goal)
    closeForm()
  }

  function showDeletion(changed: Goal) {
    setLastResult(undefined)
    onGoalChange(changed)
    closeForm()
  }

  return (
    <>
      {measure.name !== goal.name && <p className="text-muted">{measure.name}</p>}
      <h1 className="title">{headline(goal, measure)}</h1>
      <div className="two-columns">
        <PaceChart goal={goal} measure={measure} />
        <div className="flex flex-1 flex-col lg:mt-4">
          <p aria-live="polite">
            {!openForm && (
              <>
                <strong className={TONE_CLASS[message.tone]}>{message.lead}</strong> {message.rest}
              </>
            )}
          </p>

          {openForm ? (
            <EntryForm
              goal={goal}
              measure={measure}
              entry={openForm === 'new' ? undefined : openForm}
              onSaved={showResult}
              onDeleted={showDeletion}
              onCancel={closeForm}
            />
          ) : (
            <>
              <ChangeDeadlineLink goal={goal} />
              <EntryHistory goal={goal} measure={measure} onCorrect={setOpenForm} />
              {measure.pace.situation !== 'NOT_STARTED' && (
                <button ref={registerButton} className="button mt-auto" onClick={() => setOpenForm('new')}>
                  Registrar
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </>
  )
}

type EntryHistoryProps = { goal: Goal; measure: Measure; onCorrect: (entry: Entry) => void }

function EntryHistory({ goal, measure, onCorrect }: EntryHistoryProps) {
  const [showAll, setShowAll] = useState(false)
  const table = useRef<HTMLTableElement>(null)
  const newestFirst = measure.entries.toReversed()
  if (newestFirst.length === 0) return null
  const visibleEntries = showAll ? newestFirst : newestFirst.slice(0, RECENT_ENTRIES)

  /** O botão tocado some, então o foco vai para o primeiro registro que apareceu. */
  function showAllEntries() {
    flushSync(() => setShowAll(true))
    table.current?.querySelectorAll('button')[RECENT_ENTRIES].focus()
  }

  return (
    <div className="mt-4 mb-6">
      <table ref={table} className="w-full text-sm">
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
            // A linha inteira aceita o toque. O botão é para teclado e leitor de tela, e o clique dele sobe até aqui.
            <tr
              key={entry.date}
              className="cursor-pointer border-t border-line align-baseline text-muted"
              onClick={() => onCorrect(entry)}
            >
              <td className="py-2 pr-5 whitespace-nowrap">
                <button
                  className="link font-normal"
                  aria-label={`Corrigir registro de ${formatShortDay(entry.date, goal.today)}`}
                >
                  {formatShortDay(entry.date, goal.today)}
                </button>
              </td>
              <td className="py-2 pr-5 font-semibold whitespace-nowrap text-ink">
                {formatValue(entry.value, measure.unit)}
              </td>
              <td className="w-full py-2 wrap-anywhere">{entry.note}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!showAll && newestFirst.length > RECENT_ENTRIES && (
        <button className="link mt-2 text-sm" onClick={showAllEntries}>
          Ver todos os {newestFirst.length} registros
        </button>
      )}
    </div>
  )
}
