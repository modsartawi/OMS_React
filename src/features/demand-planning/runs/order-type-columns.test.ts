/**
 * oms 1035 review — the order-type columns' quantities are numbers, so a numeric column sorts 9, 10, 100 (as text it sorted
 * 10, 100, 9); a quantity not known is null (an empty cell), never ''.
 */
import { describe, expect, it } from 'vitest'
import type { ValueGetterParams } from 'ag-grid-community'
import type { TypedLine } from '@/core/models/demand-planning-other-orders'
import { orderTypeColumns } from './OrderTypeFilter'

const cols = orderTypeColumns<TypedLine>((k) => k, (l) => l)
const value = (colId: string, data: TypedLine) => {
  const col = cols.find((c) => c.colId === colId)!
  return (col.valueGetter as (p: ValueGetterParams<TypedLine>) => unknown)({ data } as ValueGetterParams<TypedLine>)
}

describe('order-type columns', () => {
  it('🚩 the regular and extra quantities are numbers, so they sort as numbers', () => {
    const lines: TypedLine[] = [{ regularQty: 9, extraQty: 100 }, { regularQty: 100, extraQty: 9 }, { regularQty: 10, extraQty: 10 }]
    const regular = lines.map((l) => value('regularQty', l)) as number[]
    expect(regular).toEqual([9, 100, 10])
    expect([...regular].sort((a, b) => a - b)).toEqual([9, 10, 100])
    expect(lines.map((l) => value('extraQty', l))).toEqual([100, 9, 10])
  })

  it('a quantity not known reads as null (an empty cell)', () => {
    expect(value('regularQty', {})).toBeNull()
    expect(value('regularQty', { extraQty: 3 })).toBe(0)
  })
})
