import { useEffect, useId, useRef, useState } from 'react'

/** Um botão novo no lugar do que foi tocado receberia também o segundo toque de um toque duplo. */
export const DOUBLE_TAP_PAUSE = 600

type Props = {
  /** O que será apagado. O aviso de que não dá para desfazer já vem junto. */
  question: string
  action: string
  busy: boolean
  onConfirm: () => void
  onCancel: () => void
}

/** Entra no lugar do botão que a abriu e recebe o foco, para quem usa leitor de tela ouvir a pergunta. */
export function Confirmation({ question, action, busy, onConfirm, onCancel }: Props) {
  const id = useId()
  const box = useRef<HTMLDivElement>(null)

  const [ready, setReady] = useState(false)

  useEffect(() => {
    box.current?.focus()
    const pause = setTimeout(() => setReady(true), DOUBLE_TAP_PAUSE)
    return () => clearTimeout(pause)
  }, [])

  return (
    <div ref={box} role="group" aria-labelledby={id} tabIndex={-1} className="outline-none">
      <p id={id} className="mb-3 font-semibold wrap-anywhere">
        {question} Não dá para desfazer.
      </p>
      <button type="button" className="button" disabled={busy || !ready} onClick={onConfirm}>
        {action}
      </button>
      <button type="button" className="w-full pt-3 text-muted" disabled={busy} onClick={onCancel}>
        Voltar
      </button>
    </div>
  )
}
