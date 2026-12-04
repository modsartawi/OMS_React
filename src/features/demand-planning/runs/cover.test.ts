/**
 * oms 1032 (BackOffice spec 4715 / 4726, 4730): the cover settings of one store and item — each with the rule that set it,
 * its scope and its rank — and a changed value proposed as a change request.
 */
import { describe, expect, it } from 'vitest'
import type { DpListedRule } from '@/core/models/demand-planning-masters'
import type { DpRule, DpWhyView } from '@/core/models/demand-planning-why'
import {
  checkSetting,
  coverHref,
  coverQuery,
  coverRows,
  mostSpecificFirst,
  outranks,
  rankOf,
  rulesListError,
  rulesListQuery,
  rulesListRows,
  rulesListSearch,
  rulesParams,
  scopeChoices,
  settingProposal,
  type SettingChange,
} from './cover'

const rule = (over: Partial<DpRule>): DpRule => ({
  ruleId: 'R1',
  kind: 'CoverDays',
  storeScope: 'store',
  storeKey: 'S001',
  itemScope: 'all',
  itemKey: '',
  fromDate: '1900-01-01T00:00:00',
  toDate: '9999-12-31T00:00:00',
  value: 14,
  reason: '',
  origin: 'imported',
  createdBy: 'import',
  addedTime: '2026-12-03T00:00:00',
  rank: 3,
  requestId: '',
  ...over,
})

const view = (over: Partial<DpWhyView> = {}): DpWhyView => ({
  store: 'S001',
  item: '1001',
  day: '2026-12-04T00:00:00',
  category: 'C10',
  supplier: 'V7',
  cluster: 4,
  warehouses: ['W1', 'W2'],
  settings: [
    { kind: 'CoverDays', value: 14, rule: rule({}) },
    { kind: 'MinCover', value: null, rule: null },
    { kind: 'LeadTime', value: 2, rule: rule({ ruleId: 'R2', kind: 'LeadTime', value: 2 }) },
    { kind: 'SafetyDays', value: 1, rule: rule({ ruleId: 'R3', kind: 'SafetyDays', value: 1 }) },
    { kind: 'PackSize', value: 6, rule: rule({ ruleId: 'R4', kind: 'PackSize', storeScope: 'all', storeKey: '', itemScope: 'item', itemKey: '1001', value: 6, rank: 12 }) },
    { kind: 'Rounding', value: 1, rule: rule({ ruleId: 'R5', kind: 'Rounding', storeScope: 'all', storeKey: '', itemScope: 'item', itemKey: '1001', value: 1, rank: 12 }) },
    { kind: 'ZeroStockRounding', value: 1, rule: null },
    { kind: 'HistoryDays', value: 28, rule: null },
    { kind: 'HistoryDaysLastYear', value: 0, rule: null },
  ],
  lastLine: null,
  block: null,
  uplift: null,
  noLineReason: '',
  ...over,
})

const change = (over: Partial<SettingChange>): SettingChange => ({
  kind: 'CoverDays',
  scope: { storeScope: 'store', storeKey: 'S001', itemScope: 'item', itemKey: '1001' },
  value: '21',
  from: '2026-12-05',
  to: '',
  reason: 'season',
  ...over,
})

describe('the address', () => {
  it('store, item and day round trip', () => {
    expect(coverHref({ store: 'S001', item: '1001', day: '' })).toBe('/demand-planning/cover?store=S001&item=1001')
    expect(coverQuery('store=S001&item=1001&day=2026-12-04')).toEqual({ store: 'S001', item: '1001', day: '2026-12-04' })
    expect(coverQuery('')).toEqual({ store: '', item: '', day: '' })
  })
})

describe('the settings', () => {
  it('the six cover settings, in the ticket order, each with its rule', () => {
    expect(coverRows(view()).map((r) => [r.kind, r.value, r.rule?.ruleId ?? null])).toEqual([
      ['CoverDays', 14, 'R1'],
      ['MinCover', null, null],
      ['LeadTime', 2, 'R2'],
      ['SafetyDays', 1, 'R3'],
      ['PackSize', 6, 'R4'],
      ['Rounding', 1, 'R5'],
    ])
  })

  it('the rank of a scope: store before cluster before warehouse before all, then item, category, supplier, all', () => {
    expect(rankOf('store', 'item')).toBe(0)
    expect(rankOf('store', 'category')).toBe(1)
    expect(rankOf('cluster', 'item')).toBe(4)
    expect(rankOf('cluster', 'category')).toBe(5)
    expect(rankOf('all', 'item')).toBe(12)
    expect(rankOf('all', 'all')).toBe(15)
  })

  it('the places a new value can be set at, most specific first, from what the server knows of the store and item', () => {
    expect(scopeChoices(view())).toEqual({
      store: [
        { scope: 'store', key: 'S001' },
        { scope: 'cluster', key: '4' },
        { scope: 'warehouse', key: 'W1' },
        { scope: 'warehouse', key: 'W2' },
        { scope: 'all', key: '' },
      ],
      item: [
        { scope: 'item', key: '1001' },
        { scope: 'category', key: 'C10' },
        { scope: 'supplier', key: 'V7' },
        { scope: 'all', key: '' },
      ],
    })
    // unknown cluster, category and supplier: not offered
    const bare = scopeChoices(view({ cluster: null, category: '', supplier: '', warehouses: [] }))
    expect(bare.store.map((s) => s.scope)).toEqual(['store', 'all'])
    expect(bare.item.map((s) => s.scope)).toEqual(['item', 'all'])
  })
})

describe('whether the new value would be the one in force', () => {
  it('a more specific place wins, a less specific one loses, none wins over nothing', () => {
    const current = rule({ rank: 3 }) // store, all items
    expect(outranks(change({}).scope, '2026-12-05', current)).toBe('wins')
    expect(outranks({ storeScope: 'cluster', storeKey: '4', itemScope: 'item', itemKey: '1001' }, '2026-12-05', current)).toBe('loses')
    expect(outranks({ storeScope: 'all', storeKey: '', itemScope: 'all', itemKey: '' }, '2026-12-05', null)).toBe('wins')
  })

  it('of the same rank the later start wins', () => {
    const current = rule({ rank: 3, fromDate: '2026-12-10T00:00:00' })
    const same = { storeScope: 'store', storeKey: 'S001', itemScope: 'all', itemKey: '' }
    expect(outranks(same, '2026-12-10', current)).toBe('wins')
    expect(outranks(same, '2026-12-09', current)).toBe('loses')
  })
})

describe('the change request a changed value sends', () => {
  it('at the place of the rule in force: a change that replaces it', () => {
    const current = rule({ ruleId: 'R1' })
    const at = { storeScope: 'store', storeKey: 'S001', itemScope: 'all', itemKey: '' }
    expect(settingProposal(change({ scope: at }), current)).toEqual({
      action: 'change',
      reason: 'season',
      targetRuleId: 'R1',
      rules: [{ kind: 'CoverDays', storeScope: 'store', storeKey: 'S001', itemScope: 'all', itemKey: '', fromDate: '2026-12-05', value: 21 }],
    })
  })

  it('at another place: a new rule, with its end when one is given', () => {
    expect(settingProposal(change({ to: '2027-01-31' }), rule({}))).toEqual({
      action: 'add',
      reason: 'season',
      rules: [
        { kind: 'CoverDays', storeScope: 'store', storeKey: 'S001', itemScope: 'item', itemKey: '1001', fromDate: '2026-12-05', toDate: '2027-01-31', value: 21 },
      ],
    })
    expect(settingProposal(change({}), null).action).toBe('add')
  })
})

describe('refused before it is sent', () => {
  it('a value that is a number of zero or more, a rounding one of the seven, a start, a period and a reason', () => {
    expect(checkSetting(change({ value: '' }), null)).toBe('value')
    expect(checkSetting(change({ value: 'x' }), null)).toBe('value')
    expect(checkSetting(change({ value: '-1' }), null)).toBe('value')
    expect(checkSetting(change({ kind: 'Rounding', value: '7' }), null)).toBe('value')
    expect(checkSetting(change({ kind: 'Rounding', value: '1.5' }), null)).toBe('value')
    expect(checkSetting(change({ kind: 'Rounding', value: '6' }), null)).toBeNull()
    expect(checkSetting(change({ from: '' }), null)).toBe('from')
    expect(checkSetting(change({ to: '2026-12-01' }), null)).toBe('period')
    expect(checkSetting(change({ reason: ' ' }), null)).toBe('reason')
    expect(checkSetting(change({}), null)).toBeNull()
  })

  it('the same value at the same place as the rule in force changes nothing', () => {
    const current = rule({ value: 21 })
    const at = { storeScope: 'store', storeKey: 'S001', itemScope: 'all', itemKey: '' }
    expect(checkSetting(change({ scope: at, value: '21' }), current)).toBe('sameValue')
    expect(checkSetting(change({ value: '21' }), current)).toBeNull()
  })
})

// ---- the rules by place (`GET Masters/Rules`, the 4726 follow-up) --------------------------------------------------------

const listed = (over: Partial<DpListedRule>): DpListedRule => ({
  ...rule({}),
  requestState: '',
  inForce: true,
  wins: null,
  ...over,
})

describe('the rules list — filtered by store, cluster, category or item', () => {
  it('the filter, the setting and the page round trip through the address, beside the store and item', () => {
    const ask = { by: 'cluster' as const, key: '4', kind: 'LeadTime', page: 2 }
    expect(rulesListQuery(rulesListSearch(ask, 'store=S001&item=1001'))).toEqual(ask)
    expect(new URLSearchParams(rulesListSearch(ask, 'store=S001&item=1001')).get('store')).toBe('S001')
    expect(rulesListQuery('')).toEqual({ by: 'store', key: '', kind: '', page: 1 })
    expect(rulesListQuery('by=shelf&key=X&kind=Nope&page=0')).toEqual({ by: 'store', key: 'X', kind: '', page: 1 })
  })

  it.each([
    ['store', 'S001', { storeScope: 'store', storeKey: 'S001' }],
    ['cluster', '4', { storeScope: 'cluster', storeKey: '4' }],
    ['category', 'C10', { itemScope: 'category', itemKey: 'C10' }],
    ['item', '1001', { itemScope: 'item', itemKey: '1001' }],
  ] as const)('by %s: the rules whose own scope is that, with that key', (by, key, scope) => {
    expect(rulesParams({ by, key, kind: '', page: 1 }, '', 200)).toEqual({ ...scope, page: 1, pageSize: 200 })
  })

  it('a setting and a day narrow it; a store key is sent upper case', () => {
    expect(rulesParams({ by: 'store', key: ' s001 ', kind: 'PackSize', page: 3 }, '2026-12-04', 200)).toEqual({
      storeScope: 'store',
      storeKey: 'S001',
      kind: 'PackSize',
      day: '2026-12-04',
      page: 3,
      pageSize: 200,
    })
  })

  it('a filter needs its key; a cluster is its number', () => {
    expect(rulesListError({ by: 'store', key: ' ', kind: '', page: 1 })).toBe('key')
    expect(rulesListError({ by: 'cluster', key: 'north', kind: '', page: 1 })).toBe('cluster')
    expect(rulesListError({ by: 'cluster', key: '4', kind: '', page: 1 })).toBeNull()
  })

  it('most specific first within a setting: the lower rank, then the later start, the later added, the larger id', () => {
    const a = listed({ ruleId: 'A', kind: 'CoverDays', rank: 3 })
    const b = listed({ ruleId: 'B', kind: 'CoverDays', rank: 0 })
    const c = listed({ ruleId: 'C', kind: 'CoverDays', rank: 3, fromDate: '2026-12-01T00:00:00' })
    const d = listed({ ruleId: 'D', kind: 'CoverDays', rank: 3, fromDate: '2026-12-01T00:00:00', addedTime: '2026-12-04T00:00:00' })
    const e = listed({ ruleId: 'E', kind: 'CoverDays', rank: 3, fromDate: '2026-12-01T00:00:00', addedTime: '2026-12-04T00:00:00' })
    const lead = listed({ ruleId: 'L', kind: 'LeadTime', rank: 0 })
    expect(mostSpecificFirst([lead, a, e, c, b, d]).map((r) => r.ruleId)).toEqual(['B', 'E', 'D', 'C', 'A', 'L'])
  })

  it('a row says its scope, rank, period, state and request', () => {
    const [row] = rulesListRows([listed({ ruleId: 'R9', requestId: 'Q9', requestState: 'approved', toDate: '2027-01-31T00:00:00' })])
    expect(row).toEqual({
      id: 'R9',
      kind: 'CoverDays',
      value: 14,
      storeScope: 'store',
      storeKey: 'S001',
      itemScope: 'all',
      itemKey: '',
      rank: 3,
      from: '',
      to: '2027-01-31',
      state: 'inForce',
      requestId: 'Q9',
      origin: 'imported',
      reason: '',
    })
    expect(rulesListRows([listed({ inForce: false, requestState: 'waiting' })])[0].state).toBe('waiting')
    expect(rulesListRows([listed({ inForce: false, fromDate: '2027-01-01T00:00:00' })])[0].state).toBe('later')
  })
})
