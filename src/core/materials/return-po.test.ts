import { describe, expect, it } from 'vitest'
import type { MaterialStockCell } from '@/core/models/materials'
import { returnPoAwaiting, withReturnPoSubtracted } from './return-po'

// BackOffice ticket 4914 — the Return PO figure beside ATP.

const cell = (returnPo: number, returnPoSubtracted: boolean): MaterialStockCell => ({
  materialNumber: '101234', storeCode: '1001', storeName: null, atp: 5, sapUnrestricted: 8, pos: 8, oms: 0,
  returnPo, returnPoSubtracted, updatedAt: null,
})

describe('returnPoAwaiting', () => {
  it('marks a figure that is only recorded, never a subtracted one or no figure', () => {
    expect(returnPoAwaiting(cell(3, false))).toBe(true)
    expect(returnPoAwaiting(cell(3, true))).toBe(false)
    expect(returnPoAwaiting(cell(0, false))).toBe(false)
    expect(returnPoAwaiting(cell(0, true))).toBe(false)
  })
})

describe('withReturnPoSubtracted', () => {
  it('adds one bold header and a Yes/No per written row, in the rows order, and a width', () => {
    const rows = [cell(3, true), cell(2, false)]
    const sheet = withReturnPoSubtracted(
      {
        name: 'Stock',
        data: [[{ value: 'ATP', fontWeight: 'bold' }], [{ type: Number, value: 5 }], [{ type: Number, value: 5 }]],
        columns: [{ width: 10 }],
        rows,
        count: 2,
      },
      'Return PO subtracted',
      'Yes',
      'No',
    )

    expect(sheet.data).toEqual([
      [{ value: 'ATP', fontWeight: 'bold' }, { value: 'Return PO subtracted', fontWeight: 'bold' }],
      [{ type: Number, value: 5 }, { type: String, value: 'Yes' }],
      [{ type: Number, value: 5 }, { type: String, value: 'No' }],
    ])
    expect(sheet.columns).toEqual([{ width: 10 }, { width: 22 }])
    expect(sheet.rows).toBe(rows)
    expect(sheet.count).toBe(2)
  })

  it('an empty export keeps only its header row', () => {
    const sheet = withReturnPoSubtracted({ name: 'Stock', data: [[{ value: 'ATP' }]], rows: [], count: 0 }, 'H', 'Y', 'N')
    expect(sheet.data).toEqual([[{ value: 'ATP' }, { value: 'H', fontWeight: 'bold' }]])
  })
})
