// The priority between order types when a warehouse is short (oms 1036, BackOffice spec 4716 / 4739). Pure: no React, no `t`.

import { ORDER_TYPES } from '@/core/models/demand-planning-other-orders'

/** The server's default (`DpTypePriority.Default`): urgent requests, opening orders, the regular order, then pushes. */
export const DEFAULT_PRIORITY: readonly string[] = ['Urgent', 'Opening', 'Regular', 'Push']

/**
 * The tiers of a release's `priority` (the normalized comma list it used; '' at parity, absent before 4739), in order. A word
 * that is not an order type is dropped, so the line never shows a raw code.
 */
export function priorityTiers(priority: string | undefined | null): string[] {
  return (priority ?? '')
    .split(',')
    .map((p) => p.trim())
    .filter((p) => (ORDER_TYPES as readonly string[]).includes(p))
}
