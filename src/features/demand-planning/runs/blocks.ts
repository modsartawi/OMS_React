// The Blocks and uplifts page's rules (oms 1031, BackOffice 4727 / 4728 / 4730). Pure: no React, no `t`.

import {
  BLOCK_ITEM_SCOPES,
  BLOCK_KINDS,
  BLOCK_STORE_SCOPES,
  type BlockItemScope,
  type BlockKind,
  type BlockStoreScope,
  type DpRule,
} from '@/core/models/demand-planning-blocks'
import type { DpChangeRequest, DpProposal } from '@/core/models/demand-planning-changes'
import { sinceDay, untilDay } from './rule-days'
import { dayOf } from './supply'

/** The server's "this week": the seven days from the day, that day included (`DpBlocks.WeekDays`). */
export const WEEK_DAYS = 7
/** A block with no end in force this many days or more is to review (`DpBlocks.ReviewAfterDays`). */
export const REVIEW_AFTER_DAYS = 90
/** A page of the block lists (the server's default; at most 1000). */
export const BLOCKS_PAGE = 200

/** The tabs. "Ended" reads `GET Masters/Rules?kind=&ended=true` (BackOffice review fix 7), one kind at a time like "In force". */
export const BLOCK_TABS = ['inForce', 'ending', 'review', 'ended'] as const
export type BlockTab = (typeof BLOCK_TABS)[number]

export type RuleState =
  | { state: 'inForce' }
  | { state: 'ending'; days: number }
  | { state: 'review' }
  | { state: 'waiting' }
  | { state: 'ended' }
export type RowState = RuleState['state']

/** One row of the grid. Days `yyyy-MM-dd`; `''` = since always / no end. */
export interface RuleRow {
  id: string
  kind: string
  storeScope: string
  storeKey: string
  itemScope: string
  itemKey: string
  from: string
  to: string
  /** An uplift's percent; null for a block. */
  raise: number | null
  reason: string
  origin: string
  state: RowState
  /** For `ending`: the days left (0 = its last day is the day). */
  days: number | null
  /** The change request that proposed it, or that waits to change it; `''` = none. */
  requestId: string
}

/** Whole days from `a` to `b`, both `yyyy-MM-dd`. */
function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000)
}

/** What the State column says of a rule in force on `day`. */
export function ruleState(rule: DpRule, day: string): RuleState {
  const from = dayOf(rule.fromDate)
  const to = untilDay(rule.toDate)
  const open = to === ''
  if (!open) {
    const left = daysBetween(day, to)
    if (left >= 0 && left < WEEK_DAYS) return { state: 'ending', days: left }
  }
  if (rule.kind === 'Block' && open && from !== '' && daysBetween(from, day) >= REVIEW_AFTER_DAYS) return { state: 'review' }
  return { state: 'inForce' }
}

function row(rule: DpRule, state: RuleState, requestId: string, to?: string): RuleRow {
  return {
    id: rule.ruleId,
    kind: rule.kind,
    storeScope: rule.storeScope,
    storeKey: rule.storeKey,
    itemScope: rule.itemScope,
    itemKey: rule.itemKey,
    from: sinceDay(rule.fromDate),
    to: untilDay(to ?? rule.toDate),
    raise: rule.kind === 'Uplift' ? rule.value : null,
    reason: rule.reason,
    origin: rule.origin,
    state: state.state,
    days: state.state === 'ending' ? state.days : null,
    requestId,
  }
}

/** The server's rules in force on `day`, as rows. */
export function ruleRows(rules: readonly DpRule[], day: string): RuleRow[] {
  return rules.map((r) => row(r, ruleState(r, day), r.requestId))
}

/** The rules that ended before the day, as rows: each reads ended, with its last day and its request. */
export function endedRows(rules: readonly DpRule[]): RuleRow[] {
  const ended: RuleState = { state: 'ended' }
  return rules.map((r) => row(r, ended, r.requestId))
}

/**
 * The query of the Ended tab (`GET Masters/Rules`): one kind, `ended=true`, the day, and the store and item filters on the
 * rule's own keys (any scope), a page.
 */
export function endedParams(ask: BlocksAsk, day: string, pageSize: number): Record<string, string | number | boolean> {
  return {
    kind: ask.kind,
    ended: true,
    day,
    ...(ask.store ? { storeKey: ask.store } : {}),
    ...(ask.item ? { itemKey: ask.item } : {}),
    page: ask.page,
    pageSize,
  }
}

/**
 * The rows the waiting change requests add: a waiting request's rules are not in force, so they are on no list of the
 * server's; read off the request, each shows as waiting approval with its request. An `end` shows its target ending on the
 * asked day. Other kinds (item lists, settings, activities) are other pages'.
 */
export function waitingRows(requests: readonly DpChangeRequest[]): RuleRow[] {
  const waiting: RuleState = { state: 'waiting' }
  return requests
    .filter((r) => r.state === 'waiting' && (BLOCK_KINDS as readonly string[]).includes(r.changeKind))
    .flatMap((r) => {
      const rows = r.rules.map((rule) => row(rule, waiting, r.requestId))
      if (r.action === 'end' && r.target) rows.push(row(r.target, waiting, r.requestId, dayOf(r.endDate)))
      return rows
    })
}

// ---- the form ----------------------------------------------------------------------------------------------------

export interface RuleDraft {
  kind: BlockKind
  itemScope: BlockItemScope
  itemKey: string
  storeScope: BlockStoreScope
  storeKey: string
  /** `yyyy-MM-dd`. */
  from: string
  /** `yyyy-MM-dd`, `''` = no end (a block only). */
  to: string
  /** An uplift's percent, as typed. */
  percent: string
  reason: string
}

export const EMPTY_DRAFT: RuleDraft = {
  kind: 'Block',
  itemScope: 'item',
  itemKey: '',
  storeScope: 'store',
  storeKey: '',
  from: '',
  to: '',
  percent: '',
  reason: '',
}

export type DraftField = 'itemKey' | 'storeKey' | 'from' | 'to' | 'percent' | 'reason'

/** The fields that stop the form, in the form's order; none = it may be sent. */
export function draftErrors(d: RuleDraft): DraftField[] {
  const errors: DraftField[] = []
  if (d.itemKey.trim() === '') errors.push('itemKey')
  const key = d.storeKey.trim()
  if (d.storeScope !== 'all' && (key === '' || (d.storeScope === 'cluster' && !/^\d+$/.test(key)))) errors.push('storeKey')
  if (d.from === '') errors.push('from')
  if ((d.kind === 'Uplift' && d.to === '') || (d.to !== '' && d.from !== '' && d.to < d.from)) errors.push('to')
  if (d.kind === 'Uplift') {
    const pct = Number(d.percent.trim())
    if (d.percent.trim() === '' || !Number.isFinite(pct) || pct <= 0) errors.push('percent')
  }
  if (d.reason.trim() === '') errors.push('reason')
  return errors
}

/** The body of `POST DemandPlanning/Masters/Changes` for a draft with no errors. */
export function proposalOf(d: RuleDraft): DpProposal {
  return {
    action: 'add',
    reason: d.reason.trim(),
    rules: [
      {
        kind: d.kind,
        storeScope: d.storeScope,
        storeKey: d.storeScope === 'all' ? '' : d.storeKey.trim().toUpperCase(),
        itemScope: d.itemScope,
        itemKey: d.itemKey.trim(),
        fromDate: d.from,
        toDate: d.to === '' ? null : d.to,
        value: d.kind === 'Uplift' ? Number(d.percent.trim()) : 0,
      },
    ],
  }
}

export const isStoreScope = (s: string): s is BlockStoreScope => (BLOCK_STORE_SCOPES as readonly string[]).includes(s)
export const isItemScope = (s: string): s is BlockItemScope => (BLOCK_ITEM_SCOPES as readonly string[]).includes(s)

// ---- the address -------------------------------------------------------------------------------------------------

export interface BlocksAsk {
  tab: BlockTab
  /** On the in-force and ended tabs: blocks or uplifts. */
  kind: BlockKind
  page: number
  store: string
  item: string
}

/** The tab, the kind, the page and the block filters, read back off the address (`?tab=&kind=&page=&store=&item=`). */
export function blocksQuery(search: string): BlocksAsk {
  const p = new URLSearchParams(search)
  const tab = p.get('tab') ?? ''
  const kind = p.get('kind') ?? ''
  const page = Number(p.get('page'))
  return {
    tab: (BLOCK_TABS as readonly string[]).includes(tab) ? (tab as BlockTab) : 'inForce',
    kind: (BLOCK_KINDS as readonly string[]).includes(kind) ? (kind as BlockKind) : 'Block',
    page: Number.isInteger(page) && page > 1 ? page : 1,
    store: (p.get('store') ?? '').trim(),
    item: (p.get('item') ?? '').trim(),
  }
}
