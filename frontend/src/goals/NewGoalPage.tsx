import { useId, useState, type SubmitEvent } from 'react'
import { useNavigate, useOutletContext } from 'react-router'
import { request } from '../api.ts'
import { todayInSaoPaulo } from '../format.ts'
import type { Goal, NewGoal } from '../types.ts'
import type { GoalsContext } from './GoalsLayout.tsx'
import { emptyMeasure, hasErrors, MeasuresFields, toNewMeasure, type MeasureDraft } from './MeasuresFields.tsx'

const MAX_STEPS = 50
const MAX_STEP_LENGTH = 40

export function NewGoalPage() {
  const { reloadGoals } = useOutletContext<GoalsContext>()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [startDate, setStartDate] = useState(todayInSaoPaulo)
  const [deadline, setDeadline] = useState('')
  const [measures, setMeasures] = useState<MeasureDraft[]>([emptyMeasure(0)])
  const [usesSteps, setUsesSteps] = useState(false)
  const [stepsText, setStepsText] = useState('')
  const [showFieldErrors, setShowFieldErrors] = useState(false)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  /** O que foi digitado na outra opção continua guardado, mas não é enviado. */
  function chooseSteps(chosen: boolean) {
    setUsesSteps(chosen)
    setShowFieldErrors(false)
  }

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    setError('')
    if (usesSteps ? findStepsError(stepsText) : measures.some(hasErrors)) {
      setShowFieldErrors(true)
      // Espera o React marcar os campos com erro antes de levar o foco ao primeiro.
      setTimeout(() => form.querySelector<HTMLElement>('[aria-invalid=true]')?.focus())
      return
    }

    setSending(true)
    const newGoal: NewGoal = {
      name,
      startDate,
      deadline,
      measures: usesSteps ? [] : measures.map(toNewMeasure),
      steps: usesSteps ? parseSteps(stepsText) : [],
    }
    try {
      const goal = await request<Goal>('/api/goals', { method: 'POST', json: newGoal })
      reloadGoals()
      navigate(`/metas/${goal.id}`, { replace: true })
    } catch (failure) {
      setError((failure as Error).message)
      setSending(false)
    }
  }

  return (
    <form className="flex flex-1 flex-col gap-4" onSubmit={submit}>
      <h1 className="title">Nova meta</h1>

      <label className="field">
        Nome da meta
        <input
          className="input"
          maxLength={40}
          placeholder="Ex.: Supino"
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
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
        <label className="field">
          Prazo
          <input
            className="input"
            type="date"
            required
            min={todayInSaoPaulo()}
            value={deadline}
            onChange={(event) => setDeadline(event.target.value)}
          />
        </label>
      </div>

      <fieldset>
        <legend className="mb-1.5 font-semibold">Como medir</legend>
        <div className="flex gap-6">
          <Choice text="Números" checked={!usesSteps} onChoose={() => chooseSteps(false)} />
          <Choice text="Etapas" checked={usesSteps} onChoose={() => chooseSteps(true)} />
        </div>
      </fieldset>

      {usesSteps ? (
        <StepsField
          value={stepsText}
          error={showFieldErrors ? findStepsError(stepsText) : undefined}
          onChange={setStepsText}
        />
      ) : (
        <MeasuresFields measures={measures} showErrors={showFieldErrors} onChange={setMeasures} />
      )}

      <div className="mt-auto pt-4">
        {error && (
          <p className="error mb-3" role="alert">
            {error}
          </p>
        )}
        <button className="button" disabled={sending}>
          Criar meta
        </button>
      </div>
    </form>
  )
}

type ChoiceProps = { text: string; checked: boolean; onChoose: () => void }

function Choice({ text, checked, onChoose }: ChoiceProps) {
  return (
    <label className="flex items-center gap-2 py-1.5">
      <input type="radio" name="kind" className="size-5 accent-good" checked={checked} onChange={onChoose} />
      {text}
    </label>
  )
}

type StepsFieldProps = { value: string; error?: string; onChange: (value: string) => void }

/** Um campo só, para dar para colar uma lista pronta. */
function StepsField({ value, error, onChange }: StepsFieldProps) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>Etapas, uma por linha</label>
      <textarea
        id={id}
        className="input"
        rows={8}
        placeholder={'Curso de Spring Boot\nPrimeiro projeto publicado\nCurrículo pronto'}
        aria-invalid={Boolean(error)}
        aria-describedby={error && `${id}-error`}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {error && (
        <p id={`${id}-error`} className="error">
          {error}
        </p>
      )}
    </div>
  )
}

/** Ignora linhas em branco ou só com caracteres invisíveis, comuns em listas coladas. */
export function parseSteps(text: string) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => /[\p{L}\p{N}\p{P}\p{S}]/u.test(line))
}

function findStepsError(text: string) {
  const steps = parseSteps(text)
  if (steps.length === 0) return 'Escreva pelo menos uma etapa.'
  if (steps.length > MAX_STEPS) return `A meta pode ter até ${MAX_STEPS} etapas. Você escreveu ${steps.length}.`
  const tooLong = steps.find((step) => step.length > MAX_STEP_LENGTH)
  return tooLong && `Esta etapa passa de ${MAX_STEP_LENGTH} caracteres: “${tooLong}”`
}
