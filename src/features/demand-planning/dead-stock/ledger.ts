// oms 1052 (BackOffice spec 4802, ticket 4810): the dead-stock figures page's rules: the ledger's weeks as rows, what
// the top says, and the address. Pure: no React, no `t`. The figures are the server's: nothing here adds, subtracts or
// compares two of them (the ledger's equation is kept by the night, `dbo.DpDeadLedger`).

import { LEDGER_BY, type DeadLedger, type DeadLedgerWeek, type LedgerBy } from '@/core/models/demand-planning-dead-stock'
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

/** Money at cost to the riyal, grouped: nine figures fit a row at a store's screen width. A machine value (`Ltr`). */
export function riyals(value: number | null | undefined): string {
  return (value ?? 0).toLocaleString('en-US', { maximumFractionDigits: 0 })
}

/** A change, signed (`+750`, `-250`, `0`); null while it is not known: unknown is never written as 0. */
export function signed(value: number | null | undefined): string | null {
  if (value === null || value === undefined) return null
  const text = riyals(value)
  return value > 0 && text !== '0' ? `+${text}` : text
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

/** The address's target; anything unknown, or a region or store without its key, is the chain. */
export function figuresTarget(params: URLSearchParams): FiguresTarget {
  const get = (k: string) => (params.get(k) ?? '').trim()
  const by = get('by')
  const key = get('key')
  if (by === 'chain' || !(LEDGER_BY as readonly string[]).includes(by) || !key) return CHAIN
  return { by: by as LedgerBy, key, region: by === 'store' ? get('region') : '' }
}

/**
 * Where a child opens: a region of the chain, a store of a region (remembering the region). Null when it cannot be
 * asked for: the stores with no region (no key), and a store has no children.
 */
export function childTarget(parent: { by: string; key: string }, child: { key: string }): { by: LedgerBy; key: string; region?: string } | null {
  if (!child.key) return null
  if (parent.by === 'chain') return { by: 'region', key: child.key }
  if (parent.by === 'region') return { by: 'store', key: child.key, region: parent.key }
  return null
}
