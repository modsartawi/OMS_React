import type { DpProposal, DpRuleDraft } from '@/core/models/demand-planning-changes'
import type { DpListedRule } from '@/core/models/demand-planning-masters'
import type { DpRule, DpWhySetting, DpWhyView } from '@/core/models/demand-planning-why'
import { ITEM_SCOPES, ROUND_TYPES, RULE_KINDS, STORE_SCOPES } from '@/core/models/demand-planning-why'
import { sinceDay, untilDay } from './rule-days'
import { dayOf } from './supply'

// The cover settings (oms 1032, BackOffice spec 4715 / tickets 4726, 4730). Pure: no React, no `t`.
//
// Two reads. The rules by place: `GET DemandPlanning/Masters/Rules` filtered by a store, a cluster, a category or an item
// (the rules whose own scope is that), each with its scope and rank, most specific first. And the settings in force for ONE
// store and item (`GET DemandPlanning/Masters/Why`), each with the rule that set it. A changed value is a change request
// (`POST DemandPlanning/Masters/Changes`): at the place of the rule in force it replaces that rule; at another place it adds
// a rule, which is in force only where it outranks the others.

/** The settings this page shows and changes, in the ticket's order. */
export const COVER_KINDS = ['CoverDays', 'MinCover', 'LeadTime', 'SafetyDays', 'PackSize', 'Rounding'] as const
export type CoverKind = (typeof COVER_KINDS)[number]

export interface CoverAsk {
  store: string
  item: string
  /** `yyyy-MM-dd`; `''` = today on the server. */
  day: string
}

const KEYS = ['store', 'item', 'day'] as const

export function coverHref(ask: CoverAsk): string {
  const q = new URLSearchParams(KEYS.filter((k) => ask[k] !== '').map((k) => [k, ask[k]])).toString()
  return q ? `/demand-planning/cover?${q}` : '/demand-planning/cover'
}

export function coverQuery(search: string): CoverAsk {
  const q = new URLSearchParams(search)
  return { store: q.get('store') ?? '', item: q.get('item') ?? '', day: q.get('day') ?? '' }
}

/** The cover settings of the answer, in `COVER_KINDS` order. */
export function coverRows(view: DpWhyView): DpWhySetting[] {
  return COVER_KINDS.map((kind) => view.settings.find((s) => s.kind === kind) ?? { kind, value: null, rule: null })
}

/** A rule's rank by its scopes (`DpRuleResolver.Rank`): 0 = store and item … 15 = the company default. */
export function rankOf(storeScope: string, itemScope: string): number {
  return (STORE_SCOPES as readonly string[]).indexOf(storeScope) * ITEM_SCOPES.length + (ITEM_SCOPES as readonly string[]).indexOf(itemScope)
}

export interface ScopeChoice {
  scope: string
  key: string
}

/** The places a value can be set at for this store and item, most specific first; a place the server does not know is left out. */
export function scopeChoices(view: DpWhyView): { store: ScopeChoice[]; item: ScopeChoice[] } {
  return {
    store: [
      { scope: 'store', key: view.store },
      ...(view.cluster !== null ? [{ scope: 'cluster', key: String(view.cluster) }] : []),
      ...view.warehouses.map((w) => ({ scope: 'warehouse', key: w })),
      { scope: 'all', key: '' },
    ],
    item: [
      { scope: 'item', key: view.item },
      ...(view.category ? [{ scope: 'category', key: view.category }] : []),
      ...(view.supplier ? [{ scope: 'supplier', key: view.supplier }] : []),
      { scope: 'all', key: '' },
    ],
  }
}

/** Where a rule is for. */
export interface RuleScope {
  storeScope: string
  storeKey: string
  itemScope: string
  itemKey: string
}

const samePlace = (a: RuleScope, b: RuleScope) =>
  a.storeScope === b.storeScope && a.itemScope === b.itemScope && a.storeKey.toUpperCase() === b.storeKey.toUpperCase() && a.itemKey.toUpperCase() === b.itemKey.toUpperCase()

/**
 * Would a rule at `scope` starting `from` be the one in force for this store and item, over the rule in force now? The
 * resolver's order: the lower rank wins; of the same rank the later start (then the later added: the new one).
 */
export function outranks(scope: RuleScope, from: string, current: DpRule | null): 'wins' | 'loses' {
  if (!current) return 'wins'
  const rank = rankOf(scope.storeScope, scope.itemScope)
  if (rank !== current.rank) return rank < current.rank ? 'wins' : 'loses'
  return from >= dayOf(current.fromDate) ? 'wins' : 'loses'
}

/** A changed value, as the form holds it. `to` `''` = no end. */
export interface SettingChange {
  kind: string
  scope: RuleScope
  value: string
  from: string
  to: string
  reason: string
}

export type SettingRefusal = 'value' | 'from' | 'period' | 'reason' | 'sameValue'

const ROUNDING_KINDS = ['Rounding', 'ZeroStockRounding']

function valueOf(change: SettingChange): number | null {
  const text = change.value.trim()
  if (text === '' || !/^\d+(\.\d+)?$/.test(text)) return null
  const n = Number(text)
  if (ROUNDING_KINDS.includes(change.kind) && (!Number.isInteger(n) || n >= ROUND_TYPES.length)) return null
  return n
}

/** Refused before it is sent: a bad value, no start, an end before the start, no reason, or the same value at the same place. */
export function checkSetting(change: SettingChange, current: DpRule | null): SettingRefusal | null {
  const value = valueOf(change)
  if (value === null) return 'value'
  if (change.from === '') return 'from'
  if (change.to !== '' && change.to < change.from) return 'period'
  if (change.reason.trim() === '') return 'reason'
  if (current && samePlace(change.scope, current) && current.value === value) return 'sameValue'
  return null
}

/** The change request: `change` of the rule in force when at its place, else `add` of a new rule. */
export function settingProposal(change: SettingChange, current: DpRule | null): DpProposal {
  const rule: DpRuleDraft = {
    kind: change.kind,
    storeScope: change.scope.storeScope,
    storeKey: change.scope.storeKey,
    itemScope: change.scope.itemScope,
    itemKey: change.scope.itemKey,
    fromDate: change.from,
    ...(change.to !== '' ? { toDate: change.to } : {}),
    value: valueOf(change) ?? 0,
  }
  const reason = change.reason.trim()
  return current && samePlace(change.scope, current)
    ? { action: 'change', reason, targetRuleId: current.ruleId, rules: [rule] }
    : { action: 'add', reason, rules: [rule] }
}

// ---- the rules by place (`GET Masters/Rules`, filter mode) ---------------------------------------------------------------

/** What the rules list is filtered by: a store's, a cluster's, a category's or an item's own rules. */
export const RULES_FILTERS = ['store', 'cluster', 'category', 'item'] as const
export type RulesFilter = (typeof RULES_FILTERS)[number]

export interface RulesListAsk {
  by: RulesFilter
  key: string
  /** One of `RULE_KINDS`; `''` = every setting. */
  kind: string
  page: number
}

/** A page of the rules list (the server's default; at most 1000). */
export const RULES_PAGE = 200

/** The rules list's part of the address (`by`, `key`, `kind`, `page`). */
export function rulesListQuery(search: string): RulesListAsk {
  const q = new URLSearchParams(search)
  const by = q.get('by') ?? ''
  const kind = q.get('kind') ?? ''
  const page = Number(q.get('page'))
  return {
    by: (RULES_FILTERS as readonly string[]).includes(by) ? (by as RulesFilter) : 'store',
    key: q.get('key') ?? '',
    kind: (RULE_KINDS as readonly string[]).includes(kind) ? kind : '',
    page: Number.isInteger(page) && page > 1 ? page : 1,
  }
}

/** The address with the rules list's part set and the rest (the store and item of the second read) kept. */
export function rulesListSearch(ask: RulesListAsk, search: string): string {
  const q = new URLSearchParams(search)
  for (const k of ['by', 'key', 'kind', 'page']) q.delete(k)
  if (ask.key.trim() !== '') {
    q.set('by', ask.by)
    q.set('key', ask.key.trim())
  }
  if (ask.kind) q.set('kind', ask.kind)
  if (ask.page > 1) q.set('page', String(ask.page))
  return q.toString()
}

/** Why the list is not asked for: no key, or a cluster that is not a number. */
export function rulesListError(ask: RulesListAsk): 'key' | 'cluster' | null {
  const key = ask.key.trim()
  if (key === '') return 'key'
  if (ask.by === 'cluster' && !/^\d+$/.test(key)) return 'cluster'
  return null
}

/** The query of `GET Masters/Rules` in filter mode: the rules whose own store or item scope is the filter, with its key. */
export function rulesParams(ask: RulesListAsk, day: string, pageSize: number): Record<string, string | number> {
  const key = ask.key.trim()
  const scope: Record<string, string> =
    ask.by === 'store' || ask.by === 'cluster'
      ? { storeScope: ask.by, storeKey: key.toUpperCase() }
      : { itemScope: ask.by, itemKey: key }
  return { ...scope, ...(ask.kind ? { kind: ask.kind } : {}), ...(day ? { day } : {}), page: ask.page, pageSize }
}

const KIND_ORDER: readonly string[] = RULE_KINDS
const desc = (a: string, b: string) => (a < b ? 1 : a > b ? -1 : 0)

/**
 * The resolver's order (`DpRuleResolver`), the server's too: by setting, then the most specific first — the lower rank, then
 * the later start, the later added, the larger id. The server pages in this order; the page keeps it whatever comes back.
 */
export function mostSpecificFirst(rules: readonly DpListedRule[]): DpListedRule[] {
  return [...rules].sort(
    (a, b) =>
      KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) ||
      a.rank - b.rank ||
      desc(dayOf(a.fromDate), dayOf(b.fromDate)) ||
      desc(a.addedTime, b.addedTime) ||
      desc(a.ruleId, b.ruleId),
  )
}

/** One row of the rules list. Days `yyyy-MM-dd`; `''` = since always / no end. */
export interface RulesListRow {
  id: string
  kind: string
  value: number
  storeScope: string
  storeKey: string
  itemScope: string
  itemKey: string
  rank: number
  from: string
  to: string
  /** In force on the day; its request still waits; or it starts later. */
  state: 'inForce' | 'waiting' | 'later'
  requestId: string
  origin: string
  reason: string
}

/** The rules as rows, most specific first. */
export function rulesListRows(rules: readonly DpListedRule[]): RulesListRow[] {
  return mostSpecificFirst(rules).map((r) => ({
    id: r.ruleId,
    kind: r.kind,
    value: r.value,
    storeScope: r.storeScope,
    storeKey: r.storeKey,
    itemScope: r.itemScope,
    itemKey: r.itemKey,
    rank: r.rank,
    from: sinceDay(r.fromDate),
    to: untilDay(r.toDate),
    state: r.inForce ? 'inForce' : r.requestState === 'waiting' ? 'waiting' : 'later',
    requestId: r.requestId,
    origin: r.origin,
    reason: r.reason,
  }))
}
