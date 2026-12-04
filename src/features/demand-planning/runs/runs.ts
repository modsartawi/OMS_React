// The Runs page's rules (oms 1018, BackOffice 4703). Pure: no React, no `t`.

import type { Run, RunStatus, RunWarehouse } from '@/core/models/demand-planning'
import type { Severity } from '@/core/ui/severity'

/** How often an open run is re-read. */
export const POLL_MS = 5000

/** The most stores a run takes (the server's `DemandPlanningRuns.MaxStores`). */
export const MAX_STORES = 1000

/**
 * A pasted store list: codes split on any space, comma, semicolon or line break, trimmed, upper-cased (the server
 * compares them so), each once in the order first seen. Leading zeros are kept: a store code is a string.
 */
export function parseStores(text: string): string[] {
  const seen = new Set<string>()
  for (const part of text.split(/[\s,;]+/)) {
    const code = part.trim().toUpperCase()
    if (code !== '' && !seen.has(code)) seen.add(code)
  }
  return [...seen]
}

/** Stores closed out of all stores: done and failed alike are finished. */
export function progress(run: Pick<Run, 'done' | 'failed' | 'storeCount'>): { closed: number; total: number; percent: number } {
  const closed = run.done + run.failed
  const total = Math.max(run.storeCount, closed)
  return { closed, total, percent: total === 0 ? 100 : Math.floor((closed * 100) / total) }
}

/** True while a run still has a store to work: the page keeps polling. */
export const isOpen = (run: Pick<Run, 'status'>): boolean => run.status !== 'done'

/** Poll while any listed run is open; stop once all are closed. */
export const pollEvery = (runs: readonly Pick<Run, 'status'>[] | undefined): number | false =>
  runs?.some(isOpen) ? POLL_MS : false

/** The severity a status is drawn with. */
export function statusSeverity(status: RunStatus | string): Severity {
  switch (status) {
    case 'done':
      return 'ok'
    case 'failed':
      return 'bad'
    case 'running':
      return 'go'
    default:
      return 'mute'
  }
}

/** The storage locations of a chosen warehouse, or none. */
export function storageLocationsOf(warehouses: readonly RunWarehouse[], warehouse: string): string[] {
  return warehouses.find((w) => w.warehouse === warehouse)?.storageLocations.map((s) => s.storageLocation) ?? []
}

/** Today, local, as `yyyy-MM-dd` (no-utc-time). */
export function today(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`
}

/** `hh:mm` of a server stamp (local wall clock, as stored), or '' for none. */
export function timeOf(stamp: string): string {
  const m = /T(\d{2}):(\d{2})/.exec(stamp ?? '')
  return m && !stamp.startsWith('0001-') ? `${m[1]}:${m[2]}` : ''
}

/** The stores a refusal names (`data.stores`), when it named any. */
export function refusedStores(data: unknown): string[] {
  const stores = (data as { stores?: unknown } | null)?.stores
  return Array.isArray(stores) ? stores.filter((s): s is string => typeof s === 'string') : []
}

/** Why Start cannot be pressed yet, or null when it can. */
export function startBlock(input: {
  orderKind: string
  warehouse: string
  storageLocation: string
  stores: readonly string[]
}): 'warehouse' | 'storageLocation' | 'stores' | 'tooMany' | null {
  if (input.orderKind === 'regular' && input.warehouse === '') return 'warehouse'
  if (input.orderKind === 'regular' && input.storageLocation === '') return 'storageLocation'
  if (input.stores.length === 0) return 'stores'
  if (input.stores.length > MAX_STORES) return 'tooMany'
  return null
}
