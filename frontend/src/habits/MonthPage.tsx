import { useState, type MouseEvent, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import {
  addDays,
  addMonths,
  daysOfMonth,
  formatCalculated,
  formatDayTitle,
  formatMonthTitle,
  formatShortDay,
} from '../format.ts'
import { daySummary } from '../messages.ts'
import type { DayLog, Habit, Month } from '../types.ts'
import { isActiveOn } from './habitPeriod.ts'
import { LoadFailure } from '../LoadFailure.tsx'
import { useLoaded } from './useLoaded.ts'
import { useToday } from './useToday.ts'

/** Largura de um dia nos desenhos. Todos usam a mesma, para cada dia cair na mesma coluna. */
const DAY_WIDTH = 10
const AXIS_DAYS = [1, 5, 10, 15, 20, 25, 30]
const MOOD_HEIGHT = 56
const SLEEP_HEIGHT = 52
/** Uma noite maior que isso enche a coluna. */
const TALLEST_SLEEP = 12
const ARROW_CLASS = 'step flex h-11 w-11 items-center justify-center'

export function MonthPage() {
  const today = useToday()
  const month = useParams().month ?? today.slice(0, 7)
  // A virada do dia também recarrega, para o dia novo entrar no quadro.
  return <MonthView key={`${month} ${today}`} month={month} today={today} />
}

function MonthView({ month, today }: { month: string; today: string }) {
  const { data, error, reload } = useLoaded<Month>(`/api/months/${month}`)
  const openedDay = (useLocation().state as { day?: string } | null)?.day
  const days = daysOfMonth(month)
  const isCurrent = month === today.slice(0, 7)
  const lastDay = isCurrent ? today : days[days.length - 1]
  const [chosen, setChosen] = useState(openedDay ?? (isCurrent ? today : days[0]))

  if (error) return <LoadFailure message={error} onRetry={reload} />
  if (!data) return <div aria-busy="true" />

  function chooseTouched(event: MouseEvent<HTMLDivElement>) {
    const { left, width } = event.currentTarget.getBoundingClientRect()
    const touched = days[Math.floor(((event.clientX - left) / width) * days.length)]
    if (touched) setChosen(touched < lastDay ? touched : lastDay)
  }

  return (
    <>
      <div className="mb-4 flex items-center gap-1">
        <h1 className="title mr-auto">{formatMonthTitle(month)}</h1>
        <Link className={ARROW_CLASS} to={`/mes/${addMonths(month, -1)}`} aria-label="Mês anterior">
          ‹
        </Link>
        {isCurrent ? (
          <span className={`${ARROW_CLASS} opacity-60`} aria-hidden="true">
            ›
          </span>
        ) : (
          <Link className={ARROW_CLASS} to={`/mes/${addMonths(month, 1)}`} aria-label="Próximo mês">
            ›
          </Link>
        )}
      </div>

      {/* Pelo teclado e pelo leitor de tela, o dia se escolhe nos botões abaixo do quadro. */}
      <div className="relative cursor-pointer" data-testid="chart" onClick={chooseTouched}>
        <span
          className="absolute top-5 -bottom-1 rounded-[4px] bg-line/60"
          style={{ left: `${(days.indexOf(chosen) / days.length) * 100}%`, width: `${100 / days.length}%` }}
        />
        <div className="relative">
          <DayAxis count={days.length} />
          {data.habits.length === 0 && <p className="py-3">Nenhum hábito neste mês.</p>}
          <ul>
            {data.habits.map((habit) => (
              <li key={habit.id} className="mb-3">
                <HabitStrip habit={habit} days={days} lastDay={lastDay} />
              </li>
            ))}
          </ul>
          <MoodStrip logs={data.days} days={days} />
          <SleepStrip logs={data.days} days={days} />
        </div>
      </div>

      <ChosenDay
        month={data}
        day={chosen}
        today={today}
        onPrevious={chosen > days[0] ? () => setChosen(addDays(chosen, -1)) : undefined}
        onNext={chosen < lastDay ? () => setChosen(addDays(chosen, 1)) : undefined}
      />
    </>
  )
}

function DayAxis({ count }: { count: number }) {
  return (
    <div className="relative mb-2 h-4 text-xs text-muted" aria-hidden="true">
      {AXIS_DAYS.filter((day) => day <= count).map((day) => (
        <span
          key={day}
          className="absolute -translate-x-1/2 whitespace-nowrap"
          style={{ left: `${((day - 0.5) / count) * 100}%` }}
        >
          {day}
        </span>
      ))}
    </div>
  )
}

function StripTitle({ name, note }: { name: string; note: string }) {
  return (
    <p className="mb-1 flex items-baseline justify-between gap-4 text-sm">
      <span className="min-w-0 font-semibold">{name}</span>
      {/* O fundo branco impede a coluna do dia escolhido de passar por trás do texto. */}
      <span className="shrink-0 bg-white pl-2 text-muted">{note}</span>
    </p>
  )
}

function Strip({ days, height, children }: { days: string[]; height: number; children: ReactNode }) {
  return (
    <svg viewBox={`0 0 ${days.length * DAY_WIDTH} ${height}`} className="block w-full" aria-hidden="true">
      {children}
    </svg>
  )
}

function Rule({ y, days }: { y: number; days: string[] }) {
  return <line className="stroke-line" strokeWidth={0.75} x1={0} x2={days.length * DAY_WIDTH} y1={y} y2={y} />
}

const CELL_CLASS = { done: 'fill-good', missed: 'fill-empty', off: 'fill-none stroke-empty' }

function HabitStrip({ habit, days, lastDay }: { habit: Habit; days: string[]; lastDay: string }) {
  const kindOf = (day: string) => {
    if (day > lastDay || !isActiveOn(habit, day)) return 'off'
    return habit.days.includes(day) ? 'done' : 'missed'
  }
  const kinds = days.map(kindOf)
  const countable = kinds.filter((kind) => kind !== 'off').length
  const note =
    countable === 0
      ? `começa ${formatShortDay(habit.startDate, habit.today)}`
      : `${kinds.filter((kind) => kind === 'done').length} de ${countable}`

  return (
    <>
      <StripTitle name={habit.name} note={note} />
      <Strip days={days} height={14}>
        {kinds.map((kind, index) => (
          <rect
            key={days[index]}
            data-testid="cell"
            data-kind={kind}
            className={CELL_CLASS[kind]}
            x={index * DAY_WIDTH + 0.75}
            y={0.5}
            width={DAY_WIDTH - 1.5}
            height={13}
            rx={2}
          />
        ))}
      </Strip>
    </>
  )
}

/** Uma linha liga só dias seguidos: um dia sem registro não teve humor nenhum. */
function MoodStrip({ logs, days }: { logs: DayLog[]; days: string[] }) {
  const moods = days.map((day) => logs.find((log) => log.day === day)?.mood ?? null)
  const x = (index: number) => (index + 0.5) * DAY_WIDTH
  const y = (mood: number) => MOOD_HEIGHT - 6 - (mood - 1) * 11

  return (
    <div className="mt-5">
      <StripTitle name="Humor" note={moods.some(Boolean) ? 'bem no alto, mal embaixo' : 'sem registro'} />
      <Strip days={days} height={MOOD_HEIGHT}>
        {[1, 3, 5].map((mood) => (
          <Rule key={mood} y={y(mood)} days={days} />
        ))}
        {moods.map((mood, index) => {
          const previous = moods[index - 1]
          return (
            mood &&
            previous && (
              <line
                key={days[index]}
                data-testid="mood-line"
                className="stroke-good"
                strokeWidth={1.5}
                x1={x(index - 1)}
                y1={y(previous)}
                x2={x(index)}
                y2={y(mood)}
              />
            )
          )
        })}
        {moods.map(
          (mood, index) =>
            mood && (
              <circle key={days[index]} data-testid="mood" className="fill-good" cx={x(index)} cy={y(mood)} r={3} />
            ),
        )}
      </Strip>
    </div>
  )
}

function SleepStrip({ logs, days }: { logs: DayLog[]; days: string[] }) {
  const nights = logs.flatMap(({ day, sleepHours }) => (sleepHours === null ? [] : [{ day, sleepHours }]))
  const average = nights.reduce((total, { sleepHours }) => total + sleepHours, 0) / nights.length

  return (
    <div className="mt-4">
      <StripTitle name="Sono" note={nights.length > 0 ? `média de ${formatCalculated(average)} h` : 'sem registro'} />
      <Strip days={days} height={SLEEP_HEIGHT}>
        <Rule y={SLEEP_HEIGHT - 0.5} days={days} />
        {nights.map(({ day, sleepHours }) => {
          const height = (Math.min(sleepHours, TALLEST_SLEEP) / TALLEST_SLEEP) * SLEEP_HEIGHT
          return (
            <rect
              key={day}
              data-testid="sleep"
              className="fill-good"
              x={days.indexOf(day) * DAY_WIDTH + 0.75}
              y={SLEEP_HEIGHT - height}
              width={DAY_WIDTH - 1.5}
              height={height}
              rx={2}
            />
          )
        })}
      </Strip>
    </div>
  )
}

type ChosenDayProps = { month: Month; day: string; today: string; onPrevious?: () => void; onNext?: () => void }

function ChosenDay({ month, day, today, onPrevious, onNext }: ChosenDayProps) {
  const { log, habits } = daySummary(month, day)
  return (
    <section className="mt-5 border-t border-line pt-4" aria-label="Dia escolhido">
      <div className="flex items-center gap-1">
        <h2 className="mr-auto text-lg font-bold" aria-live="polite">
          {formatDayTitle(day, today)}
        </h2>
        <button className={ARROW_CLASS} aria-label="Dia anterior" disabled={!onPrevious} onClick={onPrevious}>
          ‹
        </button>
        <button className={ARROW_CLASS} aria-label="Próximo dia" disabled={!onNext} onClick={onNext}>
          ›
        </button>
      </div>
      <p>{log}</p>
      <p className="mb-2">{habits}</p>
      <Link className="link text-sm" to={day === today ? '/hoje' : `/mes/dia/${day}`}>
        Corrigir este dia
      </Link>
    </section>
  )
}
