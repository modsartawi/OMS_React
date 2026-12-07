/**
 * Special requests' rules (BackOffice spec 4780; web 1047 builds them, 1048 reuses them): the store list's order, a
 * line's state in words, ages, who may act on a request and the mobile as a reader sees it. Pure: no React, no `t` — the
 * pages turn the `key`s into words (`line.<key>` in the `special-requests` namespace).
 */
import type { Severity } from '@/core/ui/severity'
import { SR_FINAL_LINE_STATES, type SrAccess, type SrLine, type SrRequest } from '@/core/models/special-requests'

/** `yyyy-MM-dd` of a server stamp, or '' for none (the server's `0001-01-01`). */
export function dayOf(stamp: string | null | undefined): string {
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(stamp ?? '')
  return m && !m[1].startsWith('0001-') ? m[1] : ''
}

/** Whole calendar days from a stamp's day to `now`'s, on the local wall clock (the estate keeps one); 0 for none. */
export function daysSince(stamp: string, now: Date): number {
  const day = dayOf(stamp)
  if (!day) return 0
  const [y, m, d] = day.split('-').map(Number)
  const from = new Date(y, m - 1, d).getTime()
  const to = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  return Math.max(0, Math.round((to - from) / 86_400_000))
}

export const isFinalLine = (state: string): boolean => SR_FINAL_LINE_STATES.includes(state)

/**
 * The store's list: an arrived request first (the pharmacist calls the customer), then one the insurance team sent back
 * (the store must answer), then the other open ones, then the closed — each group in the server's order (newest first).
 */
export function storeListOrder(rows: readonly SrRequest[]): SrRequest[] {
  const rank = (r: SrRequest) => (r.arrived ? 0 : r.state === 'WaitingForStore' ? 1 : r.state === 'Closed' ? 3 : 2)
  return rows
    .map((r, i) => ({ r, i }))
    .sort((a, b) => rank(a.r) - rank(b.r) || a.i - b.i)
    .map((x) => x.r)
}

export type LineWordKey =
  | 'waitingInsurance'
  | 'waitingStore'
  | 'checking'
  | 'waitingStock'
  | 'expected'
  | 'onTheWay'
  | 'issued'
  | 'arrived'
  | 'collected'
  | 'notCollected'
  | 'refused'
  | 'cancelled'
  | 'unknown'

export const LINE_WORD_KEYS: readonly LineWordKey[] = [
  'waitingInsurance',
  'waitingStore',
  'checking',
  'waitingStock',
  'expected',
  'onTheWay',
  'issued',
  'arrived',
  'collected',
  'notCollected',
  'refused',
  'cancelled',
  'unknown',
]

/** A line's state as the page says it: the sentence's key, its values, and the badge's severity. */
export interface LineWords {
  key: LineWordKey
  sev: Severity
  /** The day the sentence names (expected, issued, arrived, collected), or ''. */
  date: string
  /** `stateReason`, a code the page words as `reason.<code>` when present. */
  reason: string
  /** The refusal's own words, as the server wrote them. */
  text: string
  qty: number
  approved: number
  reduced: boolean
  receipt: string
}

/** One line's state in words: where it is, with its day; a refused line with its reason. */
export function lineWords(l: SrLine, r: Pick<SrRequest, 'state'>): LineWords {
  const base: LineWords = { key: 'unknown', sev: 'mute', date: '', reason: l.stateReason, text: '', qty: l.qty, approved: l.approvedQty, reduced: false, receipt: '' }
  switch (l.state) {
    case 'Supply':
      if (r.state === 'Insurance') return { ...base, key: 'waitingInsurance', sev: 'warn' }
      if (r.state === 'WaitingForStore') return { ...base, key: 'waitingStore', sev: 'warn' }
      return { ...base, key: 'checking', sev: 'go' }
    case 'WaitingForStock': {
      const expected = dayOf(l.expectedOn)
      return expected ? { ...base, key: 'expected', sev: 'warn', date: expected } : { ...base, key: 'waitingStock', sev: 'warn' }
    }
    case 'OnTheWay': {
      const reduced = l.approvedQty > 0 && l.approvedQty < l.qty
      const issued = dayOf(l.issuedOn)
      if (issued) return { ...base, key: 'issued', sev: 'go', date: issued, reduced }
      return { ...base, key: 'onTheWay', sev: 'go', date: dayOf(l.expectedOn), reduced }
    }
    case 'Arrived':
      return { ...base, key: 'arrived', sev: 'warn', date: dayOf(l.arrivedOn) }
    case 'Collected':
      return { ...base, key: 'collected', sev: 'ok', date: dayOf(l.collectedOn), receipt: l.collectedTrxNumber }
    case 'NotCollected':
      return { ...base, key: 'notCollected', sev: 'bad' }
    case 'Refused':
      return { ...base, key: 'refused', sev: 'bad', text: l.refusalReason }
    case 'Cancelled':
      return { ...base, key: 'cancelled', sev: 'mute' }
    default:
      return base
  }
}

/** The reader raises for the request's store, and reads its customer whole: only then may they act on it. */
export function canActOn(r: Pick<SrRequest, 'store' | 'customerMasked'>, access: Pick<SrAccess, 'stores'> | null | undefined): boolean {
  return !r.customerMasked && (access?.stores ?? []).includes(r.store)
}

/**
 * What the page offers on a request (every door checks again): answer the insurance team when it sent the request back;
 * hand over once a line is on the way or arrived (the sale proves the arrival); cancel while every open line is still
 * being checked or waiting for stock (the server also refuses once the planner approved).
 */
export function offeredActions(
  r: SrRequest,
  access: Pick<SrAccess, 'stores'> | null | undefined,
): { answer: boolean; handOver: boolean; cancel: boolean } {
  if (!canActOn(r, access) || r.state === 'Closed') return { answer: false, handOver: false, cancel: false }
  const open = r.lines.filter((l) => !isFinalLine(l.state))
  return {
    answer: r.state === 'WaitingForStore',
    handOver: r.state === 'Supply' && open.some((l) => l.state === 'Arrived' || l.state === 'OnTheWay'),
    cancel: open.length > 0 && open.every((l) => l.state === 'Supply' || l.state === 'WaitingForStock'),
  }
}

/**
 * BackOffice 4789: a request moved over from BusinessMonitor already shipped there has lines on the way with no delivery
 * record (`stateReason` `ImportedOnTheWay`); the store's own reader confirms their arrival by hand, once, while the request is
 * in supply. The server checks again (the old number, the line's state).
 */
export function confirmableLines(r: SrRequest, access: Pick<SrAccess, 'stores'> | null | undefined): SrLine[] {
  if (!canActOn(r, access) || r.state !== 'Supply') return []
  return r.lines.filter((l) => l.state === 'OnTheWay' && l.stateReason === 'ImportedOnTheWay')
}

/** The lines a receipt may hand over: on the way or arrived. */
export const handOverLines = (r: SrRequest): SrLine[] => r.lines.filter((l) => l.state === 'Arrived' || l.state === 'OnTheWay')

/**
 * The mobile as this reader may see it. The server masks it for a reader outside the store; should it ever arrive whole
 * for one (a reader without Raise on the store), it is masked here too: the last four digits.
 */
export function shownMobile(
  r: Pick<SrRequest, 'store' | 'customerMobile' | 'mobileMasked' | 'customerMasked'>,
  access: Pick<SrAccess, 'stores'> | null | undefined,
): { text: string; masked: boolean } {
  if (r.mobileMasked || r.customerMasked) return { text: r.customerMobile, masked: true }
  if ((access?.stores ?? []).includes(r.store)) return { text: r.customerMobile, masked: false }
  const digits = r.customerMobile.replace(/\D/g, '')
  return { text: '******' + digits.slice(-4), masked: true }
}
