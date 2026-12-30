import { useRef, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router'
import { addDays, formatDayTitle, formatHours } from '../format.ts'
import { DOUBLE_TAP_PAUSE } from '../goals/Confirmation.tsx'
import type { GoalsContext } from '../goals/GoalsLayout.tsx'
import { registerLinks } from '../goals/RegisterPage.tsx'
import { useFailure } from '../goals/useFailure.ts'
import { goalsMessage, MOODS } from '../messages.ts'
import type { DayLog, GoalSummary, Habit, Month } from '../types.ts'
import { isActiveOn } from './habitPeriod.ts'
import { LoadFailure } from '../LoadFailure.tsx'
import { MoodFace } from './MoodFace.tsx'
import { save, trackSave } from './requests.ts'
import { useLoaded } from './useLoaded.ts'
import { useToday } from './useToday.ts'

/** Onde quase toda noite fica. Quem dormiu menos ou mais chega lá em poucos toques. */
const USUAL_SLEEP = 8
const MAX_SLEEP = 24

/** Tela inicial. Aberta pelo mês, é a mesma tela em um dia que já passou. */
export function DayPage() {
  const today = useToday()
  const day = useParams().day ?? today
  return <Day key={day} day={day} today={today} />
}

function Day({ day, today }: { day: string; today: string }) {
  const { goals } = useOutletContext<GoalsContext>()
  const { data: month, setData: setMonth, error: loadError, reload } = useLoaded<Month>(
    `/api/months/${day.slice(0, 7)}`,
  )
  const { error, setError, fail } = useFailure(formatDayTitle(day, today))
  const [busy, setBusy] = useState<string[]>([])
  const isToday = day === today

  if (loadError) return <LoadFailure message={loadError} onRetry={reload} />
  if (!month) return <div aria-busy="true" />

  const log = month.days.find((saved) => saved.day === day) ?? { day, mood: null, sleepHours: null }
  const habits = month.habits.filter((habit) => isActiveOn(habit, day))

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
      <div className="mb-5 flex items-baseline justify-between gap-4">
        <h1 className="title">{formatDayTitle(day, today)}</h1>
        {isToday ? (
          <Link className="link shrink-0 text-sm" to={`/mes/dia/${addDays(today, -1)}`}>
            Ontem
          </Link>
        ) : (
          <Link className="link shrink-0 text-sm" to={`/mes/${day.slice(0, 7)}`} state={{ day }}>
            Voltar ao mês
          </Link>
        )}
      </div>

      <section aria-labelledby="habits">
        <div className="mb-2 flex items-baseline justify-between gap-4">
          <h2 id="habits" className="text-lg font-bold">
            Hábitos
          </h2>
          <Link className="link shrink-0 text-sm" to="/hoje/habitos">
            Ver e editar
          </Link>
        </div>
        {habits.length === 0 && (
          <p className="border-t border-line py-3">
            Nenhum hábito neste dia.{' '}
            <Link className="link" to="/hoje/habitos/novo">
              Criar hábito
            </Link>
          </p>
        )}
        <ul>
          {habits.map((habit) => (
            <li key={habit.id} className="border-t border-line">
              <HabitButton
                habit={habit}
                goalName={goals.find((goal) => goal.id === habit.goalId)?.name}
                isDone={habit.days.includes(day)}
                isBusy={busy.includes(`habit-${habit.id}`)}
                onClick={() => toggleHabit(habit)}
              />
            </li>
          ))}
        </ul>
      </section>

      <MoodField mood={log.mood} isBusy={busy.includes('mood')} onChoose={toggleMood} />
      <SleepField log={log} clearError={() => setError('')} onFailure={fail} />
      {error && (
        <p className="error mt-3" role="alert">
          {error}
        </p>
      )}
      {isToday && <GoalsToday goals={goals} />}
    </>
  )
}

type HabitButtonProps = { habit: Habit; goalName?: string; isDone: boolean; isBusy: boolean; onClick: () => void }

function HabitButton({ habit, goalName, isDone, isBusy, onClick }: HabitButtonProps) {
  return (
    // Enquanto salva, continua habilitado para não perder o foco do teclado; o toque é ignorado.
    <button
      className={`flex w-full items-center gap-3 py-2.5 text-left ${isBusy ? 'opacity-60' : ''}`}
      aria-pressed={isDone}
      onClick={onClick}
    >
      <span
        className={`flex size-7 shrink-0 items-center justify-center rounded-[7px] ${isDone ? 'bg-good' : 'bg-empty'}`}
      >
        {isDone && (
          <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="white" strokeWidth="2.4" aria-hidden="true">
            <path d="M3 8.5l3.2 3.2L13 5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </span>
      <span className="min-w-0 leading-snug">
        <span className="font-semibold">{habit.name}</span>{' '}
        {goalName && <span className="block text-sm text-muted">para {goalName}</span>}
      </span>
    </button>
  )
}

type MoodFieldProps = { mood: number | null; isBusy: boolean; onChoose: (level: number) => void }

function MoodField({ mood, isBusy, onChoose }: MoodFieldProps) {
  return (
    <section className="mt-5" aria-labelledby="mood">
      <h2 id="mood" className="mb-2 text-lg font-bold">
        Como foi o dia?
      </h2>
      <div className={`grid grid-cols-5 gap-1.5 ${isBusy ? 'opacity-60' : ''}`}>
        {MOODS.map((name, index) => (
          <button
            key={name}
            className={`flex h-12 items-center justify-center rounded-[10px] ${
              mood === index + 1 ? 'bg-good text-white' : 'bg-empty'
            }`}
            aria-label={name}
            aria-pressed={mood === index + 1}
            onClick={() => onChoose(index + 1)}
          >
            <MoodFace level={index + 1} />
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-sm text-muted">{mood ? MOODS[mood - 1] : 'Toque em um rosto para registrar.'}</p>
    </section>
  )
}

type SleepFieldProps = { log: DayLog; clearError: () => void; onFailure: (failure: unknown) => void }

/** Mostra cada toque na hora e envia um por vez: com vários seguidos, só o último valor precisa chegar. */
function SleepField({ log, clearError, onFailure }: SleepFieldProps) {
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
    <section className="mt-5" aria-labelledby="sleep">
      <h2 id="sleep" className="text-lg font-bold">
        Quanto você dormiu?
      </h2>
      <p className="mb-2 text-sm text-muted">Na noite que terminou neste dia.</p>
      <div className="grid grid-cols-[3.5rem_1fr_3.5rem] items-center gap-2">
        <button className="step" aria-label="Meia hora a menos" onClick={() => add(-0.5)}>
          −
        </button>
        <p className="text-center" aria-live="polite">
          {hours === null ? (
            <span className="text-muted">Sem registro</span>
          ) : (
            <span className="text-2xl font-bold">{formatHours(hours)}</span>
          )}
        </p>
        <button className="step" aria-label="Meia hora a mais" onClick={() => add(0.5)}>
          +
        </button>
      </div>
      {hours !== null && (
        <button className="link mt-2 py-1 text-sm" onClick={() => change(null)}>
          Apagar
        </button>
      )}
    </section>
  )
}

/** Como estão as metas, em uma frase, e o caminho para registrar. */
function GoalsToday({ goals }: { goals: GoalSummary[] }) {
  if (goals.length === 0) {
    return (
      <section className="mt-6 border-t border-line pt-4">
        <h2 className="text-lg font-bold">Nenhuma meta ainda</h2>
        <p>
          <Link className="link" to="/metas/nova">
            Criar meta
          </Link>
        </p>
      </section>
    )
  }

  const { lead, rest } = goalsMessage(goals)
  const links = goals.flatMap(registerLinks)
  // Com uma opção só, não há o que perguntar.
  const { to, state } = links.length === 1 ? links[0] : { to: '/registrar' }
  return (
    <section className="mt-6 flex flex-1 flex-col border-t border-line pt-4">
      <h2 className="text-lg leading-snug font-bold">{lead}</h2>
      <p className="mb-4">{rest}</p>
      {links.length > 0 && (
        <Link className="button mt-auto text-center" to={to} state={state}>
          Registrar progresso
        </Link>
      )}
    </section>
  )
}
