// oms 1040 (BackOffice 4751): an order line reduced by an approved store transfer says it comes from a store, and which.
// The run counts what approved trips have on their way beside SAP's open orders, under the same per-warehouse switch
// (Shadow / On); the line carries the quantity, the giving store(s) and the trip(s). Pure: no React, no `t`.

import { transferProposalsHref } from '@/core/demand-planning-routes'
import type { RunOrderLine } from '@/core/models/demand-planning'

/** A giving store and where it opens on the Proposals page (oms 1039). */
export interface TransferSource {
  store: string
  /** What its trip brings; null from a server before the per-trip list. */
  qty: number | null
  href: string
}

const list = (value: string | undefined): string[] =>
  (value ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s !== '')

/**
 * The stores a line's transfer comes from. The server's `transfers` pairs each trip with its own giver (review finding 1):
 * each store then opens its trip, and the Proposals page opens on the trip's night. A server before that list sends two
 * strings each sorted on its own, which never pair: there a store opens its own trips instead.
 */
export function transferSources(
  line: Pick<RunOrderLine, 'transferQty' | 'transferFrom' | 'transferTrips' | 'transfers'>,
): TransferSource[] {
  if (!((line.transferQty ?? 0) > 0)) return []
  if (line.transfers)
    return line.transfers
      .filter((t) => (t.from ?? '').trim() !== '')
      .map((t) => ({
        store: t.from.trim(),
        qty: t.qty,
        href: transferProposalsHref((t.tripId ?? '').trim() ? { trip: t.tripId } : { store: t.from }),
      }))
  return list(line.transferFrom).map((store) => ({ store, qty: null, href: transferProposalsHref({ store }) }))
}

/** A line of the store has a transfer on its way: the column is drawn. */
export const hasTransfers = (lines: readonly Pick<RunOrderLine, 'transferQty'>[]): boolean => lines.some((l) => (l.transferQty ?? 0) > 0)
