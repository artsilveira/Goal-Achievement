import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { request } from '../api.ts'
import { formatDay, formatShortWeekday, formatWeekday } from '../format.ts'
import { frequencyMessage } from '../messages.ts'
import type { GoalFrequency } from '../types.ts'
import { DOUBLE_TAP_PAUSE } from './Confirmation.tsx'
import { gridDays, lastSevenDays, monthLabels, WEEKS } from './frequencyGrid.ts'
import { TONE_CLASS } from './MeasurePanel.tsx'
import { useFailure } from './useFailure.ts'
import { useReloadOnNewDay } from './useReloadOnNewDay.ts'

/** Responde se a pessoa se dedicou hoje a cada meta e com que frequência, sem falar do ritmo. */
export function FrequencyPage() {
  const [frequencies, setFrequencies] = useState<GoalFrequency[]>()
  const [error, setError] = useState('')

  async function reload() {
    setError('')
    try {
      setFrequencies(await request<GoalFrequency[]>('/api/frequency'))
    } catch (failure) {
      setError((failure as Error).message)
    }
  }

  useEffect(() => {
    void reload()
  }, [])
  useReloadOnNewDay(frequencies?.[0]?.today, reload)

  /** Muda só o dia tocado: dois envios seguidos podem terminar fora de ordem. */
  function changeDay(goalId: number, day: string, isMarked: boolean) {
    setFrequencies((current) =>
      current?.map((frequency) => {
        if (frequency.id !== goalId) return frequency
        const otherDays = frequency.markedDays.filter((marked) => marked !== day)
        return { ...frequency, markedDays: isMarked ? [...otherDays, day].sort() : otherDays }
      }),
    )
  }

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
  if (!frequencies) return <div aria-busy="true" />

  if (frequencies.length === 0) {
    return (
      <div className="flex flex-1 flex-col justify-center">
        <h1 className="title mb-6">Nenhuma meta em andamento.</h1>
        <Link className="button text-center" to="/metas/nova">
          Criar meta
        </Link>
      </div>
    )
  }

  return (
    <>
      <h1 className="title mb-1">O que você fez hoje?</h1>
      <p className="mb-5 text-muted">Marque os dias em que você se dedicou, mesmo sem ter o que registrar.</p>
      {frequencies.map((frequency) => (
        <FrequencyPanel
          key={frequency.id}
          frequency={frequency}
          onDayChange={(day, isMarked) => changeDay(frequency.id, day, isMarked)}
        />
      ))}
    </>
  )
}

type FrequencyPanelProps = { frequency: GoalFrequency; onDayChange: (day: string, isMarked: boolean) => void }

function FrequencyPanel({ frequency, onDayChange }: FrequencyPanelProps) {
  const { id, name, startDate, today, markedDays, registeredDays } = frequency
  const [busyDays, setBusyDays] = useState<string[]>([])
  const [touchedRegistered, setTouchedRegistered] = useState(false)
  const { error, setError, fail } = useFailure(name)
  const doneDays = new Set([...markedDays, ...registeredDays])
  const { tone, lead, rest } = frequencyMessage(frequency)
  const release = (day: string) => setBusyDays((current) => current.filter((busy) => busy !== day))

  async function toggle(day: string) {
    if (busyDays.includes(day)) return
    setError('')
    const isRegistered = registeredDays.includes(day)
    setTouchedRegistered(isRegistered)
    if (isRegistered) return

    const willBeMarked = !markedDays.includes(day)
    setBusyDays((current) => [...current, day])
    try {
      await request(`/api/goals/${id}/marked-days/${day}`, { method: willBeMarked ? 'PUT' : 'DELETE' })
      onDayChange(day, willBeMarked)
      // O segundo toque de um toque duplo desfaria o primeiro.
      setTimeout(() => release(day), DOUBLE_TAP_PAUSE)
    } catch (failure) {
      fail(failure)
      release(day)
    }
  }

  return (
    <section className="border-t border-line pt-4 pb-6" aria-labelledby={`frequency-${id}`}>
      <h2 id={`frequency-${id}`} className="text-lg font-bold">
        {name}
      </h2>
      <p className="text-sm" aria-live="polite">
        <strong className={TONE_CLASS[tone]}>{lead}</strong> {rest}
      </p>
      <div className="my-3 grid grid-cols-7 gap-1.5">
        {lastSevenDays(today).map((day) => (
          <DayButton
            key={day}
            day={day}
            today={today}
            isDone={doneDays.has(day)}
            isBusy={busyDays.includes(day)}
            isBeforeStart={day < startDate}
            onClick={() => toggle(day)}
          />
        ))}
      </div>
      {touchedRegistered && (
        <p className="mb-3 text-sm" role="status">
          Este dia já conta pelo que você registrou.{' '}
          <Link className="link" to={`/metas/${id}`}>
            Abrir {name}
          </Link>
        </p>
      )}
      {error && (
        <p className="error mb-3" role="alert">
          {error}
        </p>
      )}
      <FrequencyGrid startDate={startDate} today={today} doneDays={doneDays} />
    </section>
  )
}

type DayButtonProps = {
  day: string
  today: string
  isDone: boolean
  isBusy: boolean
  isBeforeStart: boolean
  onClick: () => void
}

function DayButton({ day, today, isDone, isBusy, isBeforeStart, onClick }: DayButtonProps) {
  const isToday = day === today
  const color = isDone ? 'bg-good text-white' : 'bg-empty'

  return (
    // Enquanto salva, continua habilitado para não perder o foco do teclado; o toque é ignorado.
    <button
      className={`flex h-12 flex-col items-center justify-center rounded-[10px] text-xs leading-tight ${
        isBeforeStart ? '' : color
      } ${isBusy ? 'opacity-60' : ''}`}
      aria-pressed={isDone}
      aria-label={`${formatWeekday(day)}, ${formatDay(day, today)}`}
      disabled={isBeforeStart}
      onClick={onClick}
    >
      <span className={isToday ? 'font-bold' : ''}>{isToday ? 'hoje' : formatShortWeekday(day)}</span>
      <span className="text-base font-bold">{Number(day.slice(8))}</span>
    </button>
  )
}

type FrequencyGridProps = { startDate: string; today: string; doneDays: Set<string> }

/** Uma coluna por semana, de domingo a sábado. O verde é um só: o dia foi feito ou não foi. */
function FrequencyGrid({ startDate, today, doneDays }: FrequencyGridProps) {
  const days = gridDays(today)
  const doneCount = days.filter((day) => doneDays.has(day)).length
  const gridTemplateColumns = `repeat(${WEEKS}, minmax(0, 1fr))`

  return (
    <div role="img" aria-label={`Últimos 6 meses: ${doneCount} ${doneCount === 1 ? 'dia feito' : 'dias feitos'}.`}>
      <div className="mb-1 grid gap-[3px] text-xs text-muted" style={{ gridTemplateColumns }}>
        {monthLabels(today).map(({ label, week }) => (
          <span key={label} className="row-start-1 whitespace-nowrap" style={{ gridColumnStart: week + 1 }}>
            {label}
          </span>
        ))}
      </div>
      <div className="grid grid-flow-col grid-rows-7 gap-[3px]" style={{ gridTemplateColumns }}>
        {days.map((day) => (
          <span key={day} className={`aspect-square rounded-[2px] ${cellClass(day, startDate, doneDays)}`} />
        ))}
      </div>
    </div>
  )
}

/** Antes do início a meta não existia, então o dia não conta como falta. */
function cellClass(day: string, startDate: string, doneDays: Set<string>) {
  if (day < startDate) return 'border border-empty'
  return doneDays.has(day) ? 'bg-good' : 'bg-empty'
}
