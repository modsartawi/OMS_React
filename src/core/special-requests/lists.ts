/**
 * oms 1048 (BackOffice spec 4780; 4782, 4784, 4787) — the lists' pure rules, in core so the lists (the special-requests
 * feature) and the command center's store profile read one: the filter a list keeps in its address, what the server is
 * asked and what the page keeps, the store profile's links (the counts equal the list each opens), the refusals that need
 * a reason, purchasing's expected day and a wait in words. Pure: no React, no `t`.
 */
import type { Severity } from '@/core/ui/severity'
import { SR_REQUEST_STATES, type SrAccess, type SrReason, type SrRequest, type SrWait } from '@/core/models/special-requests'
import { srInsuranceHref, srListHref, srPurchasingHref, srStoreHref, type SrLang } from './routes'

/** The note's width on the server (`SrRequestEvent.Widths.Note`). */
export const SR_NOTE_MAX = 400

/** The longest purchasing's expected day may lie ahead (`SpecialRequestPurchasing.MaxExpectedDays`). */
export const SR_EXPECT_MAX_DAYS = 366

/** What a list may show by state: a request state, or `arrived` ("arrived, call the customer": open, every open line Arrived). */
export const SR_LIST_STATES = [...SR_REQUEST_STATES, 'arrived'] as const

export interface SrListFilter {
  store: string
  /** '' = every state; a request state; or `arrived`. */
  state: string
  item: string
  /** The longest current wait is at least this many whole days; 0 = any. */
  minAgeDays: number
  overdue: '' | 'yes' | 'no'
}

/** A list's filter as its address carries it (`srListHref` writes it); anything unknown reads as no filter. */
export function srListFilterOf(params: URLSearchParams): SrListFilter {
  const state = params.get('state') ?? ''
  const age = Number(params.get('minAge') ?? '')
  const overdue = params.get('overdue') ?? ''
  return {
    store: (params.get('store') ?? '').trim().toUpperCase(),
    state: (SR_LIST_STATES as readonly string[]).includes(state) ? state : '',
    item: (params.get('item') ?? '').trim(),
    minAgeDays: Number.isInteger(age) && age > 0 ? age : 0,
    overdue: overdue === 'yes' || overdue === 'no' ? overdue : '',
  }
}

/** The server's query (`GET SpecialRequests[/All]?store=&state=&item=&minAgeDays=&overdue=`): `arrived` asks for Supply. */
export function serverQueryOf(f: SrListFilter): { store: string; state: string; item: string; minAgeDays: number | undefined; overdue: boolean | undefined } {
  return {
    store: f.store,
    state: f.state === 'arrived' ? 'Supply' : f.state,
    item: f.item,
    minAgeDays: f.minAgeDays > 0 ? f.minAgeDays : undefined,
    overdue: f.overdue === '' ? undefined : f.overdue === 'yes',
  }
}

/** What the page keeps of the server's answer: for `arrived`, the arrived requests; otherwise all of it. */
export const shownRows = <T extends Pick<SrRequest, 'arrived'>>(rows: readonly T[], f: Pick<SrListFilter, 'state'>): T[] =>
  f.state === 'arrived' ? rows.filter((r) => r.arrived) : [...rows]

/**
 * The store profile's two counts (BackOffice 4787: waiting for the pharmacy's answer; arrived, not collected), each a link to
 * the list that shows the same requests: all requests for a view-all reader, the store's page for a store's own reader, no
 * link for anyone else (the counts stand alone).
 */
export function srProfileLinks(
  store: string,
  reader: { viewAll: boolean; raise: boolean },
  lang: SrLang,
): { waiting: string | null; arrived: string | null } {
  const list = reader.viewAll ? 'all' : reader.raise ? 'store' : null
  if (!list || !store) return { waiting: null, arrived: null }
  return {
    waiting: srListHref(list, { store, state: 'WaitingForStore' }, lang),
    arrived: srListHref(list, { store, state: 'arrived' }, lang),
  }
}

export type RefuseBlock = 'reason' | 'note' | 'tooLong'

/** A refusal needs a reason of the server's list; OTHER needs words too; words fit the server's width. */
function refuseBlock(reason: string, note: string, reasons: readonly SrReason[]): RefuseBlock | null {
  const picked = reasons.find((r) => r.code === reason)
  if (!picked) return 'reason'
  if (picked.needsNote && note.trim() === '') return 'note'
  if (note.trim().length > SR_NOTE_MAX) return 'tooLong'
  return null
}

export const insuranceRefuseBlock = refuseBlock
export const purchasingRefuseBlock = refuseBlock

/** Sending a request back to the store needs words: what is missing. */
export const sendBackBlock = (note: string): 'note' | 'tooLong' | null =>
  note.trim() === '' ? 'note' : note.trim().length > SR_NOTE_MAX ? 'tooLong' : null

/** An approval's optional words fit the width. */
export const approveBlock = (note: string): 'tooLong' | null => (note.trim().length > SR_NOTE_MAX ? 'tooLong' : null)

const localDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

/** Purchasing's expected day (`yyyy-MM-dd`): today to a year ahead, on the local calendar. */
export function expectBlock(day: string, now: Date): 'date' | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)
  if (!m) return 'date'
  const picked = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime()
  const today = localDay(now)
  const last = localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + SR_EXPECT_MAX_DAYS))
  return picked < today || picked > last ? 'date' : null
}

export type WaitWordKey = 'overdue' | 'overdueExpected' | 'within' | 'noLimit'

/**
 * A wait as the page says it — the words carry it, the colour only repeats them: past its limit ("Overdue: 4 days, limit
 * 2"), past purchasing's expected day (no limit of days), within its limit, or no limit (only the age).
 */
export function waitWords(w: Pick<SrWait, 'ageDays' | 'limitDays' | 'overdue'>): { key: WaitWordKey; days: number; limit: number; sev: Severity } {
  const limit = w.limitDays ?? 0
  if (w.overdue) return { key: w.limitDays == null ? 'overdueExpected' : 'overdue', days: w.ageDays, limit, sev: 'bad' }
  return { key: w.limitDays == null ? 'noLimit' : 'within', days: w.ageDays, limit, sev: 'mute' }
}

export const WAIT_WORD_KEYS: readonly WaitWordKey[] = ['overdue', 'overdueExpected', 'within', 'noLimit']

/** Back from one request: to the list this reader may open — the store's page, the insurance team's, then purchasing's. */
export function srBackHref(
  access: Pick<SrAccess, 'canRaise' | 'canViewAll' | 'canListInsurance' | 'canListPurchasing'> | undefined,
  lang: SrLang,
): string {
  if (!access || access.canRaise || access.canViewAll) return srStoreHref(lang)
  if (access.canListInsurance) return srInsuranceHref(lang)
  if (access.canListPurchasing) return srPurchasingHref(lang)
  return srStoreHref(lang)
}

/**
 * A request's wait in a list (4787): its own wait in words when it waits itself (insurance, the store's answer); in supply
 * its lines wait — overdue says a line is past its limit, otherwise the longest wait's days. Closed: none.
 */
export function requestWaitWords(
  r: Pick<SrRequest, 'state' | 'wait' | 'ageDays' | 'overdue'>,
): { key: WaitWordKey | 'overdueLine'; days: number; limit: number; sev: Severity } | null {
  if (r.state === 'Closed') return null
  if (r.wait) return waitWords(r.wait)
  return r.overdue ? { key: 'overdueLine', days: r.ageDays ?? 0, limit: 0, sev: 'bad' } : { key: 'noLimit', days: r.ageDays ?? 0, limit: 0, sev: 'mute' }
}

export const REQUEST_WAIT_WORD_KEYS = [...WAIT_WORD_KEYS, 'overdueLine'] as const
