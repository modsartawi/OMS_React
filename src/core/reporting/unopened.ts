import { create } from 'zustand'

/**
 * The runs the shell saw finish and the caller has not opened since (ticket 4831): the menu entry's count. Kept in
 * `localStorage` so a reload does not forget a run that finished a minute ago; a run leaves the set when it is opened
 * in the viewer or its file is downloaded. `count` is what the menu draws — the shell's poll sets it from the set and
 * the current list (only runs still listed as Done count).
 */
const STORAGE_KEY = 'oms.reporting.unopened'

function load(): string[] {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY)
    const ids: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(ids) ? ids.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

function save(ids: string[]): void {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(ids))
  } catch {
    // A full or blocked storage only costs the count across a reload.
  }
}

interface UnopenedState {
  ids: string[]
  count: number
  add: (ids: readonly string[]) => void
  markOpened: (id: string) => void
  setCount: (count: number) => void
}

export const useUnopenedRuns = create<UnopenedState>((set) => ({
  ids: load(),
  count: 0,
  add: (ids) =>
    set((prev) => {
      const next = [...new Set([...prev.ids, ...ids])].slice(-200)
      save(next)
      return { ids: next }
    }),
  markOpened: (id) =>
    set((prev) => {
      if (!prev.ids.includes(id)) return prev
      const next = prev.ids.filter((x) => x !== id)
      save(next)
      return { ids: next, count: Math.max(0, prev.count - 1) }
    }),
  setCount: (count) => set((prev) => (prev.count === count ? prev : { count })),
}))
