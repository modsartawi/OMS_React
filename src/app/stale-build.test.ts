import { describe, expect, it, vi } from 'vitest'
import { isStaleChunkError, reloadForNewBuild } from './stale-build'

function memory() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
}

describe('a tab from an older build', () => {
  it('knows a missing chunk from any other failure', () => {
    expect(isStaleChunkError(new TypeError('Failed to fetch dynamically imported module: https://x/assets/SimulatorPage-DeA7gsL5.js'))).toBe(true)
    expect(isStaleChunkError(new TypeError('Importing a module script failed.'))).toBe(true)
    expect(isStaleChunkError(new TypeError("Cannot read properties of undefined (reading 'trim')"))).toBe(false)
    expect(isStaleChunkError(undefined)).toBe(false)
  })

  it('reloads once per address, then lets the error show', () => {
    const storage = memory()
    const reload = vi.fn()
    expect(reloadForNewBuild(storage, 1_000, reload)).toBe(true)
    expect(reloadForNewBuild(storage, 20_000, reload)).toBe(false)
    expect(reload).toHaveBeenCalledTimes(1)
    expect(reloadForNewBuild(storage, 1_000 + 61_000, reload)).toBe(true)
    expect(reload).toHaveBeenCalledTimes(2)
  })
})
