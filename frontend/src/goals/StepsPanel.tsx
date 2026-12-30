import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { request } from '../api.ts'
import { formatShortDay, formatSteps } from '../format.ts'
import { stepsHeadline, stepsMessage } from '../messages.ts'
import type { Goal, Step } from '../types.ts'
import { ChangeDeadlineLink } from './ChangeDeadlineLink.tsx'
import { DOUBLE_TAP_PAUSE } from './Confirmation.tsx'
import { TONE_CLASS } from './MeasurePanel.tsx'
import { useFailure } from './useFailure.ts'

const RECENT_COMPLETED = 3
const MANY_STEPS = 20

type Props = { goal: Goal; onGoalChange: (goal: Goal) => void }

export function StepsPanel({ goal, onGoalChange }: Props) {
  const [busy, setBusy] = useState(false)
  const { error, setError, fail } = useFailure(goal.name)
  const heading = useRef<HTMLHeadingElement>(null)
  const { tone, lead, rest } = stepsMessage(goal)
  const nextStep = goal.steps.find(({ completedOn }) => !completedOn)
  const hasStarted = goal.situation !== 'NOT_STARTED'

  async function changeStep(step: Step, method: 'PUT' | 'DELETE') {
    setBusy(true)
    setError('')
    try {
      onGoalChange(await request<Goal>(`/api/steps/${step.id}/completion`, { method }))
      // A linha tocada muda de lugar, e o foco se perderia com ela.
      heading.current?.focus({ preventScroll: true })
      // O mesmo botão já aponta para outra etapa, e um toque duplo concluiria as duas.
      setTimeout(() => setBusy(false), DOUBLE_TAP_PAUSE)
    } catch (failure) {
      fail(failure)
      setBusy(false)
    }
  }

  return (
    <>
      <h1 ref={heading} tabIndex={-1} className="title">
        {stepsHeadline(goal)}
      </h1>
      <div className="two-columns">
        <div>
          <StepsBar goal={goal} />
          <p aria-live="polite">
            <strong className={TONE_CLASS[tone]}>{lead}</strong> {rest}
          </p>
          <ChangeDeadlineLink goal={goal} />
        </div>
        <div className="flex flex-1 flex-col">
          <StepList
            goal={goal}
            nextStep={nextStep}
            canChange={hasStarted}
            busy={busy}
            onComplete={(step) => changeStep(step, 'PUT')}
            onReopen={(step) => changeStep(step, 'DELETE')}
          />
          {(error || (nextStep && hasStarted)) && (
            <div className="sticky bottom-14 mt-auto bg-white pt-3 pb-4 lg:bottom-0">
              {error && (
                <p className="error mb-3" role="alert">
                  {error}
                </p>
              )}
              {nextStep && (
                <button className="button" disabled={busy} onClick={() => changeStep(nextStep, 'PUT')}>
                  Concluir próxima etapa
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  )
}

/** Mostra quantas etapas foram concluídas, e não quais: elas podem ser feitas fora de ordem. */
function StepsBar({ goal }: { goal: Goal }) {
  const { startDate, deadline, today } = goal
  const { completed, total } = goal.stepsPace!
  const hasManySteps = total > MANY_STEPS
  const elapsed = (Date.parse(today) - Date.parse(startDate)) / (Date.parse(deadline) - Date.parse(startDate))
  const showsToday = elapsed >= 0 && elapsed <= 1
  // O deslocamento cresce com a posição, então a marca nunca passa das bordas.
  const todayPosition = { left: `${elapsed * 100}%`, transform: `translateX(-${elapsed * 100}%)` }

  return (
    <div
      className="relative my-3 pt-6 pb-1"
      role="img"
      aria-label={`${completed} de ${formatSteps(total)} ${total === 1 ? 'concluída' : 'concluídas'}`}
    >
      <div
        className="grid h-[18px]"
        style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))`, gap: hasManySteps ? 1 : 3 }}
      >
        {goal.steps.map((step, index) => (
          <span
            key={step.id}
            data-testid="part"
            className={`${hasManySteps ? 'rounded-[1px]' : 'rounded-[3px]'} ${index < completed ? 'bg-good' : 'bg-empty'}`}
          />
        ))}
      </div>
      {showsToday && (
        <>
          <span className="absolute top-0 text-xs font-semibold whitespace-nowrap" style={todayPosition}>
            hoje
          </span>
          <span data-testid="today" className="absolute top-5 bottom-0 w-0.5 bg-ink" style={todayPosition} />
        </>
      )}
    </div>
  )
}

type StepListProps = {
  goal: Goal
  nextStep?: Step
  canChange: boolean
  busy: boolean
  onComplete: (step: Step) => void
  onReopen: (step: Step) => void
}

function StepList({ goal, nextStep, canChange, busy, onComplete, onReopen }: StepListProps) {
  const [showAll, setShowAll] = useState(false)
  const list = useRef<HTMLUListElement>(null)
  const pending = goal.steps.filter(({ completedOn }) => !completedOn)
  const completed = goal.steps
    .filter(({ completedOn }) => completedOn)
    .toReversed()
    .sort((one, other) => other.completedOn!.localeCompare(one.completedOn!))
  const visibleCompleted = showAll ? completed : completed.slice(0, RECENT_COMPLETED)

  /** O botão tocado some, então o foco vai para a primeira etapa que apareceu. */
  function showAllCompleted() {
    flushSync(() => setShowAll(true))
    list.current?.children[pending.length + RECENT_COMPLETED].querySelector('button')?.focus()
  }

  return (
    <div className="mt-4 mb-4">
      <ul ref={list}>
        {pending.map((step) => (
          <li key={step.id} className="flex items-center justify-between gap-4 border-t border-line py-1">
            <span className={`min-w-0 py-2 ${step === nextStep ? 'font-semibold' : ''}`}>{step.name}</span>
            {step === nextStep ? (
              <span className="shrink-0 text-sm text-muted">próxima</span>
            ) : (
              canChange && <StepButton action="Concluir" step={step} busy={busy} onClick={onComplete} />
            )}
          </li>
        ))}
        {visibleCompleted.map((step) => (
          <li key={step.id} className="flex items-center justify-between gap-4 border-t border-line py-1">
            <span className="min-w-0 py-2">
              <span className="block">{step.name}</span>
              <span className="block text-sm text-muted">{completionDay(step.completedOn!, goal.today)}</span>
            </span>
            <StepButton action="Reabrir" step={step} busy={busy} onClick={onReopen} />
          </li>
        ))}
      </ul>
      {visibleCompleted.length < completed.length && (
        <button className="link mt-2 text-sm" onClick={showAllCompleted}>
          Ver todas as {completed.length} concluídas
        </button>
      )}
    </div>
  )
}

type StepButtonProps = { action: string; step: Step; busy: boolean; onClick: (step: Step) => void }

function StepButton({ action, step, busy, onClick }: StepButtonProps) {
  return (
    // A margem de rolagem impede que o botão fixo no pé da tela cubra o que recebe foco pelo teclado.
    <button
      className="link shrink-0 scroll-mb-24 py-2 text-sm"
      aria-label={`${action} ${step.name}`}
      disabled={busy}
      onClick={() => onClick(step)}
    >
      {action}
    </button>
  )
}

export function completionDay(completedOn: string, today: string) {
  return completedOn === today ? 'feita hoje' : `feita em ${formatShortDay(completedOn, today)}`
}
