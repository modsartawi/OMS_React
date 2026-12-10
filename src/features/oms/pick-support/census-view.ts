// The Stuck now tab's URL state, its door params and its `since` ordering (ticket 498, brief 2691
// "GET PickSupport/StuckNow"). Pure: no React, no `t`.

import type { PickSupportCensusParams, PickSupportCensusRow } from '@/core/models/pick-support'
import { readStamp } from '@/core/pick-support/diagnosis'
import { caseFromParams, caseToParams, type CaseQuery } from './case-view'
import { searchFromParams, searchToParams, type SearchQuery } from './resolve-view'
import { conflictsFromParams, conflictsToParams, type ConflictsFilter } from './conflicts-view'
import { dayFromParams, dayToParams, type DayFilter } from './store-day-view'

/** The census's two filters as held in the URL: the store the delivery sits at now, and a shape. */
export interface CensusFilter {
  store: string
  shape: string
}

/** The shape filter's "All" — never written to the URL, and dropped from the call. */
const ALL = 'ALL'

const shapeOf = (shape: string) => {
  const v = shape.trim()
  return v.toUpperCase() === ALL ? '' : v
}

export function censusFromParams(params: URLSearchParams): CensusFilter {
  return { store: (params.get('store') ?? '').trim(), shape: shapeOf(params.get('shape') ?? '') }
}

/**
 * The URL state → the door's params: a blank filter is dropped and "All" drops the shape. A shape
 * the client does not know is still sent — the server refuses it `PICK-00003`, with its code.
 */
export function censusQuery(filter: CensusFilter): PickSupportCensusParams {
  const store = filter.store.trim()
  const shape = shapeOf(filter.shape)
  return { ...(store ? { store } : {}), ...(shape ? { shape } : {}) }
}

/** `day` — a store's day (spec 5019, BackOffice 5026; oms 1078); `conflicts` — the serial conflicts list (BackOffice 5027; oms 1080). */
export type PickSupportTab = 'search' | 'stuck' | 'day' | 'conflicts'

/**
 * The whole page's URL state: the tab (`?tab=stuck`; Search is the default and writes nothing),
 * the Search tab's `?key=` / `?delivery=` and its case strip (`?case=&doc=&gtin=&serial=`, oms 1077), the census's
 * `?store=` / `?shape=`, and the store day's `?dayStore=&date=&source=&state=` (oms 1078), and the serial conflicts' `?from=&to=` (oms 1080). One reading for the page,
 * so a write from one tab never drops another's state.
 */
export interface PageQuery extends SearchQuery, CensusFilter, CaseQuery, DayFilter, ConflictsFilter {
  tab: PickSupportTab
}

const TABS: readonly PickSupportTab[] = ['search', 'stuck', 'day', 'conflicts']

export function pageFromParams(params: URLSearchParams): PageQuery {
  const tab = params.get('tab') as PickSupportTab
  return {
    tab: TABS.includes(tab) ? tab : 'search',
    ...searchFromParams(params),
    ...censusFromParams(params),
    ...caseFromParams(params),
    ...dayFromParams(params),
    ...conflictsFromParams(params),
  }
}

export function pageToParams(q: PageQuery): URLSearchParams {
  const out = new URLSearchParams()
  if (q.tab !== 'search') out.set('tab', q.tab)
  for (const [k, v] of searchToParams(q)) out.set(k, v)
  for (const [k, v] of Object.entries(censusQuery(q))) out.set(k, v)
  for (const [k, v] of caseToParams(q)) out.set(k, v)
  for (const [k, v] of dayToParams(q)) out.set(k, v)
  for (const [k, v] of conflictsToParams(q)) out.set(k, v)
  return out
}

/**
 * Opening a key. Every way in lands on Diagnosis. A NEW key starts a new case: the old key's document, GTIN and serial
 * are dropped (only a tab change keeps them). The same key asked again keeps them.
 */
function withKey(q: PageQuery, key: string): PageQuery {
  return key === q.key ? { ...q, case: 'diagnosis' } : { ...q, key, delivery: '', case: 'diagnosis', doc: '', gtin: '', serial: '' }
}

/** A number typed on Search. */
export function askKey(q: PageQuery, key: string): PageQuery {
  return withKey(q, key)
}

/** A Stuck now row: its delivery, on Search. */
export function openDelivery(q: PageQuery, deliveryNo: string): PageQuery {
  return { ...withKey(q, deliveryNo), tab: 'search', delivery: '' }
}

/** A list row naming a picking document: the document is the key and the case's document, on Search. */
export function openDocument(q: PageQuery, documentNo: string): PageQuery {
  return { ...withKey(q, documentNo), tab: 'search', delivery: '', doc: documentNo }
}

/** A `since` never written — `null`, blank, or the floor — reads as the dash (rule 6). */
const unwritten = (since: string | null | undefined) => readStamp(since) === null

/**
 * The census rows as shown: the server's order (oldest `since`, then delivery, then shape), with a
 * `since` that reads as the dash moved last. Stable on both sides; the list given is not changed.
 */
export function sortSince(rows: readonly PickSupportCensusRow[]): PickSupportCensusRow[] {
  return [...rows.filter((r) => !unwritten(r.since)), ...rows.filter((r) => unwritten(r.since))]
}

/**
 * The since column's header sort (AG Grid's `comparator`): written stamps compared as sent — local
 * wall-clock text, never parsed — and an unwritten one last in either direction. AG Grid reverses
 * the answer when descending, so "last" answers with the opposite sign there.
 */
export function compareSince(a: string | null | undefined, b: string | null | undefined, isDescending: boolean): number {
  const [na, nb] = [unwritten(a), unwritten(b)]
  if (na || nb) {
    if (na === nb) return 0
    const last = na ? 1 : -1
    return isDescending ? -last : last
  }
  const [va, vb] = [readStamp(a)!, readStamp(b)!]
  return va < vb ? -1 : va > vb ? 1 : 0
}

/**
 * What a census row opens (BackOffice 5021, R14): its delivery when it has one; else (an approval pick in
 * `DELIVERED_NOT_INVOICED`, keyed by document) its picking document, which Search resolves to the approval pick.
 */
export function censusOpenTarget(row: PickSupportCensusRow): { kind: 'delivery' | 'document'; key: string } {
  const deliveryNo = (row.deliveryNo ?? '').trim()
  if (deliveryNo !== '') return { kind: 'delivery', key: deliveryNo }
  return { kind: 'document', key: (row.documentNo ?? '').trim() }
}

/** The grid's row id: a delivery in two shapes is two rows, and so are two documents of one shape. */
export function censusRowId(row: PickSupportCensusRow): string {
  return `${row.deliveryNo}|${row.documentNo ?? ''}|${row.shape}`
}
