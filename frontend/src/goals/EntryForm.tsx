import { useState, type SubmitEvent } from 'react'
import { request } from '../api.ts'
import { formatValue, parseDecimal, toInputText } from '../format.ts'
import type { EntryResult, Goal, Measure } from '../types.ts'
import { useFailure } from './useFailure.ts'

type Props = {
  goal: Goal
  measure: Measure
  onSaved: (result: EntryResult) => void
  onCancel: () => void
}

export function EntryForm({ goal, measure, onSaved, onCancel }: Props) {
  const findEntry = (day: string) => measure.entries.find((entry) => entry.date === day)
  // Cada campo acompanha o dia escolhido até a pessoa mexer nele.
  const [chosenDate, setChosenDate] = useState<string>()
  const [typedValue, setTypedValue] = useState<string>()
  const [typedNote, setTypedNote] = useState<string>()
  const date = chosenDate ?? goal.today
  const replaced = findEntry(date)
  const value = typedValue ?? toInputText(replaced?.value ?? measure.pace.current)
  const note = typedNote ?? replaced?.note ?? ''
  const { error, setError, fail } = useFailure(goal.name)
  const [sending, setSending] = useState(false)

  function addToValue(step: number) {
    setTypedValue(toInputText((parseDecimal(value) ?? measure.pace.current) + step))
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault()
    const number = parseDecimal(value)
    if (number === null) {
      setError('Digite um número com até 2 casas decimais.')
      return
    }
    setSending(true)
    setError('')
    try {
      const path = `/api/measures/${measure.id}/entries/${date}`
      onSaved(await request<EntryResult>(path, { method: 'PUT', json: { value: number, note } }))
    } catch (failure) {
      fail(failure)
      setSending(false)
    }
  }

  return (
    <form className="mt-auto flex flex-col gap-4 border-t border-line pt-4" onSubmit={submit}>
      <div>
        <label className="mb-1.5 block font-semibold" htmlFor="entry-value">
          {measure.unit ? `${measure.name}, em ${measure.unit}` : measure.name}
        </label>
        <div className="grid grid-cols-[3.5rem_1fr_3.5rem] gap-2">
          <button type="button" className="step" aria-label="Diminuir 1" onClick={() => addToValue(-1)}>
            −
          </button>
          <input
            id="entry-value"
            className="input text-center text-2xl font-bold"
            inputMode="decimal"
            autoComplete="off"
            autoFocus
            required
            value={value}
            onFocus={(event) => event.target.select()}
            onChange={(event) => setTypedValue(event.target.value)}
          />
          <button type="button" className="step" aria-label="Aumentar 1" onClick={() => addToValue(1)}>
            +
          </button>
        </div>
      </div>
      <label className="field">
        Data
        <input
          className="input"
          type="date"
          required
          min={goal.startDate}
          max={goal.today}
          value={date}
          onChange={(event) => setChosenDate(event.target.value)}
        />
      </label>
      {replaced && (
        <p className="text-sm text-muted">
          Este dia já tem {formatValue(replaced.value, measure.unit)}. O novo registro substitui o anterior.
        </p>
      )}
      <label className="field">
        Observação, se quiser
        <input
          className="input"
          maxLength={80}
          placeholder="Ex.: dormi mal"
          value={note}
          onChange={(event) => setTypedNote(event.target.value)}
        />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div>
        <button className="button" disabled={sending}>
          Registrar
        </button>
        <button type="button" className="w-full pt-3 text-muted" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
