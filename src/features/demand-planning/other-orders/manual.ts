// The Manual orders page's rules (oms 1035, BackOffice 4716 / 4738). Pure: no React, no `t`.

import type { ExtraOrder, ExtraOrderLine } from '@/core/models/demand-planning-other-orders'

/** The most lines an order takes (the server's `DemandPlanningExtraOrders.MaxLines`). */
export const MAX_LINES = 5000

/** The longest reason the server keeps (`DpExtraOrder.Reason`, NVARCHAR(400)). */
export const REASON_MAX = 400

export interface DraftLine {
  store: string
  item: string
  qty: number
}

/** The MRP item as the server keeps it: no leading zeros. */
const itemKey = (item: string): string => item.replace(/^0+(?=.)/, '')

/**
 * The paste box: one line per row, store, item and quantity split on tabs, commas, semicolons or spaces (a sheet's rows
 * paste as they are). The store is upper-cased (the server compares it so); the item is sent as typed (the server drops
 * its leading zeros). `bad` and `duplicates` are 1-based row numbers of the non-empty rows.
 */
export function parseLines(text: string): { lines: DraftLine[]; bad: number[]; duplicates: number[] } {
  const lines: DraftLine[] = []
  const bad: number[] = []
  const duplicates: number[] = []
  const seen = new Set<string>()
  let row = 0
  for (const raw of text.split(/\r?\n/)) {
    if (raw.trim() === '') continue
    row++
    const parts = raw.split(/[\t,;\s]+/).filter((p) => p !== '')
    const qty = Number(parts[2])
    if (parts.length !== 3 || !/^\d+$/.test(parts[2]) || !Number.isInteger(qty) || qty <= 0) {
      bad.push(row)
      continue
    }
    const store = parts[0].toUpperCase()
    const key = `${store}|${itemKey(parts[1])}`
    if (seen.has(key)) {
      duplicates.push(row)
      continue
    }
    seen.add(key)
    lines.push({ store, item: parts[1], qty })
  }
  return { lines, bad, duplicates }
}

/** A draft's lines as the paste box shows them: one row each, tab-separated. */
export const linesText = (lines: readonly Pick<ExtraOrderLine, 'store' | 'item' | 'qty'>[]): string =>
  lines.map((l) => `${l.store}\t${l.item}\t${l.qty}`).join('\n')

export type DraftBlock = 'warehouse' | 'reason' | 'reasonTooLong' | 'lines' | 'bad' | 'duplicate' | 'tooMany'

/** Why the order cannot be sent for approval yet, or null when it can. A manual order needs a reason. */
export function draftBlock(input: { warehouse: string; reason: string; text: string }): DraftBlock | null {
  if (input.warehouse.trim() === '') return 'warehouse'
  if (input.reason.trim() === '') return 'reason'
  if (input.reason.trim().length > REASON_MAX) return 'reasonTooLong'
  const parsed = parseLines(input.text)
  if (parsed.bad.length > 0) return 'bad'
  if (parsed.duplicates.length > 0) return 'duplicate'
  if (parsed.lines.length === 0) return 'lines'
  if (parsed.lines.length > MAX_LINES) return 'tooMany'
  return null
}

/**
 * What the reader may do with an order. Approve: the approve grant, a draft, and never its author (the server refuses
 * `DP-XO-OWN-APPROVAL`; the page does not offer it). Edit: a draft. Cancel: a draft or an approved order.
 */
export function actionsOf(
  order: Pick<ExtraOrder, 'state' | 'author'>,
  user: string,
  grants: { canEnter: boolean; canApprove: boolean },
): { approve: boolean; edit: boolean; cancel: boolean } {
  const own = order.author.trim().toLowerCase() === user.trim().toLowerCase()
  return {
    approve: grants.canApprove && order.state === 'Draft' && !own,
    edit: grants.canEnter && order.state === 'Draft',
    cancel: grants.canEnter && (order.state === 'Draft' || order.state === 'Approved'),
  }
}

/** A server stamp as `yyyy-MM-dd hh:mm` (local wall clock, as stored), or '' for none. */
export function stamp(value: string): string {
  if (!value || value.startsWith('0001-')) return ''
  return value.replace('T', ' ').slice(0, 16)
}

/**
 * Where a line is: drawn into a run (and when), waiting for the store's next release (approved, not drawn), waiting for
 * approval (a draft), or not to be sent (its order cancelled before it was drawn).
 */
export function lineWhere(
  order: Pick<ExtraOrder, 'state'>,
  line: Pick<ExtraOrderLine, 'drawnRunId' | 'drawnTime'>,
): { kind: 'drawn' | 'waiting' | 'draft' | 'cancelled'; runId: string; when: string } {
  if (line.drawnRunId) return { kind: 'drawn', runId: line.drawnRunId, when: stamp(line.drawnTime) }
  if (order.state === 'Draft') return { kind: 'draft', runId: '', when: '' }
  if (order.state === 'Cancelled') return { kind: 'cancelled', runId: '', when: '' }
  return { kind: 'waiting', runId: '', when: '' }
}
