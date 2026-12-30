import { Link, useOutletContext } from 'react-router'
import type { GoalsContext } from '../goals/GoalsLayout.tsx'
import { TONE_CLASS } from '../goals/MeasurePanel.tsx'
import { frequencyMessage } from '../messages.ts'
import type { Habit } from '../types.ts'
import { gridDays, monthLabels, WEEKS } from './frequencyGrid.ts'
import { isActiveOn } from './habitPeriod.ts'
import { LoadFailure } from '../LoadFailure.tsx'
import { useHabits } from './useHabits.ts'

/** Todos os hábitos, com a frequência dos últimos 6 meses. Marcar é na tela Hoje. */
export function HabitsPage() {
  const { habits, error, reload } = useHabits()

  if (error) return <LoadFailure message={error} onRetry={reload} />
  if (!habits) return <div aria-busy="true" />

  if (habits.length === 0) {
    return (
      <div className="flex flex-1 flex-col justify-center">
        <h1 className="title mb-2">Crie seu primeiro hábito</h1>
        <p className="mb-6 text-muted">
          O que você quer fazer no dia a dia, como ler ou treinar. Pode servir a uma meta ou não.
        </p>
        <Link className="button text-center" to="/hoje/habitos/novo">
          Criar hábito
        </Link>
      </div>
    )
  }

  return (
    <>
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h1 className="title">Seus hábitos</h1>
        <Link className="link shrink-0 text-sm" to="/hoje/habitos/novo">
          Novo hábito
        </Link>
      </div>
      {habits
        .toSorted((one, other) => Number(hasStopped(one)) - Number(hasStopped(other)))
        .map((habit) => (
          <HabitPanel key={habit.id} habit={habit} />
        ))}
    </>
  )
}

function hasStopped({ endDate, today }: Habit) {
  return endDate !== null && endDate < today
}

function HabitPanel({ habit }: { habit: Habit }) {
  const { goals } = useOutletContext<GoalsContext>()
  const { id, name, goalId, today } = habit
  const goalName = goals.find((goal) => goal.id === goalId)?.name
  const { tone, lead, rest } = frequencyMessage(habit)

  return (
    <section className="border-t border-line pt-4 pb-6" aria-labelledby={`habit-${id}`}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 id={`habit-${id}`} className="min-w-0 text-lg leading-snug font-bold">
          {name}
        </h2>
        <Link className="link shrink-0 text-sm" to={`/hoje/habitos/${id}`} aria-label={`Editar ${name}`}>
          Editar
        </Link>
      </div>
      {goalName && <p className="text-sm text-muted">para {goalName}</p>}
      <p className="mt-1 text-sm">
        <strong className={TONE_CLASS[tone]}>{lead}</strong> {rest}
      </p>
      {isActiveOn(habit, today) && <FrequencyGrid habit={habit} />}
    </section>
  )
}

/** Uma coluna por semana, de domingo a sábado. O verde é um só: o dia foi feito ou não foi. */
function FrequencyGrid({ habit }: { habit: Habit }) {
  const { startDate, today } = habit
  const doneDays = new Set(habit.days)
  const days = gridDays(today)
  const doneCount = days.filter((day) => doneDays.has(day)).length
  const gridTemplateColumns = `repeat(${WEEKS}, minmax(0, 1fr))`

  return (
    <div
      className="mt-3"
      role="img"
      aria-label={`Últimos 6 meses: ${doneCount} ${doneCount === 1 ? 'dia feito' : 'dias feitos'}.`}
    >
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

/** Antes do início o hábito não existia, então o dia não conta como falta. */
function cellClass(day: string, startDate: string, doneDays: Set<string>) {
  if (day < startDate) return 'border border-empty'
  return doneDays.has(day) ? 'bg-good' : 'bg-empty'
}
