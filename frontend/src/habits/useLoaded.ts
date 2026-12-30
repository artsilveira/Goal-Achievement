import { useEffect, useState } from 'react'

/** Busca os dados ao abrir a tela. Para buscar outra coisa, a tela precisa de outra key. */
export function useLoaded<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState('')

  async function reload() {
    setError('')
    try {
      setData(await load())
    } catch (failure) {
      setError((failure as Error).message)
    }
  }

  useEffect(() => {
    void reload()
  }, [])

  return { data, setData, error, reload }
}
