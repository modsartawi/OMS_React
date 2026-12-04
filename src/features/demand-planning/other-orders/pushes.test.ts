/**
 * oms 1036 — the Pushes page's rules (BackOffice 4740 / 4741 / 4744): the preview's totals are summed from the very rows the
 * table shows, the guards turned off are named for the approver, the form builds the request the doors take, an upload's
 * refusal names its rows, and the author never approves their own plan.
 */
import { describe, expect, it } from 'vitest'
import { ApiError } from '@/core/api'
import type { PushCheck, PushResolution } from '@/core/models/demand-planning-pushes'
import {
  emptyForm,
  formBlock,
  guardsOffOf,
  parseRuleItems,
  parseShelfMax,
  planActions,
  planBody,
  previewRows,
  previewTotals,
  pushRefusal,
  pushRefusalKey,
  rowResult,
  sharePercent,
  stockAgainst,
  uploadProblems,
} from './pushes'

const check = (over: Partial<PushCheck>): PushCheck => ({
  store: 'S001',
  item: '108810',
  plannedQty: 24,
  stock: 0,
  onTheWay: 0,
  averageSale: 1,
  daysOfCover: 0,
  shelfMax: 0,
  qty: 24,
  outcome: 'Sent',
  reason: '',
  checkedTime: '2026-12-04T10:00:00',
  ...over,
})

const resolution = (checks: PushCheck[], over: Partial<PushResolution> = {}): PushResolution => ({
  lines: checks.map((c) => ({ store: c.store, item: c.item, qty: c.plannedQty })),
  storeCount: 99,
  itemCount: 99,
  units: 9999,
  matrixNight: '2026-12-03T00:00:00',
  guards: { skipBlocked: true, skipAboveCover: true, coverCeilingDays: 30, shelfMaximum: true },
  checks,
  priority: null,
  warehouseStock: null,
  ...over,
})

describe('the preview: the totals equal the rows under them', () => {
  const rows = previewRows(
    resolution([
      check({ store: 'S001' }),
      check({ store: 'S001', item: '108811', qty: 12, plannedQty: 12 }),
      check({ store: 'S002', qty: 0, outcome: 'Skipped', reason: 'PushCoverAboveCeiling', daysOfCover: 44 }),
      check({ store: 'S003', qty: 0, outcome: 'Skipped', reason: 'PushBlocked' }),
      check({ store: 'S003', item: '108811', qty: 0, plannedQty: 12, outcome: 'Skipped', reason: 'PushBlocked' }),
      check({ store: 'S004', qty: 10, outcome: 'SentDifferentQuantity', reason: 'PushShelfMaximum', shelfMax: 20 }),
    ]),
  )

  it('one row per store and item, as the guards saw it', () => {
    expect(rows).toHaveLength(6)
  })

  it('🚩 stores in the plan, stores that get it, stores skipped, units — from the rows, never from the server’s own counts', () => {
    expect(previewTotals(rows)).toEqual({ stores: 4, getting: 2, skipped: 2, reduced: 1, units: 46, planned: 120 })
  })

  it('a store that gets one item and is skipped for another gets it', () => {
    const t = previewTotals(previewRows(resolution([check({ store: 'S9' }), check({ store: 'S9', item: '2', qty: 0, outcome: 'Skipped', reason: 'PushBlocked' })])))
    expect([t.getting, t.skipped]).toEqual([1, 0])
  })

  it('a server before 4741 (no checks): every line is sent as planned', () => {
    const r = previewRows({ ...resolution([]), lines: [{ store: 'S1', item: '1', qty: 5 }], checks: undefined as unknown as PushCheck[] })
    expect(r).toEqual([expect.objectContaining({ store: 'S1', item: '1', plannedQty: 5, qty: 5, outcome: 'Sent', reason: '', daysOfCover: null })])
    expect(previewTotals(r)).toEqual({ stores: 1, getting: 1, skipped: 0, reduced: 0, units: 5, planned: 5 })
  })

  it('each row’s result: gets it, reduced (and why), skipped (and why)', () => {
    expect(rowResult(check({}))).toEqual({ kind: 'sent', reason: '' })
    expect(rowResult(check({ outcome: 'SentDifferentQuantity', reason: 'PushShelfMaximum' }))).toEqual({ kind: 'reduced', reason: 'PushShelfMaximum' })
    expect(rowResult(check({ outcome: 'Skipped', reason: 'PushBlocked' }))).toEqual({ kind: 'skipped', reason: 'PushBlocked' })
  })
})

describe('units against the warehouse’s stock', () => {
  // Worked by hand: 108810 sends 24 + 0 + 10 = 34 against 30 at the warehouse (short by 4); 108811 sends 12 + 12 = 24 with
  // the warehouse's stock not read (null); 108812 sends 5 against 100.
  const rows = [
    check({ store: 'S1', item: '108810', qty: 24 }),
    check({ store: 'S2', item: '108810', qty: 0, outcome: 'Skipped', reason: 'PushBlocked' }),
    check({ store: 'S3', item: '108810', qty: 10, outcome: 'SentDifferentQuantity' }),
    check({ store: 'S1', item: '108811', qty: 12 }),
    check({ store: 'S2', item: '108811', qty: 12 }),
    check({ store: 'S1', item: '0108812', qty: 5 }),
  ]

  it('🚩 each item’s units to send beside the warehouse’s stock, short where they pass it', () => {
    expect(
      stockAgainst(rows, [
        { item: '108810', stock: 30 },
        { item: '108811', stock: null },
        { item: '108812', stock: 100 },
      ]),
    ).toEqual([
      { item: '108810', units: 34, stock: 30, short: 4 },
      { item: '108811', units: 24, stock: null, short: 0 },
      { item: '0108812', units: 5, stock: 100, short: 0 },
    ])
  })

  it('a server that sends no stock: nothing to compare (the page compares with the units planned, as before)', () => {
    expect(stockAgainst(rows, null)).toBeNull()
  })

  it('an item the server sent no stock for reads as not known', () => {
    expect(stockAgainst([check({ item: '9' , qty: 3 })], [])).toEqual([{ item: '9', units: 3, stock: null, short: 0 }])
  })
})

describe('the guards', () => {
  it('🚩 a guard turned off is named; all on names none; a plan before 4741 names none', () => {
    expect(guardsOffOf({ skipBlocked: true, skipAboveCover: true, coverCeilingDays: 30, shelfMaximum: true })).toEqual([])
    expect(guardsOffOf({ skipBlocked: false, skipAboveCover: true, coverCeilingDays: 30, shelfMaximum: false })).toEqual(['Blocked', 'Shelf'])
    expect(guardsOffOf(null)).toEqual([])
  })
})

describe('the form', () => {
  const lines = { ...emptyForm(), name: ' Sunscreen launch ', warehouse: 'c200', reason: 'Launch', basis: 'Lines' as const, linesText: 's001\t108810\t24\nS002 108811 12' }

  it('typed lines: the request the doors take, the guards on with a ceiling of 30', () => {
    expect(formBlock(lines)).toBeNull()
    expect(planBody(lines)).toEqual({
      name: 'Sunscreen launch',
      warehouse: 'C200',
      storageLocation: '',
      reason: 'Launch',
      basis: 'Lines',
      lines: [
        { store: 'S001', item: '108810', qty: 24 },
        { store: 'S002', item: '108811', qty: 12 },
      ],
      rule: null,
      guards: { skipBlocked: true, skipAboveCover: true, coverCeilingDays: 30, shelfMaximum: true },
      shelfMaximums: [],
    })
  })

  it('a rule: clusters, regions, stores, ranged only, items in packs', () => {
    const rule = {
      ...emptyForm(),
      name: 'Launch',
      warehouse: 'C200',
      basis: 'Rule' as const,
      ruleItemsText: '108810 2\n108811 1',
      ruleUnit: 'packs' as const,
      clusters: [3, 1],
      regions: ['East'],
      storesText: 's001, s002',
    }
    expect(formBlock(rule)).toBeNull()
    expect(planBody(rule).rule).toEqual({
      clusters: [1, 3],
      regions: ['East'],
      stores: ['S001', 'S002'],
      storeListId: '',
      rangedOnly: true,
      items: [
        { item: '108810', qty: 0, packs: 2 },
        { item: '108811', qty: 0, packs: 1 },
      ],
    })
    expect(planBody(rule).lines).toEqual([])
  })

  it('an upload: the file’s lines, basis Upload', () => {
    const up = { ...emptyForm(), name: 'x', warehouse: 'C200', basis: 'Upload' as const, uploaded: [{ store: 'S1', item: '1', qty: 2 }] }
    expect(formBlock(up)).toBeNull()
    expect(planBody(up)).toMatchObject({ basis: 'Upload', lines: [{ store: 'S1', item: '1', qty: 2 }], rule: null })
    expect(formBlock({ ...up, uploaded: null })).toBe('upload')
  })

  it('a guard off, the ceiling and shelf maximums travel', () => {
    const f = { ...lines, skipAboveCover: false, ceilingText: '45', shelfText: '108810 30\n108811 0' }
    expect(planBody(f).guards).toEqual({ skipBlocked: true, skipAboveCover: false, coverCeilingDays: 45, shelfMaximum: true })
    expect(planBody(f).shelfMaximums).toEqual([{ item: '108810', qty: 30 }])
  })

  it.each([
    [{ name: ' ' }, 'name'],
    [{ name: 'x'.repeat(101) }, 'nameTooLong'],
    [{ warehouse: '' }, 'warehouse'],
    [{ linesText: '' }, 'lines'],
    [{ linesText: 'S1 1 x' }, 'bad'],
    [{ linesText: 'S1 1 2\ns1 01 3' }, 'duplicate'],
    [{ ceilingText: '0' }, 'ceiling'],
    [{ ceilingText: '3651' }, 'ceiling'],
    [{ ceilingText: '2.5' }, 'ceiling'],
    [{ shelfText: '108810 -1' }, 'shelf'],
    [{ basis: 'Rule', ruleItemsText: '108810 2' }, 'ruleStores'],
    [{ basis: 'Rule', clusters: [1], ruleItemsText: '' }, 'ruleItems'],
    [{ basis: 'Rule', clusters: [1], ruleItemsText: '108810 two' }, 'ruleItems'],
  ] as const)('%o blocks with %s', (over, block) => {
    expect(formBlock({ ...lines, ...over } as typeof lines)).toBe(block)
  })

  it('🚩 a guard turned off never blocks the form with a field the planner cannot see', () => {
    // The ceiling box is disabled with Cover off, the shelf box hidden with Shelf off.
    const f = { ...lines, skipAboveCover: false, ceilingText: 'abc', shelfMaximum: false, shelfText: 'abc' }
    expect(formBlock(f)).toBeNull()
    expect(planBody(f).guards?.coverCeilingDays).toBe(30)
    expect(planBody(f).shelfMaximums).toEqual([])
    // On again, the same text blocks.
    expect(formBlock({ ...f, skipAboveCover: true })).toBe('ceiling')
    expect(formBlock({ ...f, shelfMaximum: true })).toBe('shelf')
  })

  it('an empty ceiling is the default 30', () => {
    expect(planBody({ ...lines, ceilingText: '' }).guards?.coverCeilingDays).toBe(30)
  })

  it('rule items and shelf maximums: one per line, item then a whole number; a repeat or a bad row is named', () => {
    expect(parseRuleItems('108810 2\n\n108811\t3')).toEqual({ items: [{ item: '108810', n: 2 }, { item: '108811', n: 3 }], bad: [] })
    expect(parseRuleItems('108810 2\n0108810 4\nx')).toEqual({ items: [{ item: '108810', n: 2 }], bad: [2, 3] })
    expect(parseShelfMax('108810 30\n108811 0')).toEqual({ items: [{ item: '108810', qty: 30 }], bad: [] })
    expect(parseShelfMax('108810 -2').bad).toEqual([1])
  })
})

describe('who may do what', () => {
  const grants = { canPlan: true, canApprove: true }
  it('🚩 the author never approves their own plan; another approver does, on a draft', () => {
    expect(planActions({ state: 'Draft', author: 'Ali' }, 'ali', grants).approve).toBe(false)
    expect(planActions({ state: 'Draft', author: 'Ali' }, 'sara', grants).approve).toBe(true)
    expect(planActions({ state: 'Draft', author: 'Ali' }, 'sara', { canPlan: true, canApprove: false }).approve).toBe(false)
    expect(planActions({ state: 'Approved', author: 'Ali' }, 'sara', grants).approve).toBe(false)
  })
  it('a draft is changed; a draft or approved plan is cancelled; a drawn one is read only', () => {
    expect(planActions({ state: 'Draft', author: 'a' }, 'a', grants)).toEqual({ approve: false, edit: true, cancel: true })
    expect(planActions({ state: 'Approved', author: 'a' }, 'a', grants)).toEqual({ approve: false, edit: false, cancel: true })
    expect(planActions({ state: 'Drawn', author: 'a' }, 'b', grants)).toEqual({ approve: false, edit: false, cancel: false })
    expect(planActions({ state: 'Draft', author: 'a' }, 'b', { canPlan: false, canApprove: false })).toEqual({ approve: false, edit: false, cancel: false })
  })
})

describe('refusals', () => {
  const refused = (code: string, data: unknown = null) =>
    new ApiError('business', `refused ${code}`, 400, [{ errorCode: code, errorMessage: `refused ${code}` } as never], data)

  it('🚩 an upload with unknown stores or items names its rows', () => {
    const err = refused('DP-PUSH-UPLOAD', {
      code: 'DP-PUSH-UPLOAD',
      rows: [
        { row: 3, field: 'store', value: 'X99', message: 'Unknown store' },
        { row: 7, field: 'item', value: '42', message: 'Unknown item' },
      ],
    })
    expect(uploadProblems(err)).toEqual([
      { row: 3, field: 'store', value: 'X99', message: 'Unknown store' },
      { row: 7, field: 'item', value: '42', message: 'Unknown item' },
    ])
    expect(uploadProblems(refused('DP-PUSH-NAME'))).toEqual([])
    expect(uploadProblems(new Error('x'))).toEqual([])
  })

  it('a code the page words itself, else the server’s sentence', () => {
    expect(pushRefusalKey(refused('DP-PUSH-SAP'))).toBe('push.refusal.DP-PUSH-SAP')
    expect(pushRefusalKey(refused('DP-XO-OWN-APPROVAL'))).toBe('push.refusal.DP-XO-OWN-APPROVAL')
    expect(pushRefusalKey(refused('SOMETHING-ELSE'))).toBeNull()
  })

  it('🚩 a refusal naming the bad stores, items or lines keeps the server’s list beside the page’s own words', () => {
    const said = (code: string, message: string) =>
      new ApiError('business', message, 400, [{ errorCode: code, errorMessage: message } as never], { code })
    expect(pushRefusal(said('DP-XO-STORE', 'Unknown store(s): X123, X124'))).toEqual({
      key: 'push.refusal.DP-XO-STORE',
      detail: 'Unknown store(s): X123, X124',
    })
    expect(pushRefusal(said('DP-XO-ITEM', 'Unknown item(s): 42'))).toEqual({ key: 'push.refusal.DP-XO-ITEM', detail: 'Unknown item(s): 42' })
    expect(pushRefusal(said('DP-XO-LINE', 'Line 7: give a store and an item.'))).toEqual({
      key: 'push.refusal.DP-XO-LINE',
      detail: 'Line 7: give a store and an item.',
    })
    // A code whose sentence carries no data: the page's words alone.
    expect(pushRefusal(said('DP-PUSH-SAP', 'SAP could not be read.'))).toEqual({ key: 'push.refusal.DP-PUSH-SAP', detail: '' })
    // A code the page does not word: the server's sentence alone.
    expect(pushRefusal(said('SOMETHING-ELSE', 'Something.'))).toEqual({ key: null, detail: 'Something.' })
  })
})

describe('the measure', () => {
  it('a share as a whole percent', () => {
    expect(sharePercent(0.7149)).toBe('71')
    expect(sharePercent(1)).toBe('100')
    expect(sharePercent(0)).toBe('0')
  })
})
