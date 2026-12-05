/**
 * oms 1035 (BackOffice 4716 / 4738) — the Manual orders page's rules: the pasted lines, why an order cannot be sent for
 * approval yet (a reason is needed), who sees Approve (never the order's author), and where each line is (drawn into a
 * run, or waiting for the store's next release).
 */
import { describe, expect, it } from 'vitest'
import type { ExtraOrder, ExtraOrderLine } from '@/core/models/demand-planning-other-orders'
import { actionsOf, draftBlock, lineWhere, linesText, parseLines, REASON_MAX } from './manual'

const order = (over: Partial<ExtraOrder> = {}): ExtraOrder => ({
  extraOrderId: '01J0',
  orderType: 'Manual',
  warehouse: 'C100',
  storageLocation: '',
  state: 'Draft',
  reasonCode: '',
  reason: 'Ramadan display',
  sourceRef: '',
  author: 'planner1',
  addedTime: '2026-12-04T09:00:00',
  updatedTime: '2026-12-04T09:00:00',
  approvedBy: '',
  approvedTime: '0001-01-01T00:00:00',
  cancelledBy: '',
  cancelledTime: '0001-01-01T00:00:00',
  drawnTime: '0001-01-01T00:00:00',
  lineCount: 2,
  units: 10,
  drawnLines: 0,
  lines: [],
  ...over,
})

const line = (over: Partial<ExtraOrderLine> = {}): ExtraOrderLine => ({
  extraLineId: 'L1',
  lineNumber: 1,
  store: 'S001',
  item: '100234',
  description: 'Paracetamol',
  qty: 4,
  drawnRunId: '',
  drawnReleaseId: '',
  drawnTime: '0001-01-01T00:00:00',
  outcome: '',
  reason: '',
  sentQty: 0,
  ...over,
})

describe('manual orders — pasted lines', () => {
  it('one line per row: store, item, quantity, split on tabs, commas, semicolons or spaces (a sheet paste works)', () => {
    expect(parseLines('s001\t100234\t4\nS002, 000104871 ,12\n\n  S003;102090;1  ')).toEqual({
      lines: [
        { store: 'S001', item: '100234', qty: 4 },
        { store: 'S002', item: '000104871', qty: 12 },
        { store: 'S003', item: '102090', qty: 1 },
      ],
      bad: [],
      duplicates: [],
    })
  })

  it('a row that is not store, item and a whole quantity above 0 is named by its row number', () => {
    expect(parseLines('S001 100234\nS002 100 0\nS003 100 1.5\nS004 100 x\nS005 100 3').bad).toEqual([1, 2, 3, 4])
  })

  it('the same store and item twice is named by row (leading zeros of the item ignored, as the server keeps it)', () => {
    expect(parseLines('S001 100234 1\ns001 00100234 2\nS002 100234 1').duplicates).toEqual([2])
  })

  it('a draft reads back into the paste box', () => {
    expect(linesText([line(), line({ store: 'S002', item: '9', qty: 12 })])).toBe('S001\t100234\t4\nS002\t9\t12')
  })
})

describe('manual orders — Send for approval', () => {
  const ready = { warehouse: 'C100', reason: 'Ramadan display', text: 'S001 100234 4' }

  it('can be pressed with a warehouse, a reason and good lines', () => {
    expect(draftBlock(ready)).toBeNull()
  })

  it.each([
    [{ ...ready, warehouse: ' ' }, 'warehouse'],
    [{ ...ready, reason: '   ' }, 'reason'],
    [{ ...ready, reason: 'x'.repeat(REASON_MAX + 1) }, 'reasonTooLong'],
    [{ ...ready, text: '' }, 'lines'],
    [{ ...ready, text: 'S001 100234' }, 'bad'],
    [{ ...ready, text: 'S001 100234 1\nS001 100234 2' }, 'duplicate'],
    [{ ...ready, text: Array.from({ length: 5001 }, (_, i) => `S${i} 1 1`).join('\n') }, 'tooMany'],
  ] as const)('%o -> %s', (input, block) => {
    expect(draftBlock(input)).toBe(block)
  })
})

describe('manual orders — who may do what', () => {
  const all = { canEnter: true, canApprove: true }

  it('🚩 the author never sees Approve, even with the approve grant (case ignored)', () => {
    expect(actionsOf(order(), 'planner1', all).approve).toBe(false)
    expect(actionsOf(order(), 'PLANNER1', all).approve).toBe(false)
    expect(actionsOf(order(), 'approver', all).approve).toBe(true)
  })

  it('approve needs the grant and a draft', () => {
    expect(actionsOf(order(), 'approver', { canEnter: true, canApprove: false }).approve).toBe(false)
    expect(actionsOf(order({ state: 'Approved' }), 'approver', all).approve).toBe(false)
  })

  it('edit a draft; cancel a draft or an approved order; nothing on a drawn or cancelled one', () => {
    expect(actionsOf(order(), 'planner1', all)).toEqual({ approve: false, edit: true, cancel: true })
    expect(actionsOf(order({ state: 'Approved' }), 'planner1', all)).toEqual({ approve: false, edit: false, cancel: true })
    expect(actionsOf(order({ state: 'Drawn' }), 'planner1', all)).toEqual({ approve: false, edit: false, cancel: false })
    expect(actionsOf(order({ state: 'Cancelled' }), 'planner1', all)).toEqual({ approve: false, edit: false, cancel: false })
    expect(actionsOf(order(), 'planner1', { canEnter: false, canApprove: false })).toEqual({ approve: false, edit: false, cancel: false })
  })
})

describe('manual orders — where a line is', () => {
  it('drawn: the run and release it went into, when, and its outcome', () => {
    expect(
      lineWhere(order({ state: 'Approved' }), line({ drawnRunId: 'R1', drawnReleaseId: 'X1', drawnTime: '2026-12-05T05:10:00', outcome: 'Sent' })),
    ).toEqual({ kind: 'drawn', runId: 'R1', when: '2026-12-05 05:10' })
  })

  it('approved and not drawn: waiting for the store’s next release', () => {
    expect(lineWhere(order({ state: 'Approved' }), line())).toEqual({ kind: 'waiting', runId: '', when: '' })
  })

  it('a draft waits for approval; a cancelled order’s undrawn line will not be sent', () => {
    expect(lineWhere(order(), line()).kind).toBe('draft')
    expect(lineWhere(order({ state: 'Cancelled' }), line()).kind).toBe('cancelled')
    expect(lineWhere(order({ state: 'Cancelled' }), line({ drawnRunId: 'R1', drawnTime: '2026-12-05T05:10:00' })).kind).toBe('drawn')
  })
})
