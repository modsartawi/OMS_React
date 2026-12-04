// The Suppliers and Inbound pages' rules (oms 1022, BackOffice 4718 / 4719). Pure: no React, no `t`.

import { ApiError } from '@/core/api'
import type { InboundItem, InboundLine, SupplierLeadTime } from '@/core/models/demand-planning-supply'

/** The fewest receipts a lead time is measured on; below it the server falls back to SAP's planned delivery time. */
export const MIN_RECEIPTS = 5

/**
 * Which fallback a supplier's lead time used, or null when it is measured on enough receipts. `planned` = the server
 * used SAP's planned delivery time; `few` = called measured but on fewer than five receipts (said, never hidden).
 */
export function leadTimeFallback(s: Pick<SupplierLeadTime, 'source' | 'receipts'>): 'planned' | 'few' | null {
  if (s.source === 'planned') return 'planned'
  return s.receipts < MIN_RECEIPTS ? 'few' : null
}

/** Overdue lines first, longest overdue first (`overdueFrom` asc); then the rest by expected date. A new list. */
export function linesOverdueFirst<T extends Pick<InboundLine, 'isOverdue' | 'overdueFrom' | 'expectedDate'>>(lines: readonly T[]): T[] {
  return [...lines].sort((a, b) => {
    if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1
    const by = a.isOverdue ? 'overdueFrom' : 'expectedDate'
    return a[by] < b[by] ? -1 : a[by] > b[by] ? 1 : 0
  })
}

/** Items carrying overdue quantity first, then by item number. A new list. */
export function itemsOverdueFirst<T extends Pick<InboundItem, 'item' | 'overdueQty'>>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => {
    const ao = a.overdueQty > 0
    const bo = b.overdueQty > 0
    if (ao !== bo) return ao ? -1 : 1
    return a.item < b.item ? -1 : a.item > b.item ? 1 : 0
  })
}

/** Where the warehouse picked on Suppliers or Inbound is kept, so the other page opens on it. */
export const WAREHOUSE_KEY = 'oms.dp.supplyWarehouse'

type Store = { getItem(key: string): string | null; setItem(key: string, value: string): void }

const code = (s: string | null | undefined): string => (s ?? '').trim().toUpperCase()

/** Keep the warehouse for the other page. A storage that refuses is ignored: the page still works, it only forgets. */
export function rememberWarehouse(storage: Store, warehouse: string): void {
  try {
    storage.setItem(WAREHOUSE_KEY, code(warehouse))
  } catch {
    // private mode or full: nothing to keep it in
  }
}

/** The warehouse a page opens on: the address's `?warehouse=`, else the one kept, else '' (the server's first). */
export function supplyWarehouse(storage: Store, search: string): string {
  const fromAddress = code(new URLSearchParams(search).get('warehouse'))
  if (fromAddress) return fromAddress
  try {
    return code(storage.getItem(WAREHOUSE_KEY))
  } catch {
    return ''
  }
}

/**
 * The page's address with the warehouse picked: `?warehouse=` as the code, or dropped for '' (the server's first). The
 * other parameters are kept; the address given is not changed. A reload or a shared link then opens on the same pick.
 */
export function withWarehouse(params: URLSearchParams, warehouse: string): URLSearchParams {
  const next = new URLSearchParams(params)
  const w = code(warehouse)
  if (w) next.set('warehouse', w)
  else next.delete('warehouse')
  return next
}

/** A supply route answers 404 while its `DemandPlanning:SupplyAhead:*` switch is off: "not switched on", not a failure. */
export function switchedOff(error: unknown): boolean {
  return error instanceof ApiError && error.statusCode === 404
}

/** `yyyy-MM-dd` of a server stamp, or '' for the server's no-date (`0001-01-01`). */
export function dayOf(stamp: string): string {
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(stamp ?? '')
  return m && !m[1].startsWith('0001-') ? m[1] : ''
}
