import { request } from '../api.ts'

const pendingSaves = new Set<Promise<unknown>>()

/** Quem marca um dia e abre o mês em seguida precisa ver a marca lá, então load espera o que passa por aqui. */
export async function trackSave(saving: Promise<unknown>) {
  pendingSaves.add(saving)
  try {
    await saving
  } finally {
    pendingSaves.delete(saving)
  }
}

export function save(path: string, options: { method: string; json?: unknown }) {
  return trackSave(request(path, options))
}

export async function load<T>(path: string) {
  await Promise.allSettled(pendingSaves)
  return request<T>(path)
}
