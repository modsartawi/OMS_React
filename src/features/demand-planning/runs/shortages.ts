// The Shortages and Projection pages' rules (oms 1023, BackOffice 4722 / 4724). Pure: no React, no `t`.

import type { ProjectionDay, ProjectionLocation, ProjectionReturn, ShortageList, ShortageRow, ShortageStore } from '@/core/models/demand-planning-projection'
import { num } from './DpGrid'
import { dayOf } from './supply'

/** One day as the chart and the table under it both read it: the one source of their figures. */
export interface ProjectionRow {
  /** `yyyy-MM-dd`. */
  day: string
  /** `MM-dd`, the chart's tick. */
  label: string
  inboundQty: number
  drawQty: number
  stockQty: number
  shortQty: number
  /** What the stores' issued returns bring that day (oms 1052); 0 where the server sends none. */
  returnQty: number
}

/** The server's days, in its order, as rows. */
export function projectionRows(days: readonly ProjectionDay[]): ProjectionRow[] {
  return days.map((d) => {
    const day = dayOf(d.day)
    return { day, label: day.slice(5), inboundQty: d.inboundQty, drawQty: d.drawQty, stockQty: d.stockQty, shortQty: d.shortQty, returnQty: d.returnQty ?? 0 }
  })
}

/** The stores affected, as the export spells them: `T47A 24, T47B 7`. */
export function storesText(stores: readonly ShortageStore[]): string {
  return stores.map((s) => `${s.store} ${num(s.qty, 3)}`).join(', ')
}

/** The file's name: the server's `Content-Disposition`, else the same name built from the list. */
export function shortagesFileName(serverName: string | null, list: Pick<ShortageList, 'warehouse' | 'day'>): string {
  return serverName || `Shortages ${list.warehouse} ${dayOf(list.day)}.xlsx`
}

/** The projection page of a shortage row's item, at its warehouse and storage location. */
export function projectionHref(row: Pick<ShortageRow, 'warehouse' | 'item' | 'storageLocation'>): string {
  const q = new URLSearchParams({ warehouse: row.warehouse, item: row.item, location: row.storageLocation })
  return `/demand-planning/projection?${q.toString()}`
}

/**
 * The projection page's address after a change: a new item (typed and shown) drops the old item's storage location; a
 * location picked is written beside the item. The warehouse and anything else are kept; the address given is not changed.
 * The page reads its item and location back from the address, so Back and Forward show what the address says.
 */
export function projectionAddress(params: URLSearchParams, change: { item: string } | { location: string }): URLSearchParams {
  const next = new URLSearchParams(params)
  if ('item' in change) {
    const item = change.item.trim()
    if (item) next.set('item', item)
    else next.delete('item')
    next.delete('location')
  } else if (change.location) next.set('location', change.location)
  else next.delete('location')
  return next
}

/** The storage location shown: the one asked for when the item is projected there, else the first. */
export function pickLocation(locations: readonly ProjectionLocation[], wanted: string): ProjectionLocation | undefined {
  return locations.find((l) => l.storageLocation === wanted) ?? locations[0]
}

// ── The returns coming back from stores (oms 1052, BackOffice spec 4802 ticket 4807) ───────────────────────────────

/** A return's kind in the page's words: on its way (counted), late (not counted any more), proposed (never counted). */
export const RETURN_KINDS = ['issued', 'overdue', 'proposed', 'unknown'] as const
export type ReturnKind = (typeof RETURN_KINDS)[number]

export function returnKind(ret: Pick<ProjectionReturn, 'kind' | 'isOverdue'>): ReturnKind {
  if (ret.kind === 'proposed') return 'proposed'
  if (ret.kind !== 'issued') return 'unknown'
  return ret.isOverdue ? 'overdue' : 'issued'
}

/**
 * What the projection page shows of the returns at a storage location: nothing unless the server says returns are on.
 * The proposed quantity is the server's figure, never summed here (the list is read live, the days are the night's).
 */
export function returnsOf(
  view: { returnsOn?: boolean } | undefined,
  location: Pick<ProjectionLocation, 'returns' | 'returnsProposedQty'> | undefined,
): { on: boolean; proposedQty: number; returns: ProjectionReturn[] } {
  if (view?.returnsOn !== true) return { on: false, proposedQty: 0, returns: [] }
  return { on: true, proposedQty: location?.returnsProposedQty ?? 0, returns: location?.returns ?? [] }
}

/** The shortage list's return columns, only while returns are on: what is counted, then what is only proposed. */
export function shortageReturnColumns(list: { returnsOn?: boolean } | undefined): ('returnQty' | 'proposedReturnQty')[] {
  return list?.returnsOn === true ? ['returnQty', 'proposedReturnQty'] : []
}
