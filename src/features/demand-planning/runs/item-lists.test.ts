/**
 * oms 1032 (BackOffice spec 4715 / 4729, 4730): a store's or a cluster's item list. A change is a change request; one that
 * would change nothing (adding an item already in the list, removing one not in it) is refused before it is sent.
 */
import { describe, expect, it } from 'vitest'
import type { DpListException, DpListItem, DpMasterRule } from '@/core/models/demand-planning-masters'
import { checkListChange, endProposal, itemListsHref, itemListsQuery, listProposal, localDay, periodOf, type ListChange } from './item-lists'

const rule = (over: Partial<DpMasterRule>): DpMasterRule => ({
  ruleId: 'R1',
  kind: 'List',
  storeScope: 'store',
  storeKey: 'S001',
  itemScope: 'item',
  itemKey: '1001',
  fromDate: '2026-12-01T00:00:00',
  toDate: '9999-12-31T00:00:00',
  value: 1,
  reason: 'launch',
  origin: 'request',
  createdBy: 'u',
  addedTime: '2026-12-01T00:00:00',
  rank: 0,
  requestId: 'CR1',
  ...over,
})

const item = (over: Partial<DpListItem>): DpListItem => ({
  item: '1001',
  category: 'C1',
  grade: 2,
  cluster: 3,
  inMatrix: true,
  inList: true,
  source: 'matrix',
  exception: null,
  ...over,
})

const change = (over: Partial<ListChange>): ListChange => ({
  place: { scope: 'store', key: 'S001' },
  action: 'add',
  item: '2002',
  from: '2026-12-05',
  to: '',
  reason: 'new line',
  ...over,
})

describe('the address', () => {
  it('a store, or a cluster, and the day round trip', () => {
    expect(itemListsHref({ place: { scope: 'store', key: 'S001' }, day: '2026-12-04' })).toBe('/demand-planning/item-lists?store=S001&day=2026-12-04')
    expect(itemListsHref({ place: { scope: 'cluster', key: '3' }, day: '' })).toBe('/demand-planning/item-lists?cluster=3')
    expect(itemListsQuery('cluster=3&day=2026-12-04')).toEqual({ place: { scope: 'cluster', key: '3' }, day: '2026-12-04' })
    expect(itemListsQuery('store=S001')).toEqual({ place: { scope: 'store', key: 'S001' }, day: '' })
    expect(itemListsQuery('')).toEqual({ place: { scope: 'store', key: '' }, day: '' })
  })
})

describe('the change request an add or a remove sends', () => {
  it('adding an item to a store: one List rule, value 1, no end', () => {
    expect(listProposal(change({}))).toEqual({
      action: 'add',
      reason: 'new line',
      rules: [{ kind: 'List', storeScope: 'store', storeKey: 'S001', itemScope: 'item', itemKey: '2002', fromDate: '2026-12-05', value: 1 }],
    })
  })

  it('removing an item from a cluster until a day: value 0, with its end, trimmed', () => {
    expect(listProposal(change({ place: { scope: 'cluster', key: '4' }, action: 'remove', item: ' 2002 ', to: '2027-01-31', reason: ' slow ' }))).toEqual({
      action: 'add',
      reason: 'slow',
      rules: [
        { kind: 'List', storeScope: 'cluster', storeKey: '4', itemScope: 'item', itemKey: '2002', fromDate: '2026-12-05', toDate: '2027-01-31', value: 0 },
      ],
    })
  })

  it('ending an exception names it and the day it ends', () => {
    expect(endProposal(rule({ ruleId: 'R9' }), '2026-12-10', ' done ')).toEqual({ action: 'end', reason: 'done', rules: [], targetRuleId: 'R9', endDate: '2026-12-10' })
  })
})

describe('refused before it is sent', () => {
  const store = { list: [item({ item: '1001' }), item({ item: '1002', inList: false, inMatrix: true, source: 'removed', exception: rule({ itemKey: '1002', value: 0 }) })], exceptions: [] }

  it('an item already in the store list cannot be added', () => {
    expect(checkListChange(change({ item: '1001' }), store)).toBe('alreadyIn')
    expect(checkListChange(change({ item: '2002' }), store)).toBeNull()
    // removed by an exception: it is not in the list, so adding it back is a change
    expect(checkListChange(change({ item: '1002' }), store)).toBeNull()
  })

  it('an item not in the store list cannot be removed', () => {
    expect(checkListChange(change({ action: 'remove', item: '2002' }), store)).toBe('notIn')
    expect(checkListChange(change({ action: 'remove', item: '1002' }), store)).toBe('notIn')
    expect(checkListChange(change({ action: 'remove', item: '1001' }), store)).toBeNull()
  })

  it('a cluster: the same exception in force for the item is refused', () => {
    const added: DpListException = { rule: rule({ storeScope: 'cluster', storeKey: '4', itemKey: '3003', value: 1 }), added: true, inForce: true }
    const later: DpListException = { rule: rule({ storeScope: 'cluster', storeKey: '4', itemKey: '4004', value: 0 }), added: false, inForce: false }
    const cluster = { list: null, exceptions: [added, later] }
    const c = (over: Partial<ListChange>) => change({ place: { scope: 'cluster', key: '4' }, ...over })
    expect(checkListChange(c({ item: '3003' }), cluster)).toBe('alreadyIn')
    expect(checkListChange(c({ action: 'remove', item: '3003' }), cluster)).toBeNull()
    expect(checkListChange(c({ action: 'remove', item: '4004' }), cluster)).toBeNull()
    expect(checkListChange(c({ item: '5005' }), cluster)).toBeNull()
  })

  it('the item, the start, a period that ends after it starts, and a reason are needed', () => {
    expect(checkListChange(change({ item: ' ' }), store)).toBe('item')
    expect(checkListChange(change({ from: '' }), store)).toBe('from')
    expect(checkListChange(change({ to: '2026-12-04' }), store)).toBe('period')
    expect(checkListChange(change({ reason: '  ' }), store)).toBe('reason')
    expect(checkListChange(change({ to: '2026-12-05' }), store)).toBeNull()
  })

  it('no place picked: refused', () => {
    expect(checkListChange(change({ place: { scope: 'store', key: '' } }), store)).toBe('place')
  })
})

describe('the rule an added or removed item shows', () => {
  it('its period: since always for an imported start, no end for the open end', () => {
    expect(periodOf(rule({ fromDate: '1900-01-01T00:00:00', toDate: '9999-12-31T00:00:00' }))).toEqual({ from: 'always', to: '' })
    expect(periodOf(rule({ fromDate: '2026-12-01T00:00:00', toDate: '2027-01-31T00:00:00' }))).toEqual({ from: '2026-12-01', to: '2027-01-31' })
  })

  it("today is the local wall-clock day, never UTC's", () => {
    expect(localDay(new Date(2026, 11, 5, 0, 30))).toBe('2026-12-05')
    expect(localDay(new Date(2026, 0, 9, 23, 59))).toBe('2026-01-09')
  })
})
