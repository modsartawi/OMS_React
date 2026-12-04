// The order type on the Order, Release and Unmet demand pages (oms 1035, BackOffice 4716 / 4738). Pure: no React, no `t`.
//
// A line holds the regular order (what the run asked), one or more extra types (manual, push, opening, urgent), or both
// merged. A page shows the type column and the filter only while a line of an extra order is in view: with none, it is
// exactly as before. The filter is one value kept for the session, so it follows the planner from page to page.

import { ORDER_TYPES, type TypedLine } from '@/core/models/demand-planning-other-orders'

/** Where the filter is kept (`sessionStorage`): one value for the three pages. */
export const TYPE_FILTER_KEY = 'demand-planning.order-type'

/** The order types a line holds, regular first, then its extra types by priority. A line with no type is regular. */
export function typeParts(line: TypedLine): string[] {
  const extras = (line.extraType ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s !== '' && s !== 'Regular')
  const type = line.orderType || 'Regular'
  if (extras.length === 0 && type !== 'Regular') extras.push(type)
  // Regular when the run asked for a part: the regular quantity says so; without one (before 4738), the type does.
  const regular = line.regularQty !== undefined ? line.regularQty > 0 || (type === 'Regular' && extras.length === 0) : type === 'Regular'
  return regular ? ['Regular', ...extras] : extras
}

/** A line kept by the filter: '' keeps every line. */
export const matchesType = (line: TypedLine, type: string): boolean => type === '' || typeParts(line).includes(type)

/** An extra order is in view: a line holds an extra type or an extra quantity. */
export const hasExtra = (lines: readonly TypedLine[]): boolean =>
  lines.some((l) => (l.extraQty ?? 0) > 0 || (!!l.orderType && l.orderType !== 'Regular') || !!l.extraType)

/** A store a value can be kept in (`sessionStorage`); null when there is none (tests, a locked-down browser). */
export interface TypeFilterStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

/** The kept filter: an order type, or '' (every type) when none is kept or the value is not a type. */
export function readTypeFilter(storage: TypeFilterStore | null): string {
  const value = storage?.getItem(TYPE_FILTER_KEY) ?? ''
  return (ORDER_TYPES as readonly string[]).includes(value) ? value : ''
}

export function writeTypeFilter(storage: TypeFilterStore | null, type: string): void {
  if (!storage) return
  if (type === '') storage.removeItem(TYPE_FILTER_KEY)
  else storage.setItem(TYPE_FILTER_KEY, type)
}

/**
 * What a page shows of its lines: with no extra order in view, no column, no filter and the lines as given (the same array,
 * so nothing re-renders); else the kept filter applied.
 */
export function typeView<T extends TypedLine>(lines: T[], kept: string): { show: boolean; filter: string; rows: T[] } {
  if (!hasExtra(lines)) return { show: false, filter: '', rows: lines }
  return { show: true, filter: kept, rows: kept === '' ? lines : lines.filter((l) => matchesType(l, kept)) }
}

const itemKey = (item: string): string => item.replace(/^0+(?=.)/, '')

/**
 * The Order page (oms 1035): a store's run lines, each with the type of its line in the run's release (extra orders join at
 * the release, never the run), and the release lines of items the run did not order, listed apart. Before a release (no
 * release lines) every run line is as it was. Items are matched with their leading zeros ignored.
 */
export function orderTypeRows<R extends { item: string }, L extends TypedLine & { item: string }>(
  runLines: readonly R[],
  releaseLines: readonly L[],
): { rows: (R & { typed?: L })[]; extraOnly: L[] } {
  const byItem = new Map(releaseLines.map((l) => [itemKey(l.item), l]))
  const ordered = new Set<string>()
  const rows = runLines.map((r) => {
    const key = itemKey(r.item)
    ordered.add(key)
    const typed = byItem.get(key)
    return typed ? { ...r, typed } : { ...r }
  })
  const extraOnly = releaseLines.filter((l) => !ordered.has(itemKey(l.item)))
  return { rows, extraOnly }
}
