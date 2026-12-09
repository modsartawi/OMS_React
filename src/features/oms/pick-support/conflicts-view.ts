// The Serial conflicts tab's URL state and its door params (spec 5019, BackOffice 5027; oms 1080). Pure: no React, no `t`.

import type { PickSupportSerialConflictsParams } from '@/core/models/pick-support'

/** The window as held in the URL: local days `yyyy-MM-dd`, inclusive; blank = an open end. */
export interface ConflictsFilter {
  from: string
  to: string
}

const DAY = /^\d{4}-\d{2}-\d{2}$/

/**
 * The URL state → the door's params. A blank or malformed day is an open end (never sent). A window ending before it
 * starts is not asked at all: the server would refuse it `PICK-00003`, so the tab says so itself.
 */
export function conflictsQuery(filter: ConflictsFilter): { kind: 'ok'; params: PickSupportSerialConflictsParams } | { kind: 'reversed' } {
  const from = DAY.test(filter.from.trim()) ? filter.from.trim() : ''
  const to = DAY.test(filter.to.trim()) ? filter.to.trim() : ''
  if (from && to && to < from) return { kind: 'reversed' }
  return { kind: 'ok', params: { ...(from ? { from } : {}), ...(to ? { to } : {}) } }
}

export function conflictsFromParams(params: URLSearchParams): ConflictsFilter {
  return { from: (params.get('from') ?? '').trim(), to: (params.get('to') ?? '').trim() }
}

export function conflictsToParams(q: ConflictsFilter): URLSearchParams {
  const out = new URLSearchParams()
  for (const k of ['from', 'to'] as const) if (q[k].trim()) out.set(k, q[k].trim())
  return out
}
