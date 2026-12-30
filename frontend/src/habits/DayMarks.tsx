/** Uma noite maior que isso enche a barra. */
const TALLEST_SLEEP = 12
/** Do humor 1, embaixo, ao 5, no alto. */
const MOOD_STEP = 20

type Mark = { isChosen?: boolean; testId: string }

/** Marcas de um dia em uma célula de altura fixa. O cinza deixa o verde só para hábito feito. */
export function SleepBar({ hours, isChosen, testId }: Mark & { hours: number }) {
  return (
    <span
      data-testid={testId}
      className={`absolute inset-x-0 bottom-0 rounded-[4px] ${isChosen ? 'bg-ink' : 'bg-quiet'}`}
      style={{ height: `${(Math.min(hours, TALLEST_SLEEP) / TALLEST_SLEEP) * 100}%` }}
    />
  )
}

export function MoodDot({ mood, isChosen, testId }: Mark & { mood: number }) {
  return (
    <span
      data-testid={testId}
      className={`absolute left-1/2 size-2 -translate-x-1/2 translate-y-1/2 rounded-full ${
        isChosen ? 'bg-ink' : 'bg-quiet'
      }`}
      style={{ bottom: `${mood * MOOD_STEP - MOOD_STEP / 2}%` }}
    />
  )
}
