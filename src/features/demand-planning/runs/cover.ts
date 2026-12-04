import type { DpProposal, DpRuleDraft } from '@/core/models/demand-planning-changes'
import type { DpRule, DpWhySetting, DpWhyView } from '@/core/models/demand-planning-why'
import { ITEM_SCOPES, ROUND_TYPES, STORE_SCOPES } from '@/core/models/demand-planning-why'
import { dayOf } from './supply'

// The cover settings (oms 1032, BackOffice spec 4715 / tickets 4726, 4730). Pure: no React, no `t`.
//
// The server has no route that lists the rules by store, cluster, category or item (the route needed is written in the
// ticket's Comments). So the page reads what exists: the settings in force for ONE store and item
// (`GET DemandPlanning/Masters/Why`), each with the rule that set it, its scope and its rank. A changed value is a change
// request (`POST DemandPlanning/Masters/Changes`): at the place of the rule in force it replaces that rule; at another place
// it adds a rule, which is in force only where it outranks the others.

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
