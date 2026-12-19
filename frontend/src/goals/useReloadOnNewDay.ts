import { useEffect } from 'react'
import { todayInSaoPaulo } from '../format.ts'

/** O celular mantém a tela aberta de um dia para o outro, e ela continuaria mostrando o dia antigo. */
export function useReloadOnNewDay(loadedOn: string | undefined, reload: () => void) {
  useEffect(() => {
    function reloadIfDayChanged() {
      const isVisible = document.visibilityState === 'visible'
      if (isVisible && loadedOn && loadedOn !== todayInSaoPaulo()) reload()
    }
    document.addEventListener('visibilitychange', reloadIfDayChanged)
    return () => document.removeEventListener('visibilitychange', reloadIfDayChanged)
  })
}
