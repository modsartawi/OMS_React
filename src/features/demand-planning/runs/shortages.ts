// The Shortages and Projection pages' rules (oms 1023, BackOffice 4722 / 4724). Pure: no React, no `t`.

import type { ProjectionDay, ProjectionLocation, ShortageList, ShortageRow, ShortageStore } from '@/core/models/demand-planning-projection'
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
}

/** The server's days, in its order, as rows. */
export function projectionRows(days: readonly ProjectionDay[]): ProjectionRow[] {
  return days.map((d) => {
    const day = dayOf(d.day)
    return { day, label: day.slice(5), inboundQty: d.inboundQty, drawQty: d.drawQty, stockQty: d.stockQty, shortQty: d.shortQty }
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

/** The storage location shown: the one asked for when the item is projected there, else the first. */
export function pickLocation(locations: readonly ProjectionLocation[], wanted: string): ProjectionLocation | undefined {
  return locations.find((l) => l.storageLocation === wanted) ?? locations[0]
}
