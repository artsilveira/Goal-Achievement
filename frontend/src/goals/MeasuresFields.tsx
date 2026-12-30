import { useId, type ReactNode } from 'react'
import { parseDecimal } from '../format.ts'
import type { NewMeasure } from '../types.ts'

const MAX_MEASURES = 5

/** Os valores ficam como texto até o envio, para a pessoa poder digitar com vírgula. */
export type MeasureDraft = { key: number; id?: number; name: string; unit: string; start: string; target: string }
type MeasureErrors = { start?: string; target?: string }

type Props = {
  measures: MeasureDraft[]
  showErrors: boolean
  onChange: (measures: MeasureDraft[]) => void
}

/** Os campos das medidas, iguais ao criar e ao editar a meta. */
export function MeasuresFields({ measures, showErrors, onChange }: Props) {
  function changeMeasure(key: number, change: Partial<MeasureDraft>) {
    onChange(measures.map((measure) => (measure.key === key ? { ...measure, ...change } : measure)))
  }

  function addMeasure() {
    onChange([...measures, emptyMeasure(measures[measures.length - 1].key + 1)])
  }

  return (
    <>
      {measures.map((measure, index) => (
        <MeasureFields
          key={measure.key}
          title={measures.length > 1 ? `Medida ${index + 1}` : 'Medida'}
          measure={measure}
          errors={showErrors ? findErrors(measure) : {}}
          onChange={(change) => changeMeasure(measure.key, change)}
          removeButton={
            measures.length > 1 && (
              <button
                type="button"
                className="link text-sm"
                aria-label={`Remover medida ${index + 1}`}
                onClick={() => onChange(measures.filter((other) => other !== measure))}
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
        <h2 className="text-lg font-semibold">{title}</h2>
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

export function emptyMeasure(key: number): MeasureDraft {
  return { key, name: '', unit: '', start: '', target: '' }
}

export function toNewMeasure({ name, unit, start, target }: MeasureDraft): NewMeasure {
  return { name, unit: unit || null, startValue: parseDecimal(start)!, targetValue: parseDecimal(target)! }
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

export function hasErrors(measure: MeasureDraft) {
  const { start, target } = findErrors(measure)
  return Boolean(start ?? target)
}
