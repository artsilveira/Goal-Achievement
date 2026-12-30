/** A boca de cada humor, de muito mal a muito bem. */
const MOUTHS = [
  'M8 17q4-5 8 0',
  'M8.5 16q3.5-2.5 7 0',
  'M8.5 15.5h7',
  'M8.5 14.5q3.5 3 7 0',
  'M7.5 13.5h9q-1 5-4.5 5t-4.5-5z',
]

/** Vai de 1 a 5. Desenhado aqui, e não com emoji, para seguir a cor do texto e ser igual em todo aparelho. */
export function MoodFace({ level }: { level: number }) {
  return (
    <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path d={MOUTHS[level - 1]} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8.8 9.5v.01M15.2 9.5v.01" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  )
}
