import { dayOf } from './supply'
import type { DpProposal, DpRuleDraft } from '@/core/models/demand-planning-changes'
import type { DpListException, DpListItem, DpMasterRule } from '@/core/models/demand-planning-masters'

// A store's or a cluster's item list (oms 1032, BackOffice spec 4715 / tickets 4729, 4730). Pure: no React, no `t`.
//
// The list is the matrix plus the exceptions added and less those removed. An exception is a `DpRule` of kind `List` for
// one item and one store or one cluster (value 1 added, 0 removed), proposed as a change request and in force once approved.

/** Whose list: one store's, or one cluster's exceptions (a cluster's list is per store and category, so only its exceptions). */
export interface ListPlace {
  scope: 'store' | 'cluster'
  key: string
}

export interface ListAsk {
  place: ListPlace
  /** `yyyy-MM-dd`; `''` = today on the server. */
  day: string
}

/** The page's address. */
export function itemListsHref(ask: ListAsk): string {
  const q = new URLSearchParams()
  if (ask.place.key !== '') q.set(ask.place.scope, ask.place.key)
  if (ask.day !== '') q.set('day', ask.day)
  const s = q.toString()
  return s ? `/demand-planning/item-lists?${s}` : '/demand-planning/item-lists'
}

/** What the address asks for. */
export function itemListsQuery(search: string): ListAsk {
  const q = new URLSearchParams(search)
  const cluster = q.get('cluster') ?? ''
  const place: ListPlace = cluster !== '' ? { scope: 'cluster', key: cluster } : { scope: 'store', key: q.get('store') ?? '' }
  return { place, day: q.get('day') ?? '' }
}

/** An add to or a remove from the list, as the form holds it. `to` `''` = no end. */
export interface ListChange {
  place: ListPlace
  action: 'add' | 'remove'
  item: string
  from: string
  to: string
  reason: string
}

/** Why a change is refused before it is sent. */
export type ListRefusal = 'place' | 'item' | 'from' | 'period' | 'reason' | 'alreadyIn' | 'notIn'

/** What the page has read of the place: the store's list (null for a cluster) and the exceptions. */
export interface ListKnown {
  list: DpListItem[] | null
  exceptions: DpListException[]
}

const same = (a: string, b: string) => a.trim().toUpperCase() === b.trim().toUpperCase()

/**
 * A change that would change nothing is refused here: adding an item the store's list already has, removing one it has
 * not. For a cluster, whose list the server does not build, adding (removing) an item the cluster already adds (removes)
 * by an exception in force.
 */
export function checkListChange(change: ListChange, known: ListKnown): ListRefusal | null {
  if (change.place.key.trim() === '') return 'place'
  const item = change.item.trim()
  if (item === '') return 'item'
  if (change.from === '') return 'from'
  if (change.to !== '' && change.to < change.from) return 'period'
  if (change.reason.trim() === '') return 'reason'
  const adding = change.action === 'add'
  if (known.list) {
    const inList = known.list.some((i) => same(i.item, item) && i.inList)
    if (adding && inList) return 'alreadyIn'
    if (!adding && !inList) return 'notIn'
    return null
  }
  const held = known.exceptions.some((e) => e.inForce && e.added === adding && same(e.rule.itemKey, item))
  return held ? 'alreadyIn' : null
}

/** The change request an add or a remove sends: one `List` rule for the item at the place. */
export function listProposal(change: ListChange): DpProposal {
  const rule: DpRuleDraft = {
    kind: 'List',
    storeScope: change.place.scope,
    storeKey: change.place.key.trim(),
    itemScope: 'item',
    itemKey: change.item.trim(),
    fromDate: change.from,
    ...(change.to !== '' ? { toDate: change.to } : {}),
    value: change.action === 'add' ? 1 : 0,
  }
  return { action: 'add', reason: change.reason.trim(), rules: [rule] }
}

/** The change request that ends an exception on a day. */
export function endProposal(rule: DpMasterRule, endDate: string, reason: string): DpProposal {
  return { action: 'end', reason: reason.trim(), rules: [], targetRuleId: rule.ruleId, endDate }
}

/** A rule's period as the page shows it: `from` `always` for a rule in force since always (imported), `to` `''` for no end. */
export function periodOf(rule: DpMasterRule): { from: string; to: string } {
  const from = dayOf(rule.fromDate)
  const to = dayOf(rule.toDate)
  return { from: from === '' || from <= '1900-01-01' ? 'always' : from, to: to.startsWith('9999-') ? '' : to }
}

/** The local wall-clock day of a moment, `yyyy-MM-dd` (the estate keeps one local clock; never UTC). */
export function localDay(at: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`
}
