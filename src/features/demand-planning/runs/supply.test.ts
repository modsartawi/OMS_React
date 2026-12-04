// oms 1022 (BackOffice 4718, 4719): the Suppliers and Inbound pages' rules. Pure: no React, no `t`.
import { describe, expect, it } from 'vitest'
import type { InboundItem, InboundLine, SupplierLeadTime } from '@/core/models/demand-planning-supply'
import {
  WAREHOUSE_KEY,
  dayOf,
  itemsOverdueFirst,
  leadTimeFallback,
  linesOverdueFirst,
  rememberWarehouse,
  supplyWarehouse,
  switchedOff,
  withWarehouse,
} from './supply'
import { ApiError } from '@/core/api'

const supplier = (over: Partial<SupplierLeadTime> = {}): SupplierLeadTime => ({
  supplier: '0000100234',
  supplierName: 'مورد',
  medianDays: 21.5,
  p80Days: 34,
  receipts: 140,
  lines: 162,
  onDateShare: 0.1643,
  source: 'measured',
  plannedDays: 14,
  items: 37,
  ...over,
})

const line = (document: string, over: Partial<InboundLine> = {}): InboundLine => ({
  document,
  line: '00010',
  supplier: '0000100234',
  supplierName: 'مورد',
  storageLocation: 'A003',
  item: '470035',
  itemName: 'Nido',
  orderedOn: '2026-11-01T00:00:00',
  orderedQty: 100,
  receivedQty: 0,
  openQty: 100,
  sapDate: '2026-11-15T00:00:00',
  confirmedDate: '0001-01-01T00:00:00',
  expectedDate: '2026-11-20T00:00:00',
  expectedSource: 'measured',
  leadDays: 19,
  p80Days: 25,
  overdueFrom: '2026-12-16T00:00:00',
  isOverdue: false,
  ...over,
})

const item = (code: string, over: Partial<InboundItem> = {}): InboundItem => ({
  item: code,
  itemName: '',
  openQty: 10,
  nextExpected: '2026-12-10T00:00:00',
  overdueQty: 0,
  lines: [],
  ...over,
})

describe('a lead time measured on fewer than five receipts says which fallback it used', () => {
  it('a measured supplier with enough receipts has no fallback', () => {
    expect(leadTimeFallback(supplier())).toBeNull()
  })

  it("SAP's planned delivery time, when the server fell back to it", () => {
    expect(leadTimeFallback(supplier({ source: 'planned', receipts: 3 }))).toBe('planned')
  })

  it('a row the server still calls measured on four receipts is flagged too (fewer than five)', () => {
    expect(leadTimeFallback(supplier({ source: 'measured', receipts: 4 }))).toBe('few')
  })
})

describe('an overdue line is sorted first', () => {
  it('overdue lines first, longest overdue first; then the rest by expected date', () => {
    const lines = [
      line('A', { expectedDate: '2026-12-01T00:00:00' }),
      line('B', { isOverdue: true, overdueFrom: '2026-12-02T00:00:00' }),
      line('C', { expectedDate: '2026-11-25T00:00:00' }),
      line('D', { isOverdue: true, overdueFrom: '2026-11-20T00:00:00' }),
    ]
    expect(linesOverdueFirst(lines).map((l) => l.document)).toEqual(['D', 'B', 'C', 'A'])
  })

  it('does not reorder the list it was given', () => {
    const lines = [line('A'), line('B', { isOverdue: true })]
    linesOverdueFirst(lines)
    expect(lines.map((l) => l.document)).toEqual(['A', 'B'])
  })

  it('items with overdue quantity first, then by item number', () => {
    const items = [item('300'), item('200', { overdueQty: 5 }), item('100'), item('400', { overdueQty: 1 })]
    expect(itemsOverdueFirst(items).map((i) => i.item)).toEqual(['200', '400', '100', '300'])
  })
})

describe('the warehouse filter is kept between the two pages', () => {
  const store = () => {
    const m = new Map<string, string>()
    return {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      m,
    }
  }

  it('a warehouse chosen on one page is the other page’s warehouse', () => {
    const s = store()
    rememberWarehouse(s, 'dr01 ')
    expect(s.m.get(WAREHOUSE_KEY)).toBe('DR01')
    expect(supplyWarehouse(s, '')).toBe('DR01')
  })

  it('the address wins over the remembered one', () => {
    const s = store()
    rememberWarehouse(s, 'DR01')
    expect(supplyWarehouse(s, '?warehouse=c100')).toBe('C100')
  })

  it('nothing chosen yet: empty (the server picks the first warehouse)', () => {
    expect(supplyWarehouse(store(), '')).toBe('')
  })

  it('a storage that throws (private mode) is no warehouse, not a crash', () => {
    const broken = {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {
        throw new Error('denied')
      },
    }
    expect(() => rememberWarehouse(broken, 'DR01')).not.toThrow()
    expect(supplyWarehouse(broken, '')).toBe('')
  })
})

describe('dates as the pages show them', () => {
  it('a day, or nothing for the server’s no-date', () => {
    expect(dayOf('2026-11-29T00:00:00')).toBe('2026-11-29')
    expect(dayOf('0001-01-01T00:00:00')).toBe('')
    expect(dayOf('')).toBe('')
  })
})

describe('withWarehouse — the picked warehouse lives in the address (review of oms 1022)', () => {
  it('writes ?warehouse= as the code, keeping the other parameters', () => {
    const next = withWarehouse(new URLSearchParams('item=100234&location=0001&warehouse=W001'), ' w002 ')
    expect(next.get('warehouse')).toBe('W002')
    expect(next.get('item')).toBe('100234')
    expect(next.get('location')).toBe('0001')
  })

  it('drops it for none (the server’s first), and leaves the address it was given alone', () => {
    const before = new URLSearchParams('warehouse=W001&item=7')
    const next = withWarehouse(before, '')
    expect(next.has('warehouse')).toBe(false)
    expect(next.get('item')).toBe('7')
    expect(before.get('warehouse')).toBe('W001')
  })

  it('reads back as the warehouse the page opens on', () => {
    const next = withWarehouse(new URLSearchParams(), 'w003')
    expect(supplyWarehouse({ getItem: () => 'W001', setItem: () => {} }, `?${next.toString()}`)).toBe('W003')
  })
})

describe('switchedOff — a 404 is the SupplyAhead switch off, not a failure', () => {
  it('is a 404 from the server', () => {
    expect(switchedOff(new ApiError('business', 'Not found', 404))).toBe(true)
  })

  it('is not any other refusal or error', () => {
    expect(switchedOff(new ApiError('server', 'boom', 500))).toBe(false)
    expect(switchedOff(new Error('404'))).toBe(false)
    expect(switchedOff(null)).toBe(false)
  })
})
