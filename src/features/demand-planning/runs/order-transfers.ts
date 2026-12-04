// oms 1040 (BackOffice 4751): an order line reduced by an approved store transfer says it comes from a store, and which.
// The run counts what approved trips have on their way beside SAP's open orders, under the same per-warehouse switch
// (Shadow / On); the line carries the quantity, the giving store(s) and the trip(s). Pure: no React, no `t`.

import { transferProposalsHref } from '@/core/demand-planning-routes'
import type { RunOrderLine } from '@/core/models/demand-planning'

/** A giving store and where it opens on the Proposals page (oms 1039). */
export interface TransferSource {
  store: string
  href: string
}

const list = (value: string | undefined): string[] =>
  (value ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s !== '')

/**
 * The stores a line's transfer comes from. The server lists the givers and the trips in the same order, one trip each:
 * then a store opens its trip. When the two lists do not pair up, a store opens its own trips of the day instead.
 */
export function transferSources(line: Pick<RunOrderLine, 'transferQty' | 'transferFrom' | 'transferTrips'>): TransferSource[] {
  if (!((line.transferQty ?? 0) > 0)) return []
  const stores = list(line.transferFrom)
  const trips = list(line.transferTrips)
  const paired = trips.length === stores.length
  return stores.map((store, i) => ({
    store,
    href: transferProposalsHref(paired ? { trip: trips[i] } : { store }),
  }))
}

/** A line of the store has a transfer on its way: the column is drawn. */
export const hasTransfers = (lines: readonly Pick<RunOrderLine, 'transferQty'>[]): boolean => lines.some((l) => (l.transferQty ?? 0) > 0)
