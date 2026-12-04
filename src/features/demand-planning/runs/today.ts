// Today's rules (oms 1029, BackOffice spec 4715 / ticket 4735). Pure: no React, no `t`.
//
// Every count on Today is a link to its list, and that list must read exactly the rows the count counted. The server
// names, for each count, the API route its list reads (`TodayOpen.api`); here that route becomes the web page's address,
// carrying the route's own filters, and each page reads them back off its address (`runsQuery`, `unmetQuery`, …).
// A part the server returns as absent (`null`) is never drawn — and never shown as zero.

import type {
  TodayCount,
  TodayOpen,
  TodayTotals,
  TodayView,
  TodayWaiting,
  TodayWarehouse,
} from '@/core/models/demand-planning-today'

const BASE = '/demand-planning'

const queryOf = (api: string): URLSearchParams => {
  const at = api.indexOf('?')
  return new URLSearchParams(at < 0 ? '' : api.slice(at + 1))
}

const href = (path: string, query: Record<string, string>): string => {
  const q = new URLSearchParams(Object.entries(query).filter(([, v]) => v !== '')).toString()
  return q ? `${path}?${q}` : path
}

const runPath = (runId: string, page: 'order' | 'release') => `${BASE}/runs/${encodeURIComponent(runId)}/${page}`

/** The value `""`, a param absent, is the page's own default. */
const param = (q: URLSearchParams, key: string, fallback = ''): string => q.get(key) ?? fallback

/**
 * The web page that shows an open's list, on the same filters as its API route; null when the list is not known.
 */
export function openHref(open: TodayOpen): string | null {
  const q = queryOf(open.api)
  switch (open.list) {
    case 'Run':
      return open.runId ? href(`${BASE}/runs`, { day: open.day, run: open.runId, stores: 'failed' }) : null
    case 'OpenOrders':
      return open.runId ? href(runPath(open.runId, 'order'), { old: param(q, 'reason', 'TooOld') }) : null
    case 'Unmet':
      return href(`${BASE}/unmet`, {
        from: param(q, 'from', open.day),
        to: param(q, 'to', open.day),
        warehouse: param(q, 'warehouse', open.warehouse),
      })
    case 'OutcomeLines': {
      const day = param(q, 'day', open.day)
      return href(`${BASE}/unmet`, {
        from: day,
        to: day,
        warehouse: param(q, 'warehouse', open.warehouse),
        day,
        state: param(q, 'state', 'Unmet'),
      })
    }
    case 'Shortages':
      return href(`${BASE}/shortages`, { warehouse: param(q, 'warehouse', open.warehouse) })
    // oms 1033: `Masters/Changes?state=waiting` -> the change-request list, whose first tab is the waiting requests.
    case 'ChangeRequests':
      return href(`${BASE}/changes`, { tab: param(q, 'state', 'waiting') === 'waiting' ? '' : param(q, 'state') })
    default:
      return null
  }
}

/** The Runs page's address: the day and run it opens on, and whether it lists the run's failed stores only. */
export function runsQuery(search: string): { day: string | null; run: string | null; failedOnly: boolean } {
  const q = new URLSearchParams(search)
  return { day: q.get('day') || null, run: q.get('run') || null, failedOnly: q.get('stores') === 'failed' }
}

/** A run's stores as the Runs page lists them: the failed ones only, or every store with the failed ones first. */
export function storesShown<T extends { status: string }>(stores: readonly T[], failedOnly: boolean): T[] {
  const failed = stores.filter((s) => s.status === 'failed')
  return failedOnly ? failed : [...failed, ...stores.filter((s) => s.status !== 'failed')]
}

/** The Order page's address: the reason of the whole run's not-counted open orders it lists (`?old=TooOld`), or null. */
export function oldOpenOrderReason(search: string): string | null {
  return new URLSearchParams(search).get('old') || null
}

/** The Unmet demand page's address: the summary's filters it opens on; a filter absent keeps the page's default. */
export function unmetQuery(search: string): { from?: string; to?: string; warehouse?: string } {
  const q = new URLSearchParams(search)
  const out: { from?: string; to?: string; warehouse?: string } = {}
  for (const key of ['from', 'to', 'warehouse'] as const) {
    const v = q.get(key)
    if (v) out[key] = v
  }
  return out
}

/** The Unmet demand page's delivery lines: the day and state they open on, or null for the section's defaults. */
export function deliveryQuery(search: string): { day: string; state: string } | null {
  const q = new URLSearchParams(search)
  const day = q.get('day')
  return day ? { day, state: q.get('state') || 'Unmet' } : null
}

export interface CountLink {
  key: string
  warehouse: string
  runId: string
  /** The rows of the list this link opens. */
  count: number
  /** Null: the list's page is not built; the count is drawn without a link. */
  href: string | null
}

/** One link per list a count opens, each with its own rows, in the server's order. */
export function countLinks(count: TodayCount): CountLink[] {
  return count.opens.map((o, i) => ({
    key: o.runId || o.warehouse || String(i),
    warehouse: o.warehouse,
    runId: o.runId,
    count: o.count,
    href: openHref(o),
  }))
}

/**
 * The number a count draws. With one link the number IS the link, so it is that list's own rows (`opens[0].count`): the
 * number equals what the click opens. With several (each drawn with its own count beside it) or none, the server's count.
 */
export function countShown(count: TodayCount): number {
  return count.opens.length === 1 ? count.opens[0].count : count.count
}

export const WAITING_KEYS = ['changeRequests', 'oldOpenOrders', 'failedStores'] as const
export type WaitingKey = (typeof WAITING_KEYS)[number]

/** What waits for the reader, in the page's order: only the parts the server returned (a present zero is drawn). */
export function waitingRows(waiting: TodayWaiting): { key: WaitingKey; count: TodayCount }[] {
  return WAITING_KEYS.flatMap((key) => {
    const count = waiting[key]
    return count ? [{ key, count }] : []
  })
}

export const TOTAL_KEYS = ['warehouses', 'runs', 'failedStores', 'linesSent', 'unmetLines', 'shortages'] as const
export type TotalKey = (typeof TOTAL_KEYS)[number]

/** The row of totals: only the ones the server returned, zeros kept. */
export function totalTiles(totals: TodayTotals): { key: TotalKey; value: number }[] {
  return TOTAL_KEYS.flatMap((key) => {
    const value = totals[key]
    return value === null || value === undefined ? [] : [{ key, value }]
  })
}

/** Which of the warehouse table's switchable columns to draw: a column shows when some warehouse carries its part. */
export function todayColumns(view: Pick<TodayView, 'warehouses'>): { runs: boolean; release: boolean; sent: boolean } {
  const ws = view.warehouses
  return {
    runs: ws.some((w) => w.runs != null),
    release: ws.some((w) => w.release != null),
    sent: ws.some((w) => w.release?.linesSent != null),
  }
}

export type NextStepKey = 'watch' | 'failed' | 'release' | 'released' | 'order'

/** A warehouse's next step and where it is taken; null when nothing is known to do (no run and no wave). */
export function nextStep(w: TodayWarehouse, day: string): { key: NextStepKey; href: string } | null {
  const runs = w.runs ?? []
  const running = runs.find((r) => r.status !== 'done')
  if (running) return { key: 'watch', href: href(`${BASE}/runs`, { day, run: running.runId }) }
  const failed = runs.find((r) => r.failed > 0)
  if (failed) return { key: 'failed', href: href(`${BASE}/runs`, { day, run: failed.runId, stores: 'failed' }) }
  const regular = runs.filter((r) => r.orderKind === 'regular')
  const toRelease = regular.find((r) => !r.released)
  if (toRelease && w.release && w.release.mode !== 'Off') return { key: 'release', href: runPath(toRelease.runId, 'release') }
  const released = regular.find((r) => r.released)?.runId ?? w.release?.waves.at(-1)?.runId
  if (released) return { key: 'released', href: runPath(released, 'release') }
  if (runs.length > 0) return { key: 'order', href: runPath(runs[0].runId, 'order') }
  return null
}
