// The Store day tab's URL state and its door params (spec 5019, BackOffice 5026; oms 1078). Pure: no React, no `t`.

import type { PickSupportStoreDayParams } from '@/core/models/pick-support'

/**
 * The tab's filters as held in the URL. `dayStore` is not the census's `store` (that one is where a delivery sits now;
 * this is the store that minted the documents), so the two tabs keep their own.
 */
export interface DayFilter {
  dayStore: string
  /** `yyyy-MM-dd`; blank = today. */
  date: string
  source: string
  state: string
}

const DAY = /^\d{4}-\d{2}-\d{2}$/

/** The local calendar day, `yyyy-MM-dd` — never `toISOString()`, which is UTC and a day behind after midnight. */
export function localDay(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/**
 * The URL state → the door's params, or `null` when there is no store to ask about. A blank or malformed date is
 * today (local); source and state go upper-cased, a blank one dropped. An unlisted source or state is still sent:
 * the server refuses it `PICK-00003`, with its code.
 */
export function dayQuery(filter: DayFilter, today: string): PickSupportStoreDayParams | null {
  const store = filter.dayStore.trim()
  if (!store) return null
  const date = DAY.test(filter.date.trim()) ? filter.date.trim() : today
  const source = filter.source.trim().toUpperCase()
  const state = filter.state.trim().toUpperCase()
  return { store, date, ...(source ? { source } : {}), ...(state ? { state } : {}) }
}

export function dayFromParams(params: URLSearchParams): DayFilter {
  const read = (k: string) => (params.get(k) ?? '').trim()
  return { dayStore: read('dayStore'), date: read('date'), source: read('source'), state: read('state') }
}

export function dayToParams(q: DayFilter): URLSearchParams {
  const out = new URLSearchParams()
  for (const k of ['dayStore', 'date', 'source', 'state'] as const) if (q[k].trim()) out.set(k, q[k].trim())
  return out
}

/**
 * A filter's options, with one typed into the URL that is not listed added — upper-cased, as the select's value reads
 * it and the door sends it, so the select still shows what is being asked for.
 */
export function withAsked(list: readonly string[], asked: string): string[] {
  const up = asked.trim().toUpperCase()
  return up && !list.includes(up) ? [...list, up] : [...list]
}
