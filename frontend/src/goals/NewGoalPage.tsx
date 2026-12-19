import { useId, useState, type ReactNode, type SubmitEvent } from 'react'
import { useNavigate, useOutletContext } from 'react-router'
import { request } from '../api.ts'
import { parseDecimal, todayInSaoPaulo } from '../format.ts'
import type { Goal, NewGoal, NewMeasure } from '../types.ts'
import type { GoalsContext } from './GoalsLayout.tsx'

const MAX_MEASURES = 5
const MAX_STEPS = 50
const MAX_STEP_LENGTH = 40

/** Os valores ficam como texto até o envio, para a pessoa poder digitar com vírgula. */
type MeasureDraft = { key: number; name: string; unit: string; start: string; target: string }
type MeasureErrors = { start?: string; target?: string }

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

  function changeMeasure(key: number, change: Partial<MeasureDraft>) {
    setMeasures(measures.map((measure) => (measure.key === key ? { ...measure, ...change } : measure)))
  }

  function addMeasure() {
    setMeasures([...measures, emptyMeasure(measures[measures.length - 1].key + 1)])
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
        <>
          {measures.map((measure, index) => (
            <MeasureFields
              key={measure.key}
              title={measures.length > 1 ? `Medida ${index + 1}` : 'Medida'}
              measure={measure}
              errors={showFieldErrors ? findErrors(measure) : {}}
              onChange={(change) => changeMeasure(measure.key, change)}
              removeButton={
                measures.length > 1 && (
                  <button
                    type="button"
                    className="link text-sm"
                    aria-label={`Remover medida ${index + 1}`}
                    onClick={() => setMeasures(measures.filter((other) => other !== measure))}
                  >
                    Remover
                  </button>
                )
              }
            />
          ))}
          {measures.length < MAX_MEASURES && (
            <button type="button" className="link self-start" onClick={addMeasure}>
              Adicionar medida
            </button>
          )}
        </>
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

type MeasureFieldsProps = {
  title: string
  measure: MeasureDraft
  errors: MeasureErrors
  onChange: (change: Partial<MeasureDraft>) => void
  removeButton: ReactNode
}

function MeasureFields({ title, measure, errors, onChange, removeButton }: MeasureFieldsProps) {
  return (
    <fieldset className="flex flex-col gap-4 border-t border-line pt-4">
      <legend className="sr-only">{title}</legend>
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-bold">{title}</h2>
        {removeButton}
      </div>
      <div className="grid grid-cols-[1fr_8rem] items-end gap-3">
        <label className="field">
          O que você vai medir
          <input
            className="input"
            maxLength={40}
            placeholder="Ex.: Carga"
            required
            value={measure.name}
            onChange={(event) => onChange({ name: event.target.value })}
          />
        </label>
        <label className="field">
          Unidade, se tiver
          <input
            className="input"
            maxLength={12}
            placeholder="Ex.: kg"
            value={measure.unit}
            onChange={(event) => onChange({ unit: event.target.value })}
          />
        </label>
      </div>
      <div className="grid grid-cols-2 items-start gap-3">
        <DecimalField
          label="Partida"
          value={measure.start}
          error={errors.start}
          onChange={(start) => onChange({ start })}
        />
        <DecimalField
          label="Alvo"
          value={measure.target}
          error={errors.target}
          onChange={(target) => onChange({ target })}
        />
      </div>
    </fieldset>
  )
}

type DecimalFieldProps = { label: string; value: string; error?: string; onChange: (value: string) => void }

/** type="number" trata a vírgula de um jeito em cada celular, por isso o campo é de texto. */
function DecimalField({ label, value, error, onChange }: DecimalFieldProps) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className="input"
        inputMode="decimal"
        autoComplete="off"
        required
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

function emptyMeasure(key: number): MeasureDraft {
  return { key, name: '', unit: '', start: '', target: '' }
}

function toNewMeasure({ name, unit, start, target }: MeasureDraft): NewMeasure {
  return { name, unit: unit || null, startValue: parseDecimal(start)!, targetValue: parseDecimal(target)! }
}

/** Ignora linhas em branco, comuns em listas coladas. */
export function parseSteps(text: string) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

function findStepsError(text: string) {
  const steps = parseSteps(text)
  if (steps.length === 0) return 'Escreva pelo menos uma etapa.'
  if (steps.length > MAX_STEPS) return `A meta pode ter até ${MAX_STEPS} etapas. Você escreveu ${steps.length}.`
  const tooLong = steps.find((step) => step.length > MAX_STEP_LENGTH)
  return tooLong && `Esta etapa passa de ${MAX_STEP_LENGTH} caracteres: “${tooLong}”`
}

function findErrors({ start, target }: MeasureDraft): MeasureErrors {
  const notANumber = 'Digite um número com até 2 casas decimais.'
  const startValue = parseDecimal(start)
  const targetValue = parseDecimal(target)
  const errors: MeasureErrors = {}
  if (startValue === null) errors.start = notANumber
  if (targetValue === null) {
    errors.target = notANumber
  } else if (targetValue === startValue) {
    errors.target = 'O alvo precisa ser diferente da partida.'
  }
  return errors
}

function hasErrors(measure: MeasureDraft) {
  const { start, target } = findErrors(measure)
  return Boolean(start ?? target)
}
