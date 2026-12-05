/**
 * oms 1030 (BackOffice spec 4715, ticket 4726) — why this quantity. The Order page's line opens the page for its store, item
 * and run; the page reads them back off its address. Only what the server returns is drawn: a part it has not got is
 * absent, never shown as zero, and a part it does not carry at all is named as missing rather than worked out here.
 */
import { describe, expect, it } from 'vitest'
import type { DpLastLine, DpRule, DpWhySetting, DpWhyView } from '@/core/models/demand-planning-why'
import { calculationSteps, lineState, noLineReason, progressStages, settingRows, whyHref, whyQuery } from './why'

// A desktop line: no run wrote it, so the server has no run figures for it (it writes them as 0 / '').
const DESKTOP: DpLastLine = {
  day: '2026-12-03T00:00:00',
  orderNumber: '4100000123',
  stock: 18,
  days: 30,
  soldQty: 96,
  averageSale: 3.2,
  safetyDays: 2,
  minCover: 7,
  coverDays: 14,
  leadTime: 2,
  packSize: 12,
  rounding: 2,
  quantity: 24,
  runId: '',
  warehouse: '',
  reorderPoint: 0,
  fillUpLevel: 0,
  openOrderMode: '',
  openOrderQty: 0,
  desktopQty: 0,
  reducedQty: 0,
  outcome: '',
  reason: '',
  sapDocument: '',
  sapQty: 0,
  deliveryState: '',
  need: null,
  issuedQty: 0,
  receivedQty: 0,
  owedQty: 0,
  expectedStatus: '',
  expectedOn: null,
}
// The same line written by a server run counting the open orders on trial.
const RUN: DpLastLine = {
  ...DESKTOP,
  runId: '01JRUN',
  warehouse: 'C100',
  reorderPoint: 35.2,
  fillUpLevel: 57.6,
  openOrderMode: 'Shadow',
  openOrderQty: 12,
  desktopQty: 24,
  reducedQty: 12,
  need: 27.6,
}
const step = (line: DpLastLine, key: string) => calculationSteps(line).find((s) => s.key === key)

const search = (href: string) => href.slice(href.indexOf('?'))

describe('whyHref / whyQuery — the Order page line opens this page for its store, item and run', () => {
  it('the address carries the store, item, run day and run, and the page reads them back', () => {
    const href = whyHref({ store: '1204', item: '100234', day: '2026-12-04', run: '01JRUN' })
    expect(href.split('?')[0]).toBe('/demand-planning/why')
    expect(whyQuery(search(href))).toEqual({ store: '1204', item: '100234', day: '2026-12-04', run: '01JRUN' })
  })

  it('a value with a space or an ampersand survives the round trip', () => {
    const href = whyHref({ store: 'S 1', item: 'A&B', day: '2026-12-04', run: '' })
    expect(whyQuery(search(href))).toEqual({ store: 'S 1', item: 'A&B', day: '2026-12-04', run: '' })
  })

  it('a bare address reads as nothing asked yet', () => {
    expect(whyQuery('')).toEqual({ store: '', item: '', day: '', run: '' })
  })
})

describe('calculationSteps — the line, step by step, from the server’s figures only', () => {
  it('runs in the ticket’s order: average sale, uplift, cover, fill-up, stock, ordered not issued, need, pack, quantity', () => {
    expect(calculationSteps(RUN).map((s) => s.key)).toEqual([
      'averageSale',
      'uplift',
      'coverDays',
      'leadTime',
      'safetyDays',
      'minCover',
      'reorderPoint',
      'fillUpLevel',
      'stock',
      'openOrderQty',
      'need',
      'packSize',
      'rounding',
      'desktopQty',
      'reducedQty',
      'quantity',
    ])
  })

  it('the last step is the quantity the line carries', () => {
    const steps = calculationSteps(RUN)
    expect(steps.at(-1)).toEqual({ key: 'quantity', value: 24 })
  })

  it('the run’s figures are drawn for a run’s line', () => {
    expect(step(RUN, 'fillUpLevel')).toEqual({ key: 'fillUpLevel', value: 57.6 })
    expect(step(RUN, 'reorderPoint')).toEqual({ key: 'reorderPoint', value: 35.2 })
    expect(step(RUN, 'openOrderQty')).toEqual({ key: 'openOrderQty', value: 12 })
    expect(step(RUN, 'stock')).toEqual({ key: 'stock', value: 18 })
  })

  it('a desktop line’s run figures are absent, never zero', () => {
    expect(step(DESKTOP, 'fillUpLevel')).toEqual({ key: 'fillUpLevel', value: null, gap: 'desktopLine' })
    expect(step(DESKTOP, 'reorderPoint')).toEqual({ key: 'reorderPoint', value: null, gap: 'desktopLine' })
    expect(step(DESKTOP, 'openOrderQty')).toEqual({ key: 'openOrderQty', value: null, gap: 'notCounted' })
  })

  it('open orders not counted (switch Off) are said so, not drawn as 0', () => {
    expect(step({ ...RUN, openOrderMode: 'Off', openOrderQty: 0 }, 'openOrderQty')).toEqual({
      key: 'openOrderQty',
      value: null,
      gap: 'notCounted',
    })
  })

  it('the desktop and reduced quantities only on trial or on, and only for a run’s line', () => {
    expect(step(DESKTOP, 'desktopQty')).toBeUndefined()
    expect(step({ ...RUN, openOrderMode: 'Off' }, 'reducedQty')).toBeUndefined()
    expect(step(RUN, 'reducedQty')).toEqual({ key: 'reducedQty', value: 12 })
  })

  it('the uplift is named as not carried by the server — never worked out here', () => {
    expect(step(RUN, 'uplift')).toEqual({ key: 'uplift', value: null, gap: 'notCarried' })
  })

  // BackOffice 4730: `DpLastLine.Need`, the quantity before pack rounding; null for a desktop line (its history keeps no
  // fill-up level).
  it('the need is the server’s, before rounding to packs; a desktop line has none — absent, never zero', () => {
    expect(step(RUN, 'need')).toEqual({ key: 'need', value: 27.6 })
    expect(step(DESKTOP, 'need')).toEqual({ key: 'need', value: null, gap: 'desktopLine' })
    expect(step({ ...RUN, need: 0 }, 'need')).toEqual({ key: 'need', value: 0 })
  })
})

const rule = (r: Partial<DpRule>): DpRule => ({
  ruleId: '01RULE',
  kind: 'CoverDays',
  storeScope: 'store',
  storeKey: '1204',
  itemScope: 'category',
  itemKey: 'PAIN',
  fromDate: '2026-11-12T00:00:00',
  toDate: '9999-12-31T00:00:00',
  value: 14,
  reason: 'Winter season',
  origin: '',
  createdBy: 'planner1',
  addedTime: '2026-11-10T09:00:00',
  rank: 1,
  requestId: '01REQ',
  ...r,
})

describe('settingRows — each setting, its value, the rule that set it, its rank and since when', () => {
  it('a setting with a rule shows the rule’s scopes, rank, first day and reason', () => {
    const [row] = settingRows([{ kind: 'CoverDays', value: 14, rule: rule({}) }])
    expect(row).toEqual({
      kind: 'CoverDays',
      value: 14,
      set: {
        ruleId: '01RULE',
        storeScope: 'store',
        storeKey: '1204',
        itemScope: 'category',
        itemKey: 'PAIN',
        rank: 1,
        since: '2026-11-12',
        until: '',
        origin: '',
        reason: 'Winter season',
        by: 'planner1',
        requestId: '01REQ',
      },
    })
  })

  it('an imported rule has no change request to link', () => {
    const [row] = settingRows([{ kind: 'PackSize', value: 12, rule: rule({ origin: 'imported', requestId: '' }) }])
    expect(row.set?.requestId).toBe('')
  })

  it('an imported rule is in force since always; a rule with an end shows its last day', () => {
    const [imported, ending] = settingRows([
      { kind: 'PackSize', value: 12, rule: rule({ kind: 'PackSize', fromDate: '1900-01-01T00:00:00', origin: 'imported', rank: 12 }) },
      { kind: 'LeadTime', value: 3, rule: rule({ kind: 'LeadTime', toDate: '2027-01-31T00:00:00' }) },
    ])
    expect(imported.set?.since).toBe('always')
    expect(imported.set?.origin).toBe('imported')
    expect(ending.set?.until).toBe('2027-01-31')
  })

  it('a setting no rule sets has no value and no rule — not 0', () => {
    const none: DpWhySetting = { kind: 'HistoryDays', value: null, rule: null }
    expect(settingRows([none])).toEqual([{ kind: 'HistoryDays', value: null, set: null }])
  })
})

const view = (lastLine: DpLastLine | null): DpWhyView => ({
  store: '1204',
  item: '100234',
  day: '2026-12-04T00:00:00',
  category: 'PAIN',
  supplier: 'V1',
  cluster: 2,
  warehouses: ['C100'],
  settings: [],
  lastLine,
  block: null,
  uplift: null,
  noLineReason: '',
})

describe('lineState — which line the page explains', () => {
  it('no line ever calculated: nothing was ordered', () => {
    expect(lineState(view(null), '01JRUN')).toBe('none')
  })

  it('the run asked for wrote the last line', () => {
    expect(lineState(view(RUN), '01JRUN')).toBe('thisRun')
  })

  it('the last line is another run’s (or the desktop’s): said, not passed off as this run’s', () => {
    expect(lineState(view(RUN), '01JOTHER')).toBe('otherRun')
    expect(lineState(view(DESKTOP), '01JRUN')).toBe('otherRun')
  })

  it('typed without a run: the last line', () => {
    expect(lineState(view(DESKTOP), '')).toBe('last')
  })
})

describe('noLineReason — a store and item with no line says why nothing was ordered', () => {
  it.each(['blocked', 'not-in-list', 'no-run-line'] as const)('the server’s %s', (reason) => {
    expect(noLineReason({ ...view(null), noLineReason: reason })).toBe(reason)
  })

  it('a line, an empty reason (a server before 4730) or one the page does not know: no reason drawn', () => {
    expect(noLineReason({ ...view(RUN), noLineReason: '' })).toBeNull()
    expect(noLineReason({ ...view(null), noLineReason: '' })).toBeNull()
    expect(noLineReason({ ...view(null), noLineReason: 'something-new' })).toBeNull()
  })
})

describe('progressStages — how far the line got, from the server’s parts only', () => {
  it('a line not yet judged: calculated, then waiting for the night', () => {
    expect(progressStages(RUN)).toEqual([
      { stage: 'calculated', qty: 24, day: '2026-12-03', order: '4100000123' },
      { stage: 'notJudged' },
    ])
  })

  it('sent reduced, with its reason, the SAP document and quantity, then its delivery state', () => {
    const line = { ...RUN, outcome: 'SentReduced', reason: 'SharedShortStock', sapDocument: '4500123456', sapQty: 12, deliveryState: 'Issued' }
    expect(progressStages(line).slice(1)).toEqual([
      { stage: 'outcome', outcome: 'SentReduced', reason: 'SharedShortStock', qty: 12, sapDocument: '4500123456' },
      { stage: 'delivery', state: 'Issued', issued: 0, received: 0 },
    ])
  })

  // BackOffice 4730: the quantities issued and received (4720) once the delivery is followed, and what is still owed with its
  // expected date (4723) once the promise night has looked at the line.
  it('a followed delivery says what was issued and received; what is owed comes with its expected date', () => {
    const line = {
      ...RUN,
      outcome: 'Sent',
      sapDocument: '4500123456',
      sapQty: 24,
      deliveryState: 'IssuedShort',
      issuedQty: 20,
      receivedQty: 0,
      owedQty: 4,
      expectedStatus: 'Expected',
      expectedOn: '2026-12-08T00:00:00',
    }
    expect(progressStages(line).slice(2)).toEqual([
      { stage: 'delivery', state: 'IssuedShort', issued: 20, received: 0 },
      { stage: 'owed', qty: 4, status: 'Expected', on: '2026-12-08' },
    ])
  })

  it('nothing expected: the owed stage says so, with no day', () => {
    const line = { ...RUN, outcome: 'Sent', sapQty: 24, deliveryState: 'Issued', issuedQty: 24, owedQty: 0, expectedStatus: 'NoDeliveryExpected', expectedOn: null }
    expect(progressStages(line).at(-1)).toEqual({ stage: 'owed', qty: 0, status: 'NoDeliveryExpected', on: '' })
  })

  it('not looked at by the promise night: no owed stage — never "0 owed"', () => {
    const line = { ...RUN, outcome: 'Sent', sapQty: 24, deliveryState: 'Issued', issuedQty: 24 }
    expect(progressStages(line).map((s) => s.stage)).toEqual(['calculated', 'outcome', 'delivery'])
  })

  it('not sent: the reason, no quantity and no delivery', () => {
    const line = { ...RUN, outcome: 'NotSent', reason: 'Blocked' }
    expect(progressStages(line).slice(1)).toEqual([{ stage: 'outcome', outcome: 'NotSent', reason: 'Blocked', qty: null, sapDocument: '' }])
  })
})
