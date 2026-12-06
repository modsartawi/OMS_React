import { create } from 'zustand'

/**
 * The runs the shell saw finish and the caller has not opened since (ticket 4831): the menu entry's count. Kept in
 * `localStorage` so a reload does not forget a run that finished a minute ago; a run leaves the set when it is opened
 * in the viewer or its file is downloaded. `count` is what the menu draws — the shell's poll sets it from the set and
 * the current list (only runs still listed as Done count).
 *
 * `opened` (this session only) remembers every run opened, even before the shell saw it finish — a Display drawn in place
 * on the report page (ticket 4832) is opened the moment it is Done, often before the shell's next read; such a run is
 * never announced and never joins the set afterwards. The page marks a Display opened when it is REQUESTED (a quick one
 * can finish before the page's first read) and unmarks it if it moves to the background.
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
  opened: string[]
  count: number
  add: (ids: readonly string[]) => void
  markOpened: (id: string) => void
  /** A Display that moved to the background (or whose wait failed): not opened after all, so the shell announces it. */
  unmarkOpened: (id: string) => void
  setCount: (count: number) => void
}

export const useUnopenedRuns = create<UnopenedState>((set) => ({
  ids: load(),
  opened: [],
  count: 0,
  add: (ids) =>
    set((prev) => {
      const fresh = ids.filter((id) => !prev.opened.includes(id))
      if (fresh.length === 0) return prev
      const next = [...new Set([...prev.ids, ...fresh])].slice(-200)
      save(next)
      return { ids: next }
    }),
  markOpened: (id) =>
    set((prev) => {
      const opened = prev.opened.includes(id) ? prev.opened : [...prev.opened, id].slice(-200)
      if (!prev.ids.includes(id)) return opened === prev.opened ? prev : { opened }
      const next = prev.ids.filter((x) => x !== id)
      save(next)
      return { ids: next, opened, count: Math.max(0, prev.count - 1) }
    }),
  unmarkOpened: (id) =>
    set((prev) => (prev.opened.includes(id) ? { opened: prev.opened.filter((x) => x !== id) } : prev)),
  setCount: (count) => set((prev) => (prev.count === count ? prev : { count })),
}))
