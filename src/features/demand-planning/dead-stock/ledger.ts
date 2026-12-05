// oms 1052 (BackOffice spec 4802, ticket 4810): the dead-stock figures page's rules: the ledger's weeks as rows, what
// the top says, and the address. Pure: no React, no `t`. The figures are the server's (the ledger's equation is kept by
// the night, `dbo.DpDeadLedger`, to three decimals). The one thing worked out here is how a week is PRINTED to the
// riyal so that the printed row still adds up (`printedFigures`); nothing is saved from it.

import type { DeadLedger, DeadLedgerWeek, LedgerBy } from '@/core/models/demand-planning-dead-stock'
import { dayOf } from './dead-stock'

/** The weeks a page asks for (the server's default; its most is 52). */
export const LEDGER_WEEKS = 13

// ── The weeks ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** A week's figures in the order of the equation: opening, what entered, the five exits, closing. */
export const LEDGER_COLUMNS = ['opening', 'entered', 'sold', 'transferred', 'returned', 'writtenDown', 'other', 'closing'] as const
export type LedgerColumn = (typeof LEDGER_COLUMNS)[number]

/** One week as the table prints it. */
export interface LedgerRow {
  /** `yyyy-MM-dd`. */
  weekEnding: string
  /** Each column with the server's figure, in `LEDGER_COLUMNS`' order. */
  figures: [LedgerColumn, number][]
  /** The nights the ledger ran when it did not run all seven; null for a whole week. */
  partialNights: number | null
  /** The ledger started (again) in this week: its opening is that night's value. */
  baseline: boolean
}

const rowOf = (week: DeadLedgerWeek): LedgerRow => ({
  weekEnding: dayOf(week.weekEnding),
  figures: LEDGER_COLUMNS.map((column) => [column, week[column]]),
  partialNights: week.nights < 7 ? week.nights : null,
  baseline: week.hasBaseline === true,
})

/** The server's weeks, in its order (the oldest first), each as sent. */
export function ledgerRows(ledger: Pick<DeadLedger, 'weeks'>): LedgerRow[] {
  return (ledger.weeks ?? []).map(rowOf)
}

/** Whole riyals, half away from zero; a figure that rounds to nothing is 0, never -0. */
const whole = (value: number): number => Math.sign(value) * Math.round(Math.abs(value)) || 0

/** The six figures between the opening and the closing: what entered adds, the five exits take away. */
const FLOWS: readonly LedgerColumn[] = ['entered', 'sold', 'transferred', 'returned', 'writtenDown', 'other']

/**
 * A week as it is printed, to the riyal, so that the printed row adds up. The server keeps
 * `opening + entered − the five exits = closing` to three decimals; eight cells each rounded on their own can miss
 * their own sum by up to four riyals (100.4 + 0.4 = 100.8 would print 100 + 0 = 101).
 *
 * The opening and the closing are plainly rounded (a week's closing is the next week's opening, and the newest one the
 * value at the top). The six figures between them share the difference of the two by largest remainder: each is
 * rounded down or up, the ones nearest their upper riyal first, so each printed figure stays within a riyal of the
 * server's. A row that does NOT add up as sent is not made to: every cell is then its own figure, plainly rounded.
 */
export function printedFigures(row: Pick<LedgerRow, 'figures'>): [LedgerColumn, number][] {
  const sent = new Map(row.figures)
  const of = (column: LedgerColumn) => sent.get(column) ?? 0
  const plain = (): [LedgerColumn, number][] => row.figures.map(([column, value]) => [column, whole(value ?? 0)])
  // Each flow with its sign in the equation.
  const signedFlows = FLOWS.map((column) => (column === 'entered' ? of(column) : -of(column)))
  const sum = signedFlows.reduce((n, v) => n + v, 0)
  if (Math.abs(of('opening') + sum - of('closing')) > 0.01) return plain()

  const opening = whole(of('opening'))
  const closing = whole(of('closing'))
  const down = signedFlows.map(Math.floor)
  // How many of the six go up a riyal for the row to close: a whole number by construction.
  let up = Math.round(closing - opening - down.reduce((n, v) => n + v, 0))
  if (up < 0 || up > FLOWS.length) return plain()
  const nearest = signedFlows.map((v, i) => ({ i, rest: v - down[i] })).sort((a, b) => b.rest - a.rest || a.i - b.i)
  for (const { i } of nearest) {
    if (up === 0) break
    down[i] += 1
    up -= 1
  }
  const printed = new Map<LedgerColumn, number>([
    ['opening', opening],
    ['closing', closing],
    ...FLOWS.map((column, i): [LedgerColumn, number] => [column, (column === 'entered' ? down[i] : -down[i]) || 0]),
  ])
  return row.figures.map(([column]) => [column, printed.get(column) ?? 0])
}

// ── What the top says ──────────────────────────────────────────────────────────────────────────────────────────────

export type LedgerNote = 'listAhead' | 'writeDownsOff' | 'salesNotRead'

/**
 * What qualifies the figures, each said once: the list is newer than the ledger (the ledger did not run for it), the
 * write-down split is not set up (such exits are under Other), the newest night could not read sales (they are under
 * Other that night). Nothing before the ledger's first night.
 */
export function ledgerNotes(ledger: Pick<DeadLedger, 'day' | 'listDay' | 'writeDownsConfigured' | 'salesRead'>): LedgerNote[] {
  if (!ledger.day) return []
  return [
    ...(dayOf(ledger.listDay) > dayOf(ledger.day) ? (['listAhead'] as const) : []),
    ...(ledger.writeDownsConfigured === false ? (['writeDownsOff'] as const) : []),
    ...(ledger.salesRead === false ? (['salesNotRead'] as const) : []),
  ]
}

// ── Figures ────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Money at cost to the riyal, grouped: nine figures fit a row at a store's screen width. A machine value (`Ltr`).
 * A figure under half a riyal is `0`, never `-0`.
 */
export function riyals(value: number | null | undefined): string {
  return whole(value ?? 0).toLocaleString('en-US')
}

/** A change, signed (`+750`, `-250`, `0`); null while it is not known: unknown is never written as 0. */
export function signed(value: number | null | undefined): string | null {
  if (value === null || value === undefined) return null
  return whole(value) > 0 ? `+${riyals(value)}` : riyals(value)
}

/** A share as a percent with one decimal (`0.4375` → `43.8`); null until something was measured. */
export function shareText(share: number | null | undefined): string | null {
  return share === null || share === undefined ? null : (share * 100).toFixed(1)
}

// ── The address ────────────────────────────────────────────────────────────────────────────────────────────────────

/** What the page opens on (`/demand-planning/dead-stock/figures?by=&key=&region=`). */
export interface FiguresTarget {
  by: LedgerBy
  /** A region's name or a store's code; '' for the chain. */
  key: string
  /** The region a store was opened from: the way back, nothing else. */
  region: string
}

const CHAIN: FiguresTarget = { by: 'chain', key: '', region: '' }

/**
 * The address's target; anything unknown, or a store without its code, is the chain. A region with an empty key is a
 * target of its own: the stores with no region (the route answers them as `by=region&key=`).
 */
export function figuresTarget(params: URLSearchParams): FiguresTarget {
  const get = (k: string) => (params.get(k) ?? '').trim()
  const by = get('by')
  const key = get('key')
  if (by === 'region') return { by, key, region: '' }
  if (by !== 'store' || !key) return CHAIN
  return { by, key, region: get('region') }
}

/**
 * Where a child opens: a region of the chain (the stores with no region too: an empty key), a store of a region
 * (remembering the region). Null when it cannot be asked for: a store with no code, and a store has no children.
 */
export function childTarget(
  parent: { by: string; key: string },
  child: { key: string },
): { by: LedgerBy; key: string; region?: string } | null {
  if (parent.by === 'chain') return { by: 'region', key: child.key }
  if (parent.by === 'region' && child.key) return { by: 'store', key: child.key, region: parent.key }
  return null
}
