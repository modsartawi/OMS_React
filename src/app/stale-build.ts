/**
 * A deploy replaces every hashed chunk. A tab opened before it still runs the OLD index and asks for chunks that are
 * gone, so the next lazy screen fails with "Failed to fetch dynamically imported module" (seen on the Insurance
 * rules simulator, 2026-12-03). Reloading fetches the new index and the screen opens. Reload once per address per
 * minute, so a chunk that is really missing shows the error instead of reloading forever.
 */
const CHUNK_ERROR = /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS/i
const KEY = 'oms.staleBuildReloadAt'
const WINDOW_MS = 60_000

export function isStaleChunkError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : String((error as { message?: unknown })?.message ?? '')
  return CHUNK_ERROR.test(message)
}

/** True when the page was reloaded (the caller stops); false when it already tried for this address within a minute. */
export function reloadForNewBuild(
  storage: Pick<Storage, 'getItem' | 'setItem'> = sessionStorage,
  now = Date.now(),
  reload = () => window.location.reload(),
  here = typeof window === 'undefined' ? '' : window.location.pathname + window.location.search,
): boolean {
  try {
    const last = JSON.parse(storage.getItem(KEY) ?? 'null') as { at: number; here: string } | null
    if (last && last.here === here && now - last.at < WINDOW_MS) return false
    storage.setItem(KEY, JSON.stringify({ at: now, here }))
  } catch {
    /* storage unavailable: still reload once — the worst case is the error page after it */
  }
  reload()
  return true
}
