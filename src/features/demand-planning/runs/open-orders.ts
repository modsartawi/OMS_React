// The Order page's open-order rules (oms 1024, BackOffice 4721). Pure: no React, no `t`.

import type { RunOrderLine, RunOrderStore } from '@/core/models/demand-planning'
import { NOT_COUNTED_REASONS, type RunOpenOrder } from '@/core/models/demand-planning-open-orders'

/** The warehouse counts what is on the way: Shadow (shown, not sent) or On (sent). Off and `''` leave the page as before. */
export const countsOpenOrders = (mode: string | undefined): boolean => mode === 'Shadow' || mode === 'On'

/** The mode saved with a store's lines, `''` when the store is not listed. */
export const openOrderModeOf = (stores: readonly Pick<RunOrderStore, 'store' | 'openOrderMode'>[] | undefined, store: string): string =>
  stores?.find((s) => s.store === store)?.openOrderMode ?? ''

/**
 * The quantities shown beside the one the file carries (`quantity`). Shadow sends today's, so the reduced one shows beside
 * it; On sends the reduced one, so today's shows beside it. Off: none.
 */
export function openOrderColumns(mode: string | undefined): ('openOrderQty' | 'reducedQuantity' | 'desktopQuantity')[] {
  if (mode === 'Shadow') return ['openOrderQty', 'reducedQuantity']
  if (mode === 'On') return ['openOrderQty', 'desktopQuantity']
  return []
}

/**
 * What is on the way changes the line: an open order or (oms 1040, BackOffice 4751) an approved store transfer counted, and
 * the reduced quantity is not today's (after the packs).
 */
export const changedByOpenOrders = (
  line: Pick<RunOrderLine, 'openOrderQty' | 'transferQty' | 'desktopQuantity' | 'reducedQuantity'>,
): boolean => ((line.openOrderQty ?? 0) > 0 || (line.transferQty ?? 0) > 0) && (line.reducedQuantity ?? 0) !== (line.desktopQuantity ?? 0)

/** The lines shown: only the changed ones when the filter is on, else the same list. */
export const linesShown = <T extends RunOrderLine>(lines: T[], changedOnly: boolean): T[] =>
  changedOnly ? lines.filter(changedByOpenOrders) : lines

/** Why an open line was not subtracted: the server's reason, `TooOld` when it gives none, `''` when it was counted. */
export function notCountedReason(view: Pick<RunOpenOrder, 'isCounted' | 'reason'>): string {
  const reason = view.reason ?? ''
  if (reason !== '') return (NOT_COUNTED_REASONS as readonly string[]).includes(reason) ? reason : 'other'
  return view.isCounted ? '' : 'TooOld'
}
