import { useRef, useState, type MouseEvent, type ReactNode } from 'react'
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
import { LoadFailure } from '../LoadFailure.tsx'
import { daySummary } from '../messages.ts'
import type { DayLog, Habit, Month } from '../types.ts'
import { MoodDot, SleepBar } from './DayMarks.tsx'
import { dayKind, KIND_CLASS } from './habitPeriod.ts'
import { load } from './requests.ts'
import { useLoaded } from './useLoaded.ts'
import { useToday } from './useToday.ts'

/** Os números que cabem no celular. No computador, aparecem todos. */
const AXIS_DAYS = [1, 5, 10, 15, 20, 25, 30]

export function MonthPage() {
  const today = useToday()
  const month = useParams().month ?? today.slice(0, 7)
  // A virada do dia também recarrega, para o dia novo entrar no quadro.
  return <MonthView key={`${month} ${today}`} month={month} today={today} />
}

function MonthView({ month, today }: { month: string; today: string }) {
  const { data, error, reload } = useLoaded(() => load<Month>(`/api/months/${month}`))
  const openedDay = (useLocation().state as { day?: string } | null)?.day
  const days = daysOfMonth(month)
  const isCurrent = month === today.slice(0, 7)
  const lastDay = isCurrent ? today : days[days.length - 1]
  const [chosen, setChosen] = useState(openedDay ?? (isCurrent ? today : days[0]))
  const axis = useRef<HTMLDivElement>(null)

  if (error) return <LoadFailure message={error} onRetry={reload} />
  if (!data) return <div aria-busy="true" />

  /** Vale para o quadro inteiro. Um toque nos nomes ou nos totais, ao lado dos dias, não escolhe nada. */
  function chooseTouched(event: MouseEvent) {
    const { left, width } = axis.current!.getBoundingClientRect()
    const touched = days[Math.floor(((event.clientX - left) / width) * days.length)]
    if (touched) setChosen(touched < lastDay ? touched : lastDay)
  }

  const strip = { days, chosen }
  return (
    <>
      <div className="mb-4 flex items-center gap-1.5 lg:mb-6">
        <h1 className="title mr-auto">{formatMonthTitle(month)}</h1>
        <Link className="arrow" to={`/mes/${addMonths(month, -1)}`} aria-label="Mês anterior">
          ‹
        </Link>
        {isCurrent ? (
          <span className="arrow opacity-40" aria-hidden="true">
            ›
          </span>
        ) : (
          <Link className="arrow" to={`/mes/${addMonths(month, 1)}`} aria-label="Próximo mês">
            ›
          </Link>
        )}
      </div>

      {/* Pelo teclado e pelo leitor de tela, o dia se escolhe nos botões abaixo do quadro. */}
      <div className="cursor-pointer" data-testid="chart" onClick={chooseTouched}>
        <div className="month-row mb-2" aria-hidden="true">
          <div ref={axis} data-testid="axis" className="month-days">
            {days.map((day) => (
              <AxisDay key={day} day={Number(day.slice(8))} chosen={Number(chosen.slice(8))} />
            ))}
          </div>
        </div>
        {data.habits.length === 0 && <p className="py-3">Nenhum hábito neste mês.</p>}
        <ul>
          {data.habits.map((habit) => (
            <li key={habit.id} className="month-row mb-3 lg:mb-0 lg:min-h-11">
              <HabitStrip habit={habit} lastDay={lastDay} {...strip} />
            </li>
          ))}
        </ul>
        <MoodStrip logs={data.days} {...strip} />
        <SleepStrip logs={data.days} {...strip} />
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

type StripProps = { days: string[]; chosen: string }

/** Ao lado do dia escolhido o número some no celular, onde os dois não cabem. */
function AxisDay({ day, chosen }: { day: number; chosen: number }) {
  if (day === chosen) {
    return (
      <span className="-mx-1 rounded-[6px] bg-ink py-0.5 text-center text-xs font-semibold text-white lg:mx-0">
        {day}
      </span>
    )
  }
  const fitsOnPhone = AXIS_DAYS.includes(day) && Math.abs(day - chosen) > 1
  return (
    <span
      className={`flex items-center justify-center text-xs text-muted ${fitsOnPhone ? '' : 'max-lg:invisible'}`}
    >
      {day}
    </span>
  )
}

function StripTitle({ name, note }: { name: string; note: string }) {
  return (
    <>
      <span className="min-w-0 leading-tight font-medium lg:col-start-1 lg:row-start-1">{name}</span>
      <span className="text-right text-sm text-muted lg:col-start-3 lg:row-start-1">{note}</span>
    </>
  )
}

function HabitStrip({ habit, days, chosen, lastDay }: StripProps & { habit: Habit; lastDay: string }) {
  const kinds = days.map((day) => (day > lastDay ? 'off' : dayKind(habit, day)))
  const countable = kinds.filter((kind) => kind !== 'off').length
  const note =
    countable === 0
      ? `começa ${formatShortDay(habit.startDate, habit.today)}`
      : `${kinds.filter((kind) => kind === 'done').length} de ${countable}`

  return (
    <>
      <StripTitle name={habit.name} note={note} />
      <div className="month-days" aria-hidden="true">
        {kinds.map((kind, index) => (
          <span
            key={days[index]}
            data-testid="cell"
            data-kind={kind}
            className={`h-4.5 rounded-[3px] lg:h-6 lg:rounded-[5px] ${KIND_CLASS[kind]} ${
              days[index] === chosen ? 'outline-2 outline-offset-1 outline-ink' : ''
            }`}
          />
        ))}
      </div>
    </>
  )
}

type LogsProps = StripProps & { logs: DayLog[] }
type LogStripProps = LogsProps & { name: string; note: string; draw: (log: DayLog, isChosen: boolean) => ReactNode }

/** Um dia sem registro fica vazio, e não com um valor inventado. */
function LogStrip({ name, note, logs, days, chosen, draw }: LogStripProps) {
  return (
    <div className="month-row mt-4">
      <StripTitle name={name} note={note} />
      <div className="month-days" aria-hidden="true">
        {days.map((day) => {
          const log = logs.find((saved) => saved.day === day)
          return (
            <span key={day} className="relative h-13">
              {log && draw(log, day === chosen)}
            </span>
          )
        })}
      </div>
    </div>
  )
}

function MoodStrip(props: LogsProps) {
  const hasMood = props.logs.some(({ mood }) => mood !== null)
  return (
    <LogStrip
      name="Humor"
      note={hasMood ? 'bem no alto' : 'sem registro'}
      draw={({ mood }, isChosen) => mood !== null && <MoodDot mood={mood} isChosen={isChosen} testId="mood" />}
      {...props}
    />
  )
}

function SleepStrip(props: LogsProps) {
  const nights = props.logs.flatMap(({ sleepHours }) => sleepHours ?? [])
  const average = nights.reduce((total, hours) => total + hours, 0) / nights.length
  return (
    <LogStrip
      name="Sono"
      note={nights.length > 0 ? `média de ${formatCalculated(average)} h` : 'sem registro'}
      draw={({ sleepHours }, isChosen) =>
        sleepHours !== null && <SleepBar hours={sleepHours} isChosen={isChosen} testId="sleep" />
      }
      {...props}
    />
  )
}

type ChosenDayProps = { month: Month; day: string; today: string; onPrevious?: () => void; onNext?: () => void }

function ChosenDay({ month, day, today, onPrevious, onNext }: ChosenDayProps) {
  const { log, habits } = daySummary(month, day)
  return (
    <section
      className="mt-6 flex flex-col gap-4 rounded-[14px] bg-soft p-4 lg:flex-row lg:items-center lg:px-6 lg:py-5"
      aria-label="Dia escolhido"
    >
      <div className="flex-1">
        <h2 className="text-lg leading-snug font-semibold" aria-live="polite">
          {formatDayTitle(day, today)}
        </h2>
        <p>{habits}</p>
        <p className="text-sm text-muted">{log}</p>
      </div>
      <div className="flex items-center gap-1.5">
        <button className="arrow" aria-label="Dia anterior" disabled={!onPrevious} onClick={onPrevious}>
          ‹
        </button>
        <button className="arrow" aria-label="Próximo dia" disabled={!onNext} onClick={onNext}>
          ›
        </button>
        <Link
          className="quiet-button py-2.5 text-center max-lg:flex-1"
          to={day === today ? '/hoje' : `/mes/dia/${day}`}
        >
          Corrigir este dia
        </Link>
      </div>
    </section>
  )
}
