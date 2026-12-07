/**
 * **The drill-down** (BackOffice 4919, spec 4915): a result row's link to a narrower report's run form, filled from that
 * row's keys — the user still presses Run. This turns a table's declaration and one row into the target's console address
 * (4918's {@link reportAddress}), which opens the form filled in and never runs it.
 */
import type { ReportDrillDown } from './api'
import { reportAddress, type AddressValue } from './report-address'

/** A Date cell (`2026-11-03T00:00:00` or `2026-11-03`) as the day it names; anything else reads as no day. */
export function dayOf(cell: unknown): string | null {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(typeof cell === 'string' ? cell : '')
  return match ? match[1] : null
}

/** A cell as text; empty for nothing. */
const textOf = (cell: unknown): string => (cell == null ? '' : String(cell).trim())

/**
 * The target's console address for `row`, or null when the row lacks a value the declaration reads (a blank key, the
 * pinned total row) — no action then, never a half-filled form. A Date column mapped to a date range fills both ends with
 * that day.
 */
export function drillDownAddress(drill: ReportDrillDown, row: Record<string, unknown>): string | null {
  const values: Record<string, AddressValue> = {}
  for (const v of drill.values) {
    const fromRow = v.column != null
    const cell = fromRow ? row[v.column as string] : v.value
    switch (v.kind) {
      case 'dateRange': {
        const day = dayOf(cell)
        if (!day) return null
        values[v.parameter] = { kind: 'dateRange', from: day, to: day }
        break
      }
      case 'codeList': {
        const codes = textOf(cell).split(',').map((c) => c.trim()).filter((c) => c.length > 0)
        if (fromRow && codes.length === 0) return null
        values[v.parameter] = { kind: 'codeList', codes }
        break
      }
      case 'flag':
        values[v.parameter] = { kind: 'flag', on: textOf(cell) === '1' }
        break
      case 'choice': {
        const value = textOf(cell)
        if (!value) return null
        values[v.parameter] = { kind: 'choice', value }
        break
      }
    }
  }
  return reportAddress(drill.targetReport, values)
}
