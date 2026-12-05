// The Opening orders page's rules (oms 1037, BackOffice 4716 / 4742). Pure: no React, no `t`.

import { apiErrorCode } from '@/core/api'
import { REASONS } from '@/core/models/demand-planning'
import { OPENING_REFUSALS, type OpeningLine, type OpeningOrder } from '@/core/models/demand-planning-opening'
import { EXTRA_ORDER_REFUSALS, type ExtraOrder } from '@/core/models/demand-planning-other-orders'

/** The largest quantity a line takes (the server's own bound). */
export const MAX_QTY = 1_000_000

/** The most cover days an order is built for (`DemandPlanningOpeningOrders.MaxCoverDays`). */
export const MAX_COVER_DAYS = 365

export interface CategoryGroup {
  category: string
  lines: OpeningLine[]
  /** Units of the kept lines. */
  units: number
  released: number
}

/** The lines by category, the categories in the order their first line comes (the server sorts them). */
export function byCategory(lines: readonly OpeningLine[]): CategoryGroup[] {
  const groups = new Map<string, CategoryGroup>()
  for (const l of lines) {
    const key = l.category ?? ''
    let g = groups.get(key)
    if (!g) {
      g = { category: key, lines: [], units: 0, released: 0 }
      groups.set(key, g)
    }
    g.lines.push(l)
    if (!l.removed) g.units += l.qty
    if (l.isReleased) g.released++
  }
  return [...groups.values()]
}

/** The days a line's quantity covers at the cluster's average sale, to one decimal; null without an average sale. */
export function daysCovered(line: Pick<OpeningLine, 'qty' | 'averageSale'>): number | null {
  if (!(line.averageSale > 0)) return null
  return Math.round((line.qty / line.averageSale) * 10) / 10
}

export type QtyBlock = 'empty' | 'whole' | 'negative' | 'tooBig' | 'pack'

/** Why a typed quantity cannot be saved, or null: whole packs of the line's pack size, 0 or more. */
export function qtyBlock(text: string, packSize: number): QtyBlock | null {
  const value = text.trim()
  if (value === '') return 'empty'
  if (!/^-?\d+$/.test(value)) return 'whole'
  const qty = Number(value)
  if (qty < 0) return 'negative'
  if (qty > MAX_QTY) return 'tooBig'
  const pack = packSize > 0 ? packSize : 1
  return qty % pack === 0 ? null : 'pack'
}

export type LineKind = 'free' | 'released' | 'drawn' | 'removed' | 'zero'

/**
 * Where a line is: in a part (and that part's state), drawn into a run, removed, at 0, or free to be released. A line of a
 * cancelled part that the part never drew is free again (the server says so: `isReleased` false).
 */
export function lineStatus(
  line: Pick<OpeningLine, 'isReleased' | 'partOrderId' | 'drawnRunId' | 'removed' | 'qty'>,
  parts: readonly Pick<ExtraOrder, 'extraOrderId' | 'state'>[],
): { kind: LineKind; partId: string; partState: string } {
  if (line.isReleased) {
    const partState = parts.find((p) => p.extraOrderId === line.partOrderId)?.state ?? ''
    return { kind: line.drawnRunId ? 'drawn' : 'released', partId: line.partOrderId, partState }
  }
  if (line.removed) return { kind: 'removed', partId: '', partState: '' }
  if (!(line.qty > 0)) return { kind: 'zero', partId: '', partState: '' }
  return { kind: 'free', partId: '', partState: '' }
}

/**
 * Why the release skipped or reduced a line it drew, as a key of the release's own words (`demand-planning-runs`,
 * `reason.<code>`): `PushDeadStock` = the item is on the store's dead-stock list (BackOffice spec 4802). '' when the
 * line went whole or is not drawn yet; a reason this build does not know reads `reason.other`, never the raw code.
 */
export function skipReasonKey(line: Pick<OpeningLine, 'drawnRunId' | 'reason'>): string {
  const reason = (line.reason ?? '').trim()
  if (!line.drawnRunId || !reason) return ''
  return (REASONS as readonly string[]).includes(reason) ? `reason.${reason}` : 'reason.other'
}

/** Whether a line can go into a new part: an open order, the line kept, with a quantity, and in no part already. */
export function releasable(order: Pick<OpeningOrder, 'state'>, line: OpeningLine): boolean {
  return order.state === 'Open' && lineStatus(line, []).kind === 'free'
}

/** The chosen ids that can still be released, in the order's line order (a line released meanwhile drops out). */
export function chosenReleasable(order: Pick<OpeningOrder, 'state' | 'lines'>, chosen: ReadonlySet<string>): string[] {
  return order.lines.filter((l) => chosen.has(l.openingLineId) && releasable(order, l)).map((l) => l.openingLineId)
}

/** Approve: the grant, a draft part, and never its author (the server refuses `DP-XO-OWN-APPROVAL`). Cancel: draft or approved. */
export function partActions(
  part: Pick<ExtraOrder, 'state' | 'author'>,
  user: string,
  grants: { canEnter: boolean; canApprove: boolean },
): { approve: boolean; cancel: boolean } {
  const own = part.author.trim().toLowerCase() === user.trim().toLowerCase()
  return {
    approve: grants.canApprove && part.state === 'Draft' && !own,
    cancel: grants.canEnter && (part.state === 'Draft' || part.state === 'Approved'),
  }
}

/** An open order is changed, released in parts and finished with the enter grant; a finished one is read only. */
export function orderActions(order: Pick<OpeningOrder, 'state'>, grants: { canEnter: boolean }): { edit: boolean; release: boolean; finish: boolean } {
  const can = grants.canEnter && order.state === 'Open'
  return { edit: can, release: can, finish: can }
}

const KNOWN = new Set<string>([...OPENING_REFUSALS, ...EXTRA_ORDER_REFUSALS])

/** The locale key of a refusal the page words itself (`opening.refusal.<code>`), or null to show the server's sentence. */
export function refusalKey(err: unknown): string | null {
  const code = apiErrorCode(err)
  return code && KNOWN.has(code) ? `opening.refusal.${code}` : null
}

/** A part's number on its order: 1, 2, … in the order they were released (the server lists them oldest first); null if unknown. */
export function partNumber(parts: readonly Pick<ExtraOrder, 'extraOrderId'>[], partId: string): number | null {
  const i = parts.findIndex((p) => p.extraOrderId === partId)
  return i < 0 ? null : i + 1
}
