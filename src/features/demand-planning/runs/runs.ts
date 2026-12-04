// The Runs page's rules (oms 1018, BackOffice 4703). Pure: no React, no `t`.

import { REASONS, type Release, type Run, type RunStatus, type RunWarehouse } from '@/core/models/demand-planning'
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

/** The longest list name the server keeps (`DemandPlanningStoreLists.NameWidth`). */
export const LIST_NAME_MAX = 100

/** Why a list cannot be saved under `name` yet, or null when it can. A name is the owner's once (case ignored). */
export function listNameBlock(
  name: string,
  lists: readonly { listId: string; name: string }[],
  editing: string | null = null,
): 'empty' | 'tooLong' | 'taken' | null {
  const n = name.trim()
  if (n === '') return 'empty'
  if (n.length > LIST_NAME_MAX) return 'tooLong'
  const lower = n.toLocaleLowerCase()
  return lists.some((l) => l.listId !== editing && l.name.trim().toLocaleLowerCase() === lower) ? 'taken' : null
}

/** A saved list as the paste box shows it: one store per line. */
export const listText = (stores: readonly string[]): string => stores.join('\n')

/** The name the export is saved under: the server's, else the desktop's pattern for the run. */
export function exportName(
  serverName: string | null,
  run: Pick<Run, 'orderKind' | 'warehouse' | 'storageLocation'>,
  now: Date = new Date(),
): string {
  if (serverName) return serverName
  const day = today(now).replaceAll('-', '')
  return run.orderKind === 'direct' ? `${day}.txt` : `${run.warehouse}_${run.storageLocation}_${day}.txt`
}

/** Units of a store, as the list shows them (whole when whole). */
export const units = (n: number): string => (Number.isInteger(n) ? String(n) : n.toFixed(2))

// ---- the release (oms 1020, BackOffice 4706) ----------------------------------------------------------------------------

/** The server's wave-code rule (`DemandPlanningReleases.Wave`): 1 to 20 letters, digits, `-` or `_`. */
export const WAVE_CODE = /^[A-Za-z0-9_-]{1,20}$/

/** Why the release cannot be previewed or confirmed yet, or null when it can. */
export function releaseBlock(input: {
  run: Pick<Run, 'orderKind' | 'status'>
  release: Pick<Release, 'mode' | 'released'> | undefined
  waveCode: string
}): 'off' | 'direct' | 'running' | 'released' | 'wave' | null {
  if (input.run.orderKind !== 'regular') return 'direct'
  if (!input.release || input.release.mode === 'Off') return 'off'
  if (input.release.released) return 'released'
  if (isOpen(input.run)) return 'running'
  if (!WAVE_CODE.test(input.waveCode.trim())) return 'wave'
  return null
}

/** A run offers its Release page: a regular run of a warehouse whose switch is not Off (a released run keeps it). */
export const showsRelease = (run: Pick<Run, 'orderKind'>, release: Pick<Release, 'mode' | 'released'> | undefined): boolean =>
  run.orderKind === 'regular' && !!release && (release.released === true || release.mode === 'Shadow' || release.mode === 'On')

/** The reasons of a release, most lines first, then in the server's order. */
export function reasonCounts(reasons: Record<string, number>): { reason: string; lines: number }[] {
  const order = (r: string) => {
    const i = (REASONS as readonly string[]).indexOf(r)
    return i < 0 ? REASONS.length : i
  }
  return Object.entries(reasons ?? {})
    .filter(([, n]) => n > 0)
    .map(([reason, lines]) => ({ reason, lines }))
    .sort((a, b) => b.lines - a.lines || order(a.reason) - order(b.reason))
}

/** The locale key of a reason; an unknown one falls back to `reason.other`. */
export const reasonKey = (reason: string): string =>
  (REASONS as readonly string[]).includes(reason) ? `reason.${reason}` : reason === '' ? 'reason.none' : 'reason.other'

/** A share as a percent (`0.875` → `87.5`). */
export const percent = (share: number): string => String(Math.round(share * 1000) / 10)

/** The local day `days` before today (`yyyy-MM-dd`); 2 is the day the unmet-demand night judges. */
export function daysBefore(days: number, now: Date = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days)
  return today(d)
}
