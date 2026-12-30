import { useRef, useState, type ReactNode } from 'react'
import { Link, useOutletContext, useParams } from 'react-router'
import { formatDayTitle, formatHours, weekdayLetter } from '../format.ts'
import { DOUBLE_TAP_PAUSE } from '../goals/Confirmation.tsx'
import type { GoalsContext } from '../goals/GoalsLayout.tsx'
import { GoalTimeline } from '../goals/GoalTimeline.tsx'
import { registerLinks } from '../goals/RegisterPage.tsx'
import { useFailure } from '../goals/useFailure.ts'
import { LoadFailure } from '../LoadFailure.tsx'
import { findMostBehind, goalsMessage, MOODS } from '../messages.ts'
import type { DayLog, GoalSummary, Habit, Month } from '../types.ts'
import { MoodDot, SleepBar } from './DayMarks.tsx'
import { dayKind, isActiveOn, KIND_CLASS } from './habitPeriod.ts'
import { MoodFace } from './MoodFace.tsx'
import { loadWithPastDays, pastDaysOf } from './pastDays.ts'
import { save, trackSave } from './requests.ts'
import { useLoaded } from './useLoaded.ts'
import { useToday } from './useToday.ts'

/** Onde quase toda noite fica. Quem dormiu menos ou mais chega lá em poucos toques. */
const USUAL_SLEEP = 8
const MAX_SLEEP = 24

/** Tela inicial. Aberta pelo mês ou por uma data do quadro, é a mesma tela em um dia que já passou. */
export function DayPage() {
  const today = useToday()
  const day = useParams().day ?? today
  return <Day key={day} day={day} today={today} />
}

function Day({ day, today }: { day: string; today: string }) {
  const { goals } = useOutletContext<GoalsContext>()
  const { data: month, setData: setMonth, error: loadError, reload } = useLoaded(() => loadWithPastDays(day))
  const { error, setError, fail } = useFailure(formatDayTitle(day, today))
  const [busy, setBusy] = useState<string[]>([])
  const isToday = day === today

  if (loadError) return <LoadFailure message={loadError} onRetry={reload} />
  if (!month) return <div aria-busy="true" />

  const logOf = (wanted: string): DayLog =>
    month.days.find((saved) => saved.day === wanted) ?? { day: wanted, mood: null, sleepHours: null }
  const log = logOf(day)
  const habits = month.habits.filter((habit) => isActiveOn(habit, day))
  const doneCount = habits.filter((habit) => habit.days.includes(day)).length
  const pastDays = pastDaysOf(day)
  const pastLogs = pastDays.map(logOf)

  /** Ignora o segundo toque de um toque duplo, que desfaria o primeiro. */
  async function toggle(key: string, send: () => Promise<void>, change: (month: Month) => Month) {
    if (busy.includes(key)) return
    const release = () => setBusy((current) => current.filter((other) => other !== key))
    setError('')
    setBusy((current) => [...current, key])
    try {
      await send()
      setMonth((current) => current && change(current))
      setTimeout(release, DOUBLE_TAP_PAUSE)
    } catch (failure) {
      fail(failure)
      release()
    }
  }

  function toggleHabit({ id, days }: Habit) {
    const isDone = days.includes(day)
    const changedDays = isDone ? days.filter((done) => done !== day) : [...days, day].sort()
    return toggle(
      `habit-${id}`,
      () => save(`/api/habits/${id}/days/${day}`, { method: isDone ? 'DELETE' : 'PUT' }),
      (current) => ({
        ...current,
        habits: current.habits.map((habit) => (habit.id === id ? { ...habit, days: changedDays } : habit)),
      }),
    )
  }

  function toggleMood(level: number) {
    const mood = log.mood === level ? null : level
    return toggle(
      'mood',
      () => save(`/api/days/${day}/mood`, { method: 'PUT', json: { level: mood } }),
      (current) => ({ ...current, days: [...current.days.filter((saved) => saved.day !== day), { ...log, mood }] }),
    )
  }

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-4 lg:mb-6">
        <h1 className="title">{formatDayTitle(day, today)}</h1>
        {isToday ? (
          <Link className="quiet-button" to="/hoje/habitos">
            Editar<span className="max-lg:sr-only"> hábitos</span>
          </Link>
        ) : (
          <Link className="quiet-button" to={`/mes/${day.slice(0, 7)}`} state={{ day }}>
            Voltar ao mês
          </Link>
        )}
      </div>

      <div className="board-row">
        <span />
        {pastDays.map((pastDay) => (
          <PastDayLink key={pastDay} day={pastDay} today={today} />
        ))}
        <p className="board-today min-h-14 flex-col justify-center rounded-t-[14px] text-sm leading-snug text-muted">
          <span className="text-base font-semibold text-ink">{isToday ? 'Hoje' : `Dia ${Number(day.slice(8))}`}</span>
          {habits.length > 0 && `${doneCount} de ${habits.length}`}
        </p>
      </div>
      <section aria-labelledby="habits">
        <h2 id="habits" className="sr-only">
          Hábitos
        </h2>
        {habits.length === 0 && (
          <div className="board-row min-h-15">
            <p className="col-[1/-2]">
              Nenhum hábito neste dia.{' '}
              <Link className="link" to="/hoje/habitos/novo">
                Criar hábito
              </Link>
            </p>
            <span className="board-today max-lg:rounded-b-[14px]" />
          </div>
        )}
        <ul>
          {habits.map((habit) => (
            <HabitRow
              key={habit.id}
              habit={habit}
              goalName={goals.find((goal) => goal.id === habit.goalId)?.name}
              day={day}
              pastDays={pastDays}
              isBusy={busy.includes(`habit-${habit.id}`)}
              onToggle={() => toggleHabit(habit)}
            />
          ))}
        </ul>
      </section>
      <SleepField log={log} past={pastLogs} clearError={() => setError('')} onFailure={fail} />
      <MoodField mood={log.mood} past={pastLogs} isBusy={busy.includes('mood')} onChoose={toggleMood} />

      {error && (
        <p className="error mt-3" role="alert">
          {error}
        </p>
      )}
      {isToday && <GoalsToday goals={goals} />}
    </>
  )
}

/** A data no alto do quadro abre aquele dia, para o que se esqueceu de marcar. */
function PastDayLink({ day, today }: { day: string; today: string }) {
  return (
    <Link className="board-past board-date" to={`/mes/dia/${day}`} aria-label={formatDayTitle(day, today)}>
      {weekdayLetter(day)}
      <span className="text-sm leading-tight font-medium text-ink">{Number(day.slice(8))}</span>
    </Link>
  )
}

type HabitRowProps = {
  habit: Habit
  goalName?: string
  day: string
  pastDays: string[]
  isBusy: boolean
  onToggle: () => void
}

function HabitRow({ habit, goalName, day, pastDays, isBusy, onToggle }: HabitRowProps) {
  const isDone = habit.days.includes(day)
  const nameId = `habit-${habit.id}`
  return (
    <li className="board-row group min-h-15 border-t first:border-t-0">
      <p id={nameId} className="min-w-0 py-2 pr-2 leading-tight">
        <span className="font-medium">{habit.name}</span>{' '}
        {goalName && <span className="block truncate text-sm text-muted">para {goalName}</span>}
      </p>
      {pastDays.map((pastDay) => {
        const kind = dayKind(habit, pastDay)
        return (
          <span
            key={pastDay}
            data-testid="past-habit"
            data-kind={kind}
            className={`board-past mx-0.5 h-5 rounded-[5px] lg:mx-[3px] lg:h-6.5 lg:rounded-[6px] ${KIND_CLASS[kind]}`}
          />
        )
      })}
      <span className="board-today max-lg:group-last:rounded-b-[14px]">
        {/* Enquanto salva, continua habilitado para não perder o foco do teclado; o toque é ignorado. */}
        <button
          className={`flex h-11 w-full items-center justify-center gap-2 rounded-[9px] ${
            isDone ? 'bg-good font-semibold text-white' : 'border-[1.5px] border-quiet bg-white font-medium'
          } ${isBusy ? 'opacity-60' : ''}`}
          aria-pressed={isDone}
          aria-labelledby={nameId}
          onClick={onToggle}
        >
          <svg
            viewBox="0 0 16 16"
            className={`size-4 ${isDone ? '' : 'text-quiet lg:hidden'}`}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            aria-hidden="true"
          >
            <path d="M3 8.5l3.2 3.2L13 5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="max-lg:hidden">{isDone ? 'Feito' : 'Marcar'}</span>
        </button>
      </span>
    </li>
  )
}

type FieldRowProps = {
  id: string
  name: string
  note: string
  past: DayLog[]
  drawPast: (log: DayLog) => ReactNode
  isLast?: boolean
  children: ReactNode
}

/** Sono ou humor: os dias anteriores no quadro e, na coluna do dia, os botões de registrar. */
function FieldRow({ id, name, note, past, drawPast, isLast, children }: FieldRowProps) {
  return (
    <section className="board-row board-field border-t max-lg:pt-3 lg:min-h-19" aria-labelledby={id}>
      <div className="pr-2 leading-tight">
        <h2 id={id} className="font-medium">
          {name}
        </h2>
        <p className="text-sm text-muted">{note}</p>
      </div>
      {past.map((log) => (
        <span key={log.day} className="board-past relative mx-0.5 h-9 lg:mx-[3px] lg:h-11">
          {drawPast(log)}
        </span>
      ))}
      <div className={`board-today ${isLast ? 'lg:rounded-b-[14px]' : ''}`}>{children}</div>
    </section>
  )
}

type MoodFieldProps = { mood: number | null; past: DayLog[]; isBusy: boolean; onChoose: (level: number) => void }

function MoodField({ mood, past, isBusy, onChoose }: MoodFieldProps) {
  return (
    <FieldRow
      id="mood"
      name="Humor"
      note={mood ? MOODS[mood - 1].toLowerCase() : 'sem registro'}
      past={past}
      drawPast={(log) => log.mood && <MoodDot mood={log.mood} testId="past-mood" />}
      isLast
    >
      <div className={`grid w-full grid-cols-5 gap-1 ${isBusy ? 'opacity-60' : ''}`}>
        {MOODS.map((name, index) => (
          <button
            key={name}
            className={`flex h-12 items-center justify-center rounded-[9px] lg:h-10.5 ${
              mood === index + 1 ? 'bg-ink text-white' : 'text-muted hover:text-ink max-lg:bg-soft'
            }`}
            aria-label={name}
            aria-pressed={mood === index + 1}
            onClick={() => onChoose(index + 1)}
          >
            <MoodFace level={index + 1} />
          </button>
        ))}
      </div>
    </FieldRow>
  )
}

type SleepFieldProps = { log: DayLog; past: DayLog[]; clearError: () => void; onFailure: (failure: unknown) => void }

/** Mostra cada toque na hora e envia um por vez: com vários seguidos, só o último valor precisa chegar. */
function SleepField({ log, past, clearError, onFailure }: SleepFieldProps) {
  const [hours, setHours] = useState(log.sleepHours)
  const saved = useRef(log.sleepHours)
  const wanted = useRef(log.sleepHours)
  const isSending = useRef(false)

  async function change(next: number | null) {
    setHours(next)
    clearError()
    wanted.current = next
    if (isSending.current) return
    isSending.current = true
    try {
      // A sequência inteira conta como um envio só, para o mês não abrir com um valor do meio dela.
      await trackSave(sendUntilSaved())
    } catch (failure) {
      setHours(saved.current)
      onFailure(failure)
    } finally {
      isSending.current = false
    }
  }

  async function sendUntilSaved() {
    while (saved.current !== wanted.current) {
      const sent = wanted.current
      await save(`/api/days/${log.day}/sleep`, { method: 'PUT', json: { hours: sent } })
      saved.current = sent
    }
  }

  function add(amount: number) {
    const next = hours === null ? USUAL_SLEEP : Math.min(MAX_SLEEP, Math.max(0, hours + amount))
    if (next !== hours) void change(next)
  }

  return (
    <FieldRow
      id="sleep"
      name="Sono"
      note="na noite anterior"
      past={past}
      drawPast={({ sleepHours }) => sleepHours !== null && <SleepBar hours={sleepHours} testId="past-sleep" />}
    >
      <div className="grid w-full grid-cols-[auto_1fr_auto] items-center text-center">
        <button className="step w-14 lg:w-11" aria-label="Meia hora a menos" onClick={() => add(-0.5)}>
          −
        </button>
        <div className="leading-tight">
          <p aria-live="polite">
            {hours === null ? (
              <span className="text-sm text-muted">Sem registro</span>
            ) : (
              <span className="text-xl font-semibold">{formatHours(hours)}</span>
            )}
          </p>
          {hours !== null && (
            <button className="px-3 py-1 text-xs text-muted underline underline-offset-2" onClick={() => change(null)}>
              Apagar
            </button>
          )}
        </div>
        <button className="step w-14 lg:w-11" aria-label="Meia hora a mais" onClick={() => add(0.5)}>
          +
        </button>
      </div>
    </FieldRow>
  )
}

/** Como estão as metas, em uma frase, e o caminho para registrar. */
function GoalsToday({ goals }: { goals: GoalSummary[] }) {
  if (goals.length === 0) {
    return (
      <section className="mt-6">
        <h2 className="text-lg font-semibold">Nenhuma meta ainda</h2>
        <p>
          <Link className="link" to="/metas/nova">
            Criar meta
          </Link>
        </p>
      </section>
    )
  }

  const { lead, rest } = goalsMessage(goals)
  const mostBehind = findMostBehind(goals)?.goal
  const links = goals.flatMap(registerLinks)
  // Com uma opção só, não há o que perguntar.
  const { to, state } = links.length === 1 ? links[0] : { to: '/registrar' }
  return (
    <section className="mt-6 grid items-center gap-x-8 gap-y-4 lg:grid-cols-[minmax(0,1fr)_auto]">
      <div>
        <h2 className="text-lg leading-snug font-semibold">{lead}</h2>
        {mostBehind && <GoalTimeline goal={mostBehind} />}
        <p className="text-sm text-muted">
          {mostBehind && 'O traço é hoje. '}
          {rest}
        </p>
      </div>
      {links.length > 0 && (
        <Link className="button text-center lg:w-auto" to={to} state={state}>
          Registrar progresso
        </Link>
      )}
    </section>
  )
}
