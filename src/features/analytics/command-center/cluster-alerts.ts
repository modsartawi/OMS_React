/**
 * The cluster alerts list's view (oms 1042, BackOffice spec 4756): what the URL asks for, the tiles over the server's
 * lists, and the accepted and measured moves grouped by category. Pure — the page lays these out.
 *
 * 🚩 The server sends no tile figures (no summary route on spec4756 34f2fa89a). The tiles count and add up the rows the
 * server already sent, and nothing else: the stock the moves down free is on one alert's effect only (1043's route), so
 * its tile is "not known" (null) — never a 0 the server did not say.
 */
import { CLUSTER_ALERT_TABS, type ClusterAlertTab } from '@/core/command-center-routes'
import type {
  CcClusterAlertAcceptedList,
  CcClusterAlertList,
  CcClusterAlertOwnedList,
  CcClusterAlertRow,
} from '@/core/models/command-center'

/** The tab the URL names; anything else is the first (open). */
export const tabOf = (params: URLSearchParams): ClusterAlertTab =>
  CLUSTER_ALERT_TABS.find((tab) => tab === params.get('tab')) ?? 'open'

/** Every category (`all=1`), a decide-all holder's choice; the server ignores it for anyone else. */
export const allOf = (params: URLSearchParams): boolean => params.get('all') === '1'

/** The same URL on another tab / scope, everything else (the language) kept; the defaults name nothing. */
export const withTab = (params: URLSearchParams, tab: ClusterAlertTab): URLSearchParams => {
  const next = new URLSearchParams(params)
  if (tab === 'open') next.delete('tab')
  else next.set('tab', tab)
  return next
}

export const withAll = (params: URLSearchParams, all: boolean): URLSearchParams => {
  const next = new URLSearchParams(params)
  if (all) next.set('all', '1')
  else next.delete('all')
  return next
}

/**
 * A store alert, not a category's broken step: `.../Mine` and `.../Unowned` list a step alert among the rows (they do not
 * filter by kind), and a step proposes no move — its note stands above the table instead (4761).
 */
export const isStoreAlert = (row: CcClusterAlertRow): boolean => row.store !== '' && (row.direction === 'up' || row.direction === 'down')

export interface ClusterAlertTiles {
  /** Open store alerts in the categories shown (mine, or all). */
  open: number
  /** The yearly worth of those that move up. */
  upWorthSarPerYear: number
  /** The stock the moves down free: not sent by the list (null = not known). */
  downStockSar: number | null
  /** Accepted and waiting for the matrix, and how many of them are overdue. */
  accepted: number
  overdue: number
  /** Broken steps under repair. */
  brokenSteps: number
}

export function tilesOf(mine: CcClusterAlertOwnedList, accepted: CcClusterAlertAcceptedList, list: CcClusterAlertList): ClusterAlertTiles {
  const rows = mine.categories.flatMap((c) => c.alerts).filter(isStoreAlert)
  return {
    open: rows.length,
    upWorthSarPerYear: rows.filter((r) => r.direction === 'up').reduce((sum, r) => sum + r.worthSarPerYear, 0),
    downStockSar: null,
    accepted: accepted.moves.length,
    overdue: accepted.moves.filter((m) => m.overdue).length,
    brokenSteps: list.categories.reduce((n, c) => n + c.brokenSteps.length, 0),
  }
}

/** Rows that carry their own category, grouped by it in the server's order (first seen first). */
export function byCategory<T extends { category: string; categoryName: string }>(rows: readonly T[]): { category: string; categoryName: string; rows: T[] }[] {
  const groups = new Map<string, { category: string; categoryName: string; rows: T[] }>()
  for (const row of rows) {
    const group = groups.get(row.category) ?? { category: row.category, categoryName: row.categoryName, rows: [] }
    group.rows.push(row)
    groups.set(row.category, group)
  }
  return [...groups.values()]
}

/** A cluster move as ONE machine value (`2 → 3`), isolated once by the caller. */
export const clusterMove = (from: number, to: number): string => `${from} → ${to}`

/** A signed percent figure already in percent (`15` → `+15.0`); null stays null. */
export const signedPercent = (value: number | null | undefined): string | null =>
  typeof value === 'number' && Number.isFinite(value)
    ? `${value > 0 ? '+' : ''}${value.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`
    : null
