/**
 * oms 1037 (BackOffice 4716 / 4742) — the Opening orders page's rules: the lines by category with the days each covers, a
 * quantity in whole packs, which lines can still be chosen for a part (never a released one), who may approve or cancel a
 * part (never its author), when the order can be finished, and a refusal read in the reader's language.
 */
import { describe, expect, it } from 'vitest'
import { ApiError } from '@/core/api'
import type { OpeningLine, OpeningOrder } from '@/core/models/demand-planning-opening'
import type { ExtraOrder } from '@/core/models/demand-planning-other-orders'
import {
  byCategory,
  chosenReleasable,
  daysCovered,
  lineStatus,
  orderActions,
  partActions,
  partNumber,
  qtyBlock,
  refusalKey,
  releasable,
  skipReasonKey,
} from './opening'
import runsEn from '@/locales/en/demand-planning-runs.json'

const NONE = '0001-01-01T00:00:00'

const line = (over: Partial<OpeningLine> = {}): OpeningLine => ({
  openingLineId: 'L1',
  lineNumber: 1,
  item: '470035',
  description: 'Nido 400 g',
  category: 'BABY',
  grade: 1,
  averageSale: 0.5,
  packSize: 6,
  proposedQty: 18,
  qty: 18,
  removed: false,
  partOrderId: '',
  isReleased: false,
  drawnRunId: '',
  outcome: '',
  sentQty: 0,
  ...over,
})

const part = (over: Partial<ExtraOrder> = {}): ExtraOrder => ({
  extraOrderId: 'P1',
  orderType: 'Opening',
  warehouse: 'DR01',
  storageLocation: '',
  state: 'Draft',
  reasonCode: '',
  reason: 'Opening order of store P900 (cluster C3), category BABY',
  sourceRef: 'O1',
  author: 'planner1',
  addedTime: '2026-12-04T09:00:00',
  updatedTime: '2026-12-04T09:00:00',
  approvedBy: '',
  approvedTime: NONE,
  cancelledBy: '',
  cancelledTime: NONE,
  drawnTime: NONE,
  lineCount: 1,
  units: 18,
  drawnLines: 0,
  lines: [],
  ...over,
})

const order = (over: Partial<OpeningOrder> = {}): OpeningOrder => ({
  openingOrderId: 'O1',
  store: 'P900',
  warehouse: 'DR01',
  cluster: 'C3',
  coverDays: 30,
  averageDays: 90,
  tradingStores: 12,
  state: 'Open',
  author: 'planner1',
  addedTime: '2026-12-04T09:00:00',
  updatedTime: '2026-12-04T09:00:00',
  finishedBy: '',
  finishedTime: NONE,
  lineCount: 0,
  units: 0,
  releasedLines: 0,
  lines: [],
  parts: [],
  ...over,
})

describe('opening order — lines by category', () => {
  it('groups the lines by category (in the order they come), each with its lines, units and released count', () => {
    const lines = [
      line({ openingLineId: 'A', category: 'BABY', qty: 18 }),
      line({ openingLineId: 'B', category: 'SKIN', qty: 12 }),
      line({ openingLineId: 'C', category: 'BABY', qty: 6, isReleased: true, partOrderId: 'P1' }),
      line({ openingLineId: 'D', category: 'BABY', qty: 30, removed: true }),
    ]
    expect(byCategory(lines).map((g) => [g.category, g.lines.map((l) => l.openingLineId), g.units, g.released])).toEqual([
      ['BABY', ['A', 'C', 'D'], 24, 1],
      ['SKIN', ['B'], 12, 0],
    ])
  })

  it('a line without a category is grouped under the empty category', () => {
    expect(byCategory([line({ category: '' })]).map((g) => g.category)).toEqual([''])
  })
})

describe('opening order — the days a quantity covers', () => {
  it('quantity over the average sale a day, to one decimal', () => {
    expect(daysCovered(line({ qty: 18, averageSale: 0.5 }))).toBe(36)
    expect(daysCovered(line({ qty: 10, averageSale: 3 }))).toBe(3.3)
  })

  it('no average sale: no days (null), never a division by zero', () => {
    expect(daysCovered(line({ averageSale: 0 }))).toBeNull()
  })
})

describe('opening order — a quantity is whole packs', () => {
  it.each([
    ['18', 6, null],
    ['0', 6, null],
    ['', 6, 'empty'],
    ['-6', 6, 'negative'],
    ['7.5', 1, 'whole'],
    ['abc', 1, 'whole'],
    ['10', 6, 'pack'],
    ['1000001', 1, 'tooBig'],
    ['5', 0, null],
  ] as const)('%s with pack %d -> %s', (text, pack, block) => {
    expect(qtyBlock(text, pack)).toBe(block)
  })
})

describe('opening order — where a line is', () => {
  const parts = [part({ extraOrderId: 'P1', state: 'Approved' }), part({ extraOrderId: 'P2', state: 'Cancelled' })]

  it('released: in which part, and that part’s state', () => {
    expect(lineStatus(line({ isReleased: true, partOrderId: 'P1' }), parts)).toEqual({ kind: 'released', partId: 'P1', partState: 'Approved' })
  })

  it('drawn into a run once its part went', () => {
    expect(lineStatus(line({ isReleased: true, partOrderId: 'P1', drawnRunId: 'R1' }), parts)).toEqual({ kind: 'drawn', partId: 'P1', partState: 'Approved' })
  })

  it('a line of a cancelled part that was not drawn is free again', () => {
    expect(lineStatus(line({ isReleased: false, partOrderId: 'P2' }), parts).kind).toBe('free')
  })

  it('removed, or a quantity of 0, stays out of the parts', () => {
    expect(lineStatus(line({ removed: true }), parts).kind).toBe('removed')
    expect(lineStatus(line({ qty: 0 }), parts).kind).toBe('zero')
    expect(lineStatus(line(), parts).kind).toBe('free')
  })
})

describe('opening order — why the release skipped or reduced a line', () => {
  it('🚩 a line skipped because the item is on the store’s dead-stock list says so, in the release’s own words', () => {
    expect(skipReasonKey(line({ isReleased: true, partOrderId: 'P1', drawnRunId: 'R1', outcome: 'Skipped', reason: 'PushDeadStock' }))).toBe('reason.PushDeadStock')
    expect(runsEn.reason.PushDeadStock).toMatch(/dead-stock list/)
  })

  it('a line that went whole, or is not drawn yet, says nothing; a reason this build does not know is never printed raw', () => {
    expect(skipReasonKey(line({ isReleased: true, partOrderId: 'P1', drawnRunId: 'R1', outcome: 'Sent', reason: '' }))).toBe('')
    expect(skipReasonKey(line({ isReleased: true, partOrderId: 'P1', drawnRunId: 'R1' }))).toBe('')
    expect(skipReasonKey(line({ reason: 'PushDeadStock' }))).toBe('')
    expect(skipReasonKey(line({ isReleased: true, partOrderId: 'P1', drawnRunId: 'R1', reason: 'SomethingNew' }))).toBe('reason.other')
  })
})

describe('opening order — choosing lines for a part', () => {
  it('🚩 a released line cannot be chosen for another part; neither can a removed or 0 line, or any line of a finished order', () => {
    expect(releasable(order(), line())).toBe(true)
    expect(releasable(order(), line({ isReleased: true, partOrderId: 'P1' }))).toBe(false)
    expect(releasable(order(), line({ removed: true }))).toBe(false)
    expect(releasable(order(), line({ qty: 0 }))).toBe(false)
    expect(releasable(order({ state: 'Finished' }), line())).toBe(false)
  })

  it('the chosen ids keep only the lines that can still be released (a line released meanwhile drops out)', () => {
    const o = order({ lines: [line({ openingLineId: 'A' }), line({ openingLineId: 'B', isReleased: true, partOrderId: 'P1' }), line({ openingLineId: 'C' })] })
    expect(chosenReleasable(o, new Set(['A', 'B', 'X']))).toEqual(['A'])
  })
})

describe('opening order — who may do what', () => {
  const all = { canEnter: true, canApprove: true }

  it('🚩 a part’s author never sees Approve (case ignored); another planner with the grant does, on a draft', () => {
    expect(partActions(part(), 'PLANNER1', all).approve).toBe(false)
    expect(partActions(part(), 'approver', all).approve).toBe(true)
    expect(partActions(part(), 'approver', { canEnter: true, canApprove: false }).approve).toBe(false)
    expect(partActions(part({ state: 'Approved' }), 'approver', all).approve).toBe(false)
  })

  it('a draft or approved part can be cancelled with the enter grant; a drawn or cancelled one cannot', () => {
    expect(partActions(part(), 'x', all).cancel).toBe(true)
    expect(partActions(part({ state: 'Approved' }), 'x', all).cancel).toBe(true)
    expect(partActions(part({ state: 'Drawn' }), 'x', all).cancel).toBe(false)
    expect(partActions(part({ state: 'Cancelled' }), 'x', all).cancel).toBe(false)
    expect(partActions(part(), 'x', { canEnter: false, canApprove: true }).cancel).toBe(false)
  })

  it('an open order is changed, released and finished with the enter grant; a finished one is read only', () => {
    expect(orderActions(order(), { canEnter: true })).toEqual({ edit: true, release: true, finish: true })
    expect(orderActions(order({ state: 'Finished' }), { canEnter: true })).toEqual({ edit: false, release: false, finish: false })
    expect(orderActions(order(), { canEnter: false })).toEqual({ edit: false, release: false, finish: false })
  })
})

describe('opening order — a refusal in the reader’s language', () => {
  const refused = (code: string) =>
    new ApiError('business', 'Store P900 has sales history: the regular order orders for it.', 400, [{ errorCode: code, internalErrorCode: '', errorMessage: 'x' }])

  it('a known code reads its own sentence (the server’s is English)', () => {
    expect(refusalKey(refused('DP-OPEN-HISTORY'))).toBe('opening.refusal.DP-OPEN-HISTORY')
    expect(refusalKey(refused('DP-XO-OWN-APPROVAL'))).toBe('opening.refusal.DP-XO-OWN-APPROVAL')
  })

  it('an unknown code, or no code, keeps the server’s sentence (null)', () => {
    expect(refusalKey(refused('DP-OTHER'))).toBeNull()
    expect(refusalKey(new Error('boom'))).toBeNull()
  })
})

describe('opening order — a part is named by its number', () => {
  it('the parts numbered 1, 2, … in the order they were released; an unknown part has no number', () => {
    const parts = [part({ extraOrderId: 'P1' }), part({ extraOrderId: 'P2' })]
    expect(partNumber(parts, 'P2')).toBe(2)
    expect(partNumber(parts, 'P1')).toBe(1)
    expect(partNumber(parts, 'X')).toBeNull()
  })
})
