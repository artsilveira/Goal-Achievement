import { useRef, useState, type SubmitEvent } from 'react'
import { flushSync } from 'react-dom'
import { Link, useNavigate, useOutletContext, useParams } from 'react-router'
import { formatDay, todayInSaoPaulo } from '../format.ts'
import { Confirmation } from '../goals/Confirmation.tsx'
import type { GoalsContext } from '../goals/GoalsLayout.tsx'
import { useFailure } from '../goals/useFailure.ts'
import type { EditedHabit, Habit, NewHabit } from '../types.ts'
import { LoadFailure } from '../LoadFailure.tsx'
import { save } from './requests.ts'
import { useHabits } from './useHabits.ts'

const LIST = '/hoje/habitos'

export function NewHabitPage() {
  return <HabitForm />
}

export function EditHabitPage() {
  const habitId = Number(useParams().habitId)
  const { habits, error, reload } = useHabits()

  if (!habits) return error ? <LoadFailure message={error} onRetry={reload} /> : <div aria-busy="true" />
  const habit = habits.find(({ id }) => id === habitId)
  return habit ? <HabitForm habit={habit} /> : <p role="alert">Hábito não encontrado.</p>
}

/** Sem hábito, cria um. O início só se escolhe na criação, e o último dia só depois. */
function HabitForm({ habit }: { habit?: Habit }) {
  const navigate = useNavigate()
  const [name, setName] = useState(habit?.name ?? '')
  const [goalId, setGoalId] = useState(habit?.goalId ?? null)
  const [startDate, setStartDate] = useState(todayInSaoPaulo)
  const [endDate, setEndDate] = useState(habit?.endDate ?? '')
  const [sending, setSending] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const { error, setError, fail, isOpen } = useFailure(name)
  const deleteButton = useRef<HTMLButtonElement>(null)

  function submit(event: SubmitEvent) {
    event.preventDefault()
    if (habit) {
      const edited: EditedHabit = { name, goalId, endDate: endDate || null }
      return send(() => save(`/api/habits/${habit.id}`, { method: 'PUT', json: edited }), LIST)
    }
    const created: NewHabit = { name, goalId, startDate }
    const nextPath = startDate > todayInSaoPaulo() ? LIST : '/hoje'
    return send(() => save('/api/habits', { method: 'POST', json: created }), nextPath)
  }

  /** Quem saiu da tela antes da resposta não é puxado de volta. */
  async function send(change: () => Promise<void>, nextPath: string) {
    setSending(true)
    setError('')
    try {
      await change()
      if (isOpen.current) navigate(nextPath, { replace: true })
    } catch (failure) {
      fail(failure)
      setSending(false)
    }
  }

  /** A confirmação some com o foco dentro dela, então ele volta ao botão que a abriu. */
  function cancelConfirmation() {
    flushSync(() => setConfirming(false))
    deleteButton.current?.focus()
  }

  return (
    <form className="flex flex-1 flex-col gap-4" onSubmit={submit} onChange={() => setConfirming(false)}>
      <h1 className="title">{habit ? 'Editar hábito' : 'Novo hábito'}</h1>

      <label className="field">
        Nome do hábito
        <input
          className="input"
          maxLength={40}
          placeholder="Ex.: Ler"
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <GoalField goalId={goalId} onChange={setGoalId} />
      {habit ? (
        <div>
          <label className="field">
            Último dia, se quiser parar
            <input
              className="input"
              type="date"
              min={habit.startDate}
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
            />
          </label>
          <p className="mt-1.5 text-sm text-muted">
            Em branco, o hábito continua. O início, {formatDay(habit.startDate, habit.today)}, não muda.
          </p>
        </div>
      ) : (
        <label className="field">
          Início
          <input
            className="input"
            type="date"
            required
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
          />
        </label>
      )}

      <div className="mt-auto pt-4">
        {error && (
          <p className="error mb-3" role="alert">
            {error}
          </p>
        )}
        {habit && confirming ? (
          <Confirmation
            question={`Isto apaga ${habit.name} e todo o histórico.`}
            action="Excluir"
            busy={sending}
            onConfirm={() => send(() => save(`/api/habits/${habit.id}`, { method: 'DELETE' }), LIST)}
            onCancel={cancelConfirmation}
          />
        ) : (
          <>
            <button className="button" disabled={sending}>
              {habit ? 'Salvar' : 'Criar hábito'}
            </button>
            <Link className="block w-full pt-3 text-center text-muted" to={habit ? LIST : '/hoje'} replace>
              Cancelar
            </Link>
            {habit && (
              <button
                ref={deleteButton}
                type="button"
                className="link mt-6 text-sm"
                disabled={sending}
                onClick={() => setConfirming(true)}
              >
                Excluir hábito
              </button>
            )}
          </>
        )}
      </div>
    </form>
  )
}

function GoalField({ goalId, onChange }: { goalId: number | null; onChange: (goalId: number | null) => void }) {
  const { goals } = useOutletContext<GoalsContext>()
  const isListed = goalId === null || goals.some((goal) => goal.id === goalId)
  return (
    <label className="field">
      Serve a qual meta?
      <select
        className="input"
        value={goalId ?? ''}
        onChange={(event) => onChange(event.target.value ? Number(event.target.value) : null)}
      >
        <option value="">Nenhuma</option>
        {goals.map((goal) => (
          <option key={goal.id} value={goal.id}>
            {goal.name}
          </option>
        ))}
        {/* A lista de metas não traz as que terminaram há muito tempo. */}
        {!isListed && <option value={goalId}>Uma meta encerrada</option>}
      </select>
    </label>
  )
}
