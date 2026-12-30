import { useEffect, useState } from 'react'
import { load } from './requests.ts'

/** Busca os dados ao abrir a tela. Para outro endereço, a tela precisa de outra key. */
export function useLoaded<T>(path: string) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState('')

  async function reload() {
    setError('')
    try {
      setData(await load<T>(path))
    } catch (failure) {
      setError((failure as Error).message)
    }
  }

  useEffect(() => {
    void reload()
  }, [])

  return { data, setData, error, reload }
}
