/**
 * oms 1034 (BackOffice 4732 / 4733): a run on the new masters beside the old — the masters mode as the page says it, when the
 * section is drawn, which run of the warehouse it reads, the rows as filtered (on screen and in the export), and a
 * difference's change request (the row's own `requestId`, BackOffice review fix 6).
 */
import { describe, expect, it } from 'vitest'
import type { MasterDifference, MasterDifferenceView, Run } from '@/core/models/demand-planning'
import { sectionOf, differenceSheet, differenceRequest, filterDifferences, ruleLabel, mastersModeOf, runsOf, sectionShown, type DifferenceFilter } from './master-differences'

const row = (over: Partial<MasterDifference> = {}): MasterDifference => ({
  store: 'A003',
  item: '100200',
  description: 'Panadol 500',
  desktopQty: 12,
  mastersQty: 0,
  ruleId: '01RULE',
  requestId: '',
  ruleKind: 'Block',
  note: '',
  onExcludedList: false,
  stockAtWarehouse: 0,
  ...over,
})

const view = (over: Partial<MasterDifferenceView> = {}): MasterDifferenceView => ({
  runId: '01RUN',
  day: '2026-12-04T00:00:00',
  warehouse: 'DR01',
  mode: 'Shadow',
  total: 1,
  failedStores: 0,
  page: 1,
  pageSize: 1000,
  rows: [row()],
  ...over,
})

describe('mastersModeOf', () => {
  it('says Shadow as trial, On as on, and anything else as off', () => {
    expect(mastersModeOf('Shadow')).toBe('trial')
    expect(mastersModeOf('On')).toBe('on')
    expect(mastersModeOf('Off')).toBe('off')
    expect(mastersModeOf('shadow')).toBe('off')
    expect(mastersModeOf('')).toBe('off')
    expect(mastersModeOf(undefined)).toBe('off')
  })
})

describe('sectionShown', () => {
  it('is drawn for a run in trial or on', () => {
    expect(sectionShown(view({ mode: 'Shadow' }))).toBe(true)
    expect(sectionShown(view({ mode: 'On' }))).toBe(true)
  })

  it('is not drawn with masters off for the warehouse, nor when the server has no masters (no view)', () => {
    expect(sectionShown(view({ mode: 'Off' }))).toBe(false)
    expect(sectionShown(null)).toBe(false)
  })
})

const run = (over: Partial<Run> = {}): Run => ({
  runId: '01RUN',
  day: '2026-12-04',
  orderKind: 'regular',
  warehouse: 'DR01',
  storageLocation: '1000',
  orderNumber: '1',
  startedBy: 'ali',
  status: 'done',
  addedTime: '2026-12-04T06:00:00',
  finishedTime: '2026-12-04T06:30:00',
  storeCount: 2,
  waiting: 0,
  running: 0,
  done: 2,
  failed: 0,
  lines: 10,
  mastersMode: 'Shadow',
  stores: [],
  ...over,
})

describe('sectionOf', () => {
  it('hidden with masters off; one line when nothing differs; else the rows', () => {
    expect(sectionOf(view({ mode: 'Off' }))).toBe('hidden')
    expect(sectionOf(null)).toBe('hidden')
    expect(sectionOf(view({ total: 0, rows: [] }))).toBe('none')
    expect(sectionOf(view({ mode: 'On', total: 1 }))).toBe('rows')
  })
})

describe('runsOf', () => {
  const day = [
    run({ runId: 'R4', warehouse: 'DR02' }),
    run({ runId: 'R3', orderKind: 'direct', warehouse: '' }),
    run({ runId: 'R2' }),
    run({ runId: 'R1' }),
  ]

  it("keeps the warehouse's regular runs, newest first as the server sends them", () => {
    expect(runsOf(day, 'DR01', '').runs.map((r) => r.runId)).toEqual(['R2', 'R1'])
  })

  it('reads the run picked; else the released run the comparison names; else the newest', () => {
    expect(runsOf(day, 'DR01', 'R1').chosen).toBe('R1')
    expect(runsOf(day, 'DR01', '', 'R1').chosen).toBe('R1')
    expect(runsOf(day, 'DR01', '').chosen).toBe('R2')
    expect(runsOf(day, 'DR01', 'R4', 'R9').chosen).toBe('R2')
  })

  it('has none when the warehouse ran nothing that day', () => {
    expect(runsOf(day, 'C100', '')).toEqual({ runs: [], chosen: '' })
  })
})

describe('filterDifferences', () => {
  const rows = [
    row({ store: 'F001', item: '', ruleId: '', ruleKind: 'failed', note: 'rules unreadable' }),
    row({ store: 'A003', item: '1', ruleKind: 'CoverDays' }),
    row({ store: 'A003', item: '2', ruleKind: 'Uplift', onExcludedList: true, stockAtWarehouse: 40 }),
    row({ store: 'A004', item: '3', ruleId: '', ruleKind: 'excluded-list', desktopQty: 6, mastersQty: 6, stockAtWarehouse: 0 }),
    row({ store: 'B010', item: '4', ruleKind: 'List' }),
  ]
  const items = (filter: DifferenceFilter) => filterDifferences(rows, filter).map((r) => `${r.store}/${r.item}`)

  it('keeps every row with no filter', () => {
    expect(items({ store: '', show: 'all' })).toEqual(['F001/', 'A003/1', 'A003/2', 'A004/3', 'B010/4'])
  })

  it('by store: the code or its start, any case, spaces ignored', () => {
    expect(items({ store: ' a003 ', show: 'all' })).toEqual(['A003/1', 'A003/2'])
    expect(items({ store: 'a00', show: 'all' })).toEqual(['A003/1', 'A003/2', 'A004/3'])
  })

  it("by what: a rule's differences, the lines the excluded list would remove, or the stores that failed", () => {
    expect(items({ store: '', show: 'rule' })).toEqual(['A003/1', 'A003/2', 'B010/4'])
    expect(items({ store: '', show: 'excludedList' })).toEqual(['A003/2', 'A004/3'])
    expect(items({ store: '', show: 'failed' })).toEqual(['F001/'])
  })

  it('both at once', () => {
    expect(items({ store: 'A003', show: 'excludedList' })).toEqual(['A003/2'])
  })
})

describe('differenceSheet', () => {
  const rows = [
    row({ store: 'A003', item: '1', ruleKind: 'CoverDays', desktopQty: 12, mastersQty: 18, note: '' }),
    row({ store: 'A004', item: '3', ruleId: '', ruleKind: 'excluded-list', desktopQty: 6, mastersQty: 6, onExcludedList: true, stockAtWarehouse: 0 }),
  ]
  const labels = {
    header: ['Store', 'Item', 'Description', 'Desktop', 'Masters', 'Rule', 'Rule id', 'Excluded list', 'Stock', 'Note'],
    kind: (r: MasterDifference) => `<${r.ruleKind}>`,
    yes: 'Yes',
    no: '',
  }

  it('writes the rows as filtered, the quantities and the stock as numbers', () => {
    const sheet = differenceSheet('Differences', rows, { store: 'A004', show: 'all' }, labels)
    expect(sheet.name).toBe('Differences')
    expect(sheet.data).toHaveLength(2)
    const cell = (c: unknown) => c as { value: unknown; type?: unknown }
    expect(sheet.data[0].map((c) => cell(c).value)).toEqual(labels.header)
    expect(sheet.data[1].map((c) => cell(c).value)).toEqual(['A004', '3', 'Panadol 500', 6, 6, '<excluded-list>', '', 'Yes', 0, ''])
    expect(cell(sheet.data[1][3]).type).toBe(Number)
    expect(cell(sheet.data[1][0]).type).toBe(String)
  })

  it('a header alone when nothing is left', () => {
    expect(differenceSheet('D', rows, { store: 'Z', show: 'all' }, labels).data).toHaveLength(1)
  })
})

describe('differenceRequest — a difference links its rule’s change request off the row itself', () => {
  it('a rule with a request: its number, whatever its kind (a cluster exception and an uplift that did not win included)', () => {
    expect(differenceRequest(row({ ruleKind: 'CoverDays', ruleId: 'R1', requestId: 'Q1' }))).toEqual({ state: 'request', requestId: 'Q1' })
    expect(differenceRequest(row({ ruleKind: 'List', ruleId: 'R5', requestId: 'Q5' }))).toEqual({ state: 'request', requestId: 'Q5' })
    expect(differenceRequest(row({ ruleKind: 'Uplift', ruleId: 'R4', requestId: 'Q4' }))).toEqual({ state: 'request', requestId: 'Q4' })
  })

  it('a rule with no request is an imported one', () => {
    expect(differenceRequest(row({ ruleKind: 'Block', ruleId: 'R3', requestId: '' }))).toEqual({ state: 'imported' })
  })

  it('no rule, no request: the matrix decided, the store failed, the excluded list', () => {
    expect(differenceRequest(row({ ruleKind: 'List', ruleId: '' }))).toBeNull()
    expect(differenceRequest(row({ ruleKind: 'failed', ruleId: '' }))).toBeNull()
    expect(differenceRequest(row({ ruleKind: 'excluded-list', ruleId: '' }))).toBeNull()
  })

  it('a server before the field: no requestId is read as none, never a crash', () => {
    const old = { ...row({ ruleId: 'R7' }) } as Partial<MasterDifference>
    delete old.requestId
    expect(differenceRequest(old as MasterDifference)).toEqual({ state: 'imported' })
  })
})

describe('ruleLabel', () => {
  it("names a rule by its kind; a list difference with no exception is the matrix's", () => {
    expect(ruleLabel(row({ ruleKind: 'CoverDays' }))).toBe('CoverDays')
    expect(ruleLabel(row({ ruleKind: 'Block' }))).toBe('Block')
    expect(ruleLabel(row({ ruleKind: 'List', ruleId: 'R1' }))).toBe('List')
    expect(ruleLabel(row({ ruleKind: 'List', ruleId: '' }))).toBe('matrix')
    expect(ruleLabel(row({ ruleKind: 'failed', ruleId: '' }))).toBe('failed')
    expect(ruleLabel(row({ ruleKind: 'excluded-list', ruleId: '' }))).toBe('excluded-list')
  })

  it('a kind this page does not know, or none, reads as no rule', () => {
    expect(ruleLabel(row({ ruleKind: '' }))).toBe('none')
    expect(ruleLabel(row({ ruleKind: 'ActivityCap' }))).toBe('none')
  })
})
