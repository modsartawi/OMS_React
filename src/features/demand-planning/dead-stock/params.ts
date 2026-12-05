// oms 1051 / 1052 (BackOffice spec 4802): the dead-stock pages keep what they show in the address (a store, a tab, a
// filter, a page, the thing opened), so a link opens the same view and Back works.

import { useSearchParams } from 'react-router'

/** The query with `patch` applied: a value sets its key, an empty one removes it; every other key stays. Pure. */
export function patched(params: URLSearchParams, patch: Record<string, string>): URLSearchParams {
  const next = new URLSearchParams(params)
  for (const [key, value] of Object.entries(patch)) {
    if (value) next.set(key, value)
    else next.delete(key)
  }
  return next
}

/** The address's query, and a way to patch it in place (no new history entry for a filter or a page). */
export function usePatchParams(): [URLSearchParams, (patch: Record<string, string>) => void] {
  const [params, setParams] = useSearchParams()
  return [params, (patch) => setParams(patched(params, patch), { replace: true })]
}
