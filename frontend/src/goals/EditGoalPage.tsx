import { useRef, useState, type SubmitEvent } from 'react'
import { flushSync } from 'react-dom'
import { Link, useNavigate, useOutletContext } from 'react-router'
import { request } from '../api.ts'
import { addDays, formatDay, toInputText } from '../format.ts'
import type { EditedGoal, Goal } from '../types.ts'
import { Confirmation } from './Confirmation.tsx'
import type { GoalsContext } from './GoalsLayout.tsx'
import { hasErrors, MeasuresFields, toNewMeasure, type MeasureDraft } from './MeasuresFields.tsx'
import { completionDay } from './StepsPanel.tsx'
import { useFailure } from './useFailure.ts'
import { useGoal } from './useGoal.ts'

const MIN_DAYS = 28
const MAX_STEPS = 50
const listFormat = new Intl.ListFormat('pt-BR')

type StepDraft = { key: number; id?: number; name: string; completedOn: string | null }

export function EditGoalPage() {
  const { goal, error, reload } = useGoal()

  if (error) {
    return (
      <div className="flex flex-1 flex-col justify-center gap-4">
        <p role="alert">{error}</p>
        <button className="button" onClick={reload}>
          Tentar de novo
        </button>
      </div>
    )
  }
  return goal ? <EditGoalForm key={goal.id} goal={goal} /> : <div aria-busy="true" />
}

function EditGoalForm({ goal }: { goal: Goal }) {
  const { updateGoal, removeGoal } = useOutletContext<GoalsContext>()
  const navigate = useNavigate()
  const [name, setName] = useState(goal.name)
  const [deadline, setDeadline] = useState(goal.deadline)
  const [measures, setMeasures] = useState(() => toMeasureDrafts(goal))
  const [steps, setSteps] = useState<StepDraft[]>(() => goal.steps.map((step, key) => ({ ...step, key })))
  const [showFieldErrors, setShowFieldErrors] = useState(false)
  const [confirming, setConfirming] = useState<'save' | 'delete'>()
  const [sending, setSending] = useState(false)
  const { error, setError, fail, isOpen } = useFailure(goal.name)
  const saveButton = useRef<HTMLButtonElement>(null)
  const deleteButton = useRef<HTMLButtonElement>(null)

  const lostHistory = describeLostHistory(goal, measures, steps)
  const earliestDeadline = [goal.today, addDays(goal.startDate, MIN_DAYS)].sort()[1]

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    if (measures.some(hasErrors)) {
      setShowFieldErrors(true)
      // Espera o React marcar os campos com erro antes de levar o foco ao primeiro.
      setTimeout(() => form.querySelector<HTMLElement>('[aria-invalid=true]')?.focus())
    } else if (lostHistory) {
      setConfirming('save')
    } else {
      void save()
    }
  }

  function save() {
    const edited: EditedGoal = {
      name,
      deadline,
      measures: measures.map((measure) => ({ id: measure.id, ...toNewMeasure(measure) })),
      steps: steps.map(({ id, name }) => ({ id, name })),
    }
    return send(async () => {
      updateGoal(await request<Goal>(`/api/goals/${goal.id}`, { method: 'PUT', json: edited }))
      return `/metas/${goal.id}`
    })
  }

  function deleteGoal() {
    return send(async () => {
      await request(`/api/goals/${goal.id}`, { method: 'DELETE' })
      removeGoal(goal.id)
      return '/metas'
    })
  }

  /** Quem saiu da tela antes da resposta não é puxado de volta. */
  async function send(change: () => Promise<string>) {
    setSending(true)
    setError('')
    try {
      const nextPath = await change()
      if (isOpen.current) navigate(nextPath, { replace: true })
    } catch (failure) {
      fail(failure)
      setSending(false)
    }
  }

  /** A confirmação some com o foco dentro dela, então ele volta ao botão que a abriu. */
  function cancelConfirmation() {
    const openedBy = confirming === 'save' ? saveButton : deleteButton
    flushSync(() => setConfirming(undefined))
    openedBy.current?.focus()
  }

  return (
    <form className="flex flex-1 flex-col gap-4" onSubmit={submit} onChange={() => setConfirming(undefined)}>
      <h1 className="title">Editar meta</h1>

      <label className="field">
        Nome da meta
        <input
          className="input"
          maxLength={40}
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <div>
        <label className="field">
          Prazo
          <input
            className="input"
            type="date"
            required
            // O prazo atual pode já ter passado, e ainda assim dá para mudar só o nome.
            min={deadline === goal.deadline ? undefined : earliestDeadline}
            value={deadline}
            onChange={(event) => setDeadline(event.target.value)}
          />
        </label>
        <p className="mt-1.5 text-sm text-muted">
          Começa em {formatDay(goal.startDate, goal.today)}, e o início não muda.
        </p>
      </div>

      {goal.stepsPace ? (
        <StepsFields steps={steps} today={goal.today} onChange={setSteps} />
      ) : (
        <MeasuresFields measures={measures} showErrors={showFieldErrors} onChange={setMeasures} />
      )}

      <div className="mt-auto pt-4">
        {error && (
          <p className="error mb-3" role="alert">
            {error}
          </p>
        )}
        {confirming ? (
          <Confirmation
            key={confirming}
            question={confirming === 'save' ? lostHistory : `Isto apaga ${goal.name} e todo o histórico.`}
            action={confirming === 'save' ? 'Apagar e salvar' : 'Excluir'}
            busy={sending}
            onConfirm={confirming === 'save' ? save : deleteGoal}
            onCancel={cancelConfirmation}
          />
        ) : (
          <>
            <button ref={saveButton} className="button" disabled={sending}>
              Salvar
            </button>
            <Link className="block w-full pt-3 text-center text-muted" to={`/metas/${goal.id}`} replace>
              Cancelar
            </Link>
            <button
              ref={deleteButton}
              type="button"
              className="link mt-6 text-sm"
              disabled={sending}
              onClick={() => setConfirming('delete')}
            >
              Excluir meta
            </button>
          </>
        )}
      </div>
    </form>
  )
}

type StepsFieldsProps = { steps: StepDraft[]; today: string; onChange: (steps: StepDraft[]) => void }

/** Um campo por etapa, e não um texto só como na criação: assim, renomear não perde a data de conclusão. */
function StepsFields({ steps, today, onChange }: StepsFieldsProps) {
  function rename(key: number, name: string) {
    onChange(steps.map((step) => (step.key === key ? { ...step, name } : step)))
  }

  function addStep() {
    onChange([...steps, { key: steps[steps.length - 1].key + 1, name: '', completedOn: null }])
  }

  return (
    <fieldset className="border-t border-line pt-4">
      <legend className="sr-only">Etapas</legend>
      <h2 className="mb-3 text-lg font-bold">Etapas</h2>
      <ol className="flex flex-col gap-3">
        {steps.map((step, index) => (
          <li key={step.key}>
            <div className="flex items-center gap-4">
              <input
                className="input min-w-0 flex-1"
                aria-label={`Etapa ${index + 1}`}
                maxLength={40}
                required
                // Só uma etapa recém-adicionada não tem id.
                autoFocus={step.id === undefined}
                value={step.name}
                onChange={(event) => rename(step.key, event.target.value)}
              />
              {steps.length > 1 && (
                <button
                  type="button"
                  className="link shrink-0 py-2 text-sm"
                  aria-label={`Remover etapa ${index + 1}`}
                  onClick={() => onChange(steps.filter((other) => other !== step))}
                >
                  Remover
                </button>
              )}
            </div>
            {step.completedOn && <p className="mt-1 text-sm text-muted">{completionDay(step.completedOn, today)}</p>}
          </li>
        ))}
      </ol>
      {steps.length < MAX_STEPS && (
        <button type="button" className="link mt-4" onClick={addStep}>
          Adicionar etapa
        </button>
      )}
    </fieldset>
  )
}

function toMeasureDrafts({ measures }: Goal): MeasureDraft[] {
  return measures.map(({ id, name, unit, startValue, targetValue }, key) => ({
    key,
    id,
    name,
    unit: unit ?? '',
    start: toInputText(startValue),
    target: toInputText(targetValue),
  }))
}

/** Vazio quando nada com histórico foi removido. */
function describeLostHistory(goal: Goal, measures: MeasureDraft[], steps: StepDraft[]) {
  const lostMeasures = goal.measures.filter(
    ({ id, entries }) => entries.length > 0 && !measures.some((measure) => measure.id === id),
  )
  const lostSteps = goal.steps.filter(({ id, completedOn }) => completedOn && !steps.some((step) => step.id === id))
  const lost = [...lostMeasures, ...lostSteps]
  if (lost.length === 0) return ''
  if (lost.length > 1) {
    return `Isto apaga ${lost.length} itens com histórico: ${listFormat.format(lost.map(({ name }) => name))}.`
  }
  if (lostSteps.length === 1) return `Isto apaga a etapa ${lostSteps[0].name}, já concluída.`
  const [{ name, entries }] = lostMeasures
  return `Isto apaga ${name} e ${entries.length === 1 ? '1 registro' : `${entries.length} registros`}.`
}
