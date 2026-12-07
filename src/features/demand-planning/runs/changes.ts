// The change-request pages' rules (oms 1033, BackOffice 4730 / 4731 / 4734). Pure: no React, no `t`.

import { apiErrorCode, isBareDenial } from '@/core/api'
import { formatRange } from '@/core/util/bidi'
import type { DpChangeRequest, DpMeasuredRequest } from '@/core/models/demand-planning-changes'
import { proposalOf, type ProposalView } from './proposal-source'
import { sinceDay, untilDay } from './rule-days'
import { dayOf } from './supply'

/** The reader, as far as deciding goes: who they are and their approve grants (`DemandPlanningMasters:02`, `:06`). */
export interface Decider {
  user: string
  canApprove: boolean
  canApproveAbove: boolean
}

/** Why the approve and refuse buttons are not drawn; null when they are. */
export type NoDecision = 'decided' | 'noGrant' | 'noGrantAbove' | 'author'

/** The width the server stores a user name in (`DpChangeRequest.CreatedBy`, `Dp.Clamp(user, 30)`: trimmed, then cut). */
export const USER_WIDTH = 30

const storedUser = (name: string): string => name.trim().slice(0, USER_WIDTH).toLowerCase()
const sameUser = (reader: string, createdBy: string): boolean => storedUser(reader) === storedUser(createdBy)

/**
 * May the reader approve or refuse the request? Only a waiting request; a lead-level request with 02 or 06, a category-level
 * one with 06 (spec 4715 D5: a category manager holding only 06 decides both); and never the author — the server refuses an
 * author's approval (`DP-CR-OWN-REQUEST`) comparing the name as it stores it (trimmed, cut to 30, case ignored), and the
 * ticket hides both buttons from them. An unknown reader is treated as the author: nothing is offered before the session says
 * who reads.
 */
export function decisionRights(request: DpChangeRequest, reader: Decider): { canDecide: boolean; why: NoDecision | null } {
  const no = (why: NoDecision) => ({ canDecide: false, why })
  if (request.state !== 'waiting') return no('decided')
  if (!reader.user.trim() || sameUser(reader.user, request.createdBy)) return no('author')
  if (!reader.canApprove && !reader.canApproveAbove) return no('noGrant')
  if (request.approver === 'category' && !reader.canApproveAbove) return no('noGrantAbove')
  return { canDecide: true, why: null }
}

/** How often the request page reads the request again while its effect is computed (the job ticks every 30 s). */
export const EFFECT_POLL_MS = 5000

const computing = (request: DpChangeRequest): boolean =>
  request.state === 'waiting' && (request.effect?.state === 'waiting' || request.effect?.state === 'running')

/**
 * The request page's `refetchInterval`: poll while a WAITING request's effect waits or runs. A decided request is never
 * polled — one decided before its effect was computed keeps a waiting effect the job never takes (BackOffice 4731, choice 9).
 */
export function effectPollMs(request: DpChangeRequest): number | false {
  return computing(request) ? EFFECT_POLL_MS : false
}

/** `yyyy-MM-dd HH:mm` of a local server stamp; '' for none. */
export function stampOf(stamp: string): string {
  const day = dayOf(stamp)
  if (!day) return ''
  const m = /T(\d{2}:\d{2})/.exec(stamp)
  return m ? `${day} ${m[1]}` : day
}

export type EffectStatus = 'done' | 'failed' | 'computing' | 'notComputed'

export interface EffectView {
  status: EffectStatus
  error: string
  /** Units with the request less units without it. */
  net: number
  unitsAdded: number
  unitsRemoved: number
  valueAdded: number
  valueRemoved: number
  storesMore: number
  storesLess: number
  storesUnchanged: number
  storesWithoutRun: number
  storesComputed: number
  storesInScope: number
  sampled: boolean
  /** Whole percent of the added units the warehouse's stock covers; null when nothing is added. */
  warehousePercent: number | null
  day: string
  computedAt: string
}

/** What the request page says of the request's effect on the next order (BackOffice 4731). */
export function effectView(request: DpChangeRequest): EffectView {
  const e = request.effect
  const status: EffectStatus = !e
    ? 'notComputed'
    : e.state === 'done' || e.state === 'failed'
      ? e.state
      : computing(request)
        ? 'computing'
        : 'notComputed'
  return {
    status,
    error: e?.error ?? '',
    net: (e?.unitsWith ?? 0) - (e?.unitsWithout ?? 0),
    unitsAdded: e?.unitsAdded ?? 0,
    unitsRemoved: e?.unitsRemoved ?? 0,
    valueAdded: e?.valueAdded ?? 0,
    valueRemoved: e?.valueRemoved ?? 0,
    storesMore: e?.storesMore ?? 0,
    storesLess: e?.storesLess ?? 0,
    storesUnchanged: e?.storesUnchanged ?? 0,
    storesWithoutRun: e?.storesWithoutRun ?? 0,
    storesComputed: e?.storesComputed ?? 0,
    storesInScope: e?.storesInScope ?? request.storesInScope,
    sampled: e?.sampled ?? false,
    warehousePercent: e?.warehouseShare == null ? null : Math.round(e.warehouseShare * 100),
    day: dayOf(e?.day ?? ''),
    computedAt: stampOf(e?.computedTime ?? ''),
  }
}

/** The page of one change request. */
export const changeHref = (requestId: string): string => `/demand-planning/changes/${encodeURIComponent(requestId)}`

/** A refusal is sent only with a reason (the server refuses an empty one too, `DP-CR-REASON`). */
export function refusalError(reason: string): 'reason' | null {
  return reason.trim() ? null : 'reason'
}

export type DecisionRefusal = 'decided' | 'own' | 'reason' | 'notFound' | 'grant'

const REFUSALS: Record<string, DecisionRefusal> = {
  'DP-CR-DECIDED': 'decided',
  'DP-CR-OWN-REQUEST': 'own',
  'DP-CR-REASON': 'reason',
  'DP-CR-NOT-FOUND': 'notFound',
}

/**
 * What a refused approve or refuse means. `decided`: someone else decided the request while the page was open (the
 * server's guarded write found it no longer waiting) — the page reads it again and shows it decided. `grant`: a bare 403,
 * a category-level request without 06. Null: not a refusal the page knows.
 */
export function decisionRefusal(err: unknown): DecisionRefusal | null {
  if (isBareDenial(err)) return 'grant'
  return REFUSALS[apiErrorCode(err) ?? ''] ?? null
}

// ---- the list ----------------------------------------------------------------------------------------------------

/** The list's tabs: the three states of `GET Masters/Changes`, and the approved changes measured eight weeks on (4734). */
export const CHANGE_TABS = ['waiting', 'approved', 'refused', 'measured'] as const
export type ChangeTab = (typeof CHANGE_TABS)[number]

/** A page of the list (the server's default is 100, at most 500; the measured list's at most 200). */
export const CHANGES_PAGE = 100
export const MEASURED_PAGE = 50

export interface ChangesAsk {
  tab: ChangeTab
  page: number
  /** The measured tab: list the measures that failed (`status=failed`) instead. */
  failed: boolean
}

/** The list page's address → what it asks for. */
export function changesQuery(search: string): ChangesAsk {
  const q = new URLSearchParams(search)
  const tab = q.get('tab') ?? ''
  const page = Number(q.get('page'))
  return {
    tab: (CHANGE_TABS as readonly string[]).includes(tab) ? (tab as ChangeTab) : 'waiting',
    page: Number.isInteger(page) && page > 1 ? page : 1,
    failed: q.get('failed') === '1',
  }
}

/** What the list asks for → its address's query (the defaults left out). */
export function changesSearch(ask: ChangesAsk): string {
  const q = new URLSearchParams()
  if (ask.tab !== 'waiting') q.set('tab', ask.tab)
  if (ask.page > 1) q.set('page', String(ask.page))
  if (ask.failed) q.set('failed', '1')
  return q.toString()
}

/** One row of the list. Days `yyyy-MM-dd`, `''` = since always / no end. */
export interface RequestRow {
  id: string
  kind: string
  action: string
  /** How many rules the request adds (an `end` adds none). */
  rules: number
  storeScope: string
  storeKey: string
  itemScope: string
  itemKey: string
  from: string
  to: string
  value: number
  state: string
  effect: EffectStatus
  /** Units with the request less without it; null until computed. */
  net: number | null
  createdBy: string
  asked: string
  decidedBy: string
  decided: string
  /** What proposed it when no person did (spec 4791): its source and the bench's score or the factor; null for a person. */
  proposal: ProposalView | null
}

/** A request as the list shows it: its first rule (an `end`, its target ending on the asked day). */
export function requestRow(request: DpChangeRequest): RequestRow {
  const rule = request.rules[0] ?? request.target
  const effect = effectView(request)
  return {
    id: request.requestId,
    kind: request.changeKind,
    action: request.action,
    rules: request.rules.length,
    storeScope: rule?.storeScope ?? '',
    storeKey: rule?.storeKey ?? '',
    itemScope: rule?.itemScope ?? '',
    itemKey: rule?.itemKey ?? '',
    from: sinceDay(rule?.fromDate ?? ''),
    to: untilDay(request.action === 'end' ? request.endDate : (rule?.toDate ?? '')),
    value: rule?.value ?? 0,
    state: request.state,
    effect: effect.status,
    net: effect.status === 'done' ? effect.net : null,
    createdBy: request.createdBy,
    asked: stampOf(request.addedTime),
    decidedBy: request.decidedBy,
    decided: stampOf(request.decidedTime),
    proposal: proposalOf(request),
  }
}

// ---- measured ----------------------------------------------------------------------------------------------------

/** A fraction (0.25) as whole percent points (25); null stays null — "cannot be told" is not "no change". */
const points = (fraction: number | null): number | null => (fraction == null ? null : Math.round(fraction * 100))

export interface MeasuredRow extends RequestRow {
  effectiveDay: string
  before: string
  after: string
  scopeStores: number
  peerStores: number
  salesScope: number | null
  salesPeers: number | null
  salesVsPeers: number | null
  stockDaysScope: number | null
  stockDaysPeers: number | null
  stockDaysVsPeers: number | null
  /** `sold-more` | `no-change` | `stock-without-sales`; `note.<note>` when it cannot be read; `failed`. */
  reading: string
  error: string
}

/** An approved change measured eight weeks on against peer stores of the same cluster (BackOffice 4734). */
export function measuredRow({ request, measure: m }: DpMeasuredRequest): MeasuredRow {
  const span = (a: string, b: string) => (dayOf(a) ? formatRange(dayOf(a), dayOf(b)) : '')
  return {
    ...requestRow(request),
    effectiveDay: dayOf(m.effectiveDay),
    before: span(m.beforeFrom, m.beforeTo),
    after: span(m.afterFrom, m.afterTo),
    scopeStores: m.scopeStores,
    peerStores: m.peerStores,
    salesScope: points(m.salesChangeScope),
    salesPeers: points(m.salesChangePeers),
    salesVsPeers: points(m.salesVsPeers),
    stockDaysScope: points(m.stockDaysChangeScope),
    stockDaysPeers: points(m.stockDaysChangePeers),
    stockDaysVsPeers: points(m.stockDaysVsPeers),
    reading: m.status === 'failed' ? 'failed' : m.reading || (m.note ? `note.${m.note}` : 'note.no-data'),
    error: m.error,
  }
}
