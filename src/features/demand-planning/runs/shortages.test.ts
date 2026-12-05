// oms 1023 (BackOffice 4722, 4724): the Shortages and Projection pages' rules. Pure: no React, no `t`.
import { describe, expect, it } from 'vitest'
import type { ProjectionDay, ProjectionLocation, ShortageRow } from '@/core/models/demand-planning-projection'
import { pickLocation, projectionAddress, projectionHref, projectionRows, shortagesFileName, storesText } from './shortages'

const day = (d: string, over: Partial<ProjectionDay> = {}): ProjectionDay => ({
  day: `${d}T00:00:00`,
  inboundQty: 0,
  drawQty: 0,
  stockQty: 0,
  shortQty: 0,
  ...over,
})

const location = (storageLocation: string): ProjectionLocation => ({
  storageLocation,
  stockToday: 10,
  shortQty: 0,
  firstShortDay: '0001-01-01T00:00:00',
  days: [],
  shortfalls: [],
  inbound: [],
})

describe('projectionRows — one row per day, read by the chart and the table alike', () => {
  it('keeps the server’s days in order, each with its own figures', () => {
    const rows = projectionRows([
      day('2026-12-04', { drawQty: 30, stockQty: 70 }),
      day('2026-12-05', { inboundQty: 120, drawQty: 40, stockQty: 150 }),
      day('2026-12-06', { drawQty: 200, stockQty: 0, shortQty: 50 }),
    ])
    expect(rows).toEqual([
      { day: '2026-12-04', label: '12-04', inboundQty: 0, drawQty: 30, stockQty: 70, shortQty: 0, returnQty: 0 },
      { day: '2026-12-05', label: '12-05', inboundQty: 120, drawQty: 40, stockQty: 150, shortQty: 0, returnQty: 0 },
      { day: '2026-12-06', label: '12-06', inboundQty: 0, drawQty: 200, stockQty: 0, shortQty: 50, returnQty: 0 },
    ])
  })

  it('28 days in, 28 rows out', () => {
    const days = Array.from({ length: 28 }, (_, i) => day(`2026-12-${String(4 + i).padStart(2, '0')}`.replace('2026-12-32', '2027-01-01')))
    expect(projectionRows(days)).toHaveLength(28)
  })
})

describe('storesText — the stores affected, as the export spells them', () => {
  it('store and quantity, in the server’s order', () => {
    expect(storesText([
      { store: 'T47A', qty: 24, firstDay: '2026-12-06T00:00:00' },
      { store: 'T47B', qty: 7.5, firstDay: '2026-12-07T00:00:00' },
    ])).toBe('T47A 24, T47B 7.5')
  })

  it('none: empty', () => {
    expect(storesText([])).toBe('')
  })
})

describe('shortagesFileName — the server’s name, else the same name built from the list', () => {
  const list = { warehouse: 'DR01', day: '2026-12-04T00:00:00' }

  it('the Content-Disposition name wins', () => {
    expect(shortagesFileName('Shortages DR01 2026-12-04.xlsx', list)).toBe('Shortages DR01 2026-12-04.xlsx')
  })

  it('without one: Shortages {warehouse} {day 0}.xlsx', () => {
    expect(shortagesFileName(null, { warehouse: 'C100', day: '2026-12-03T00:00:00' })).toBe('Shortages C100 2026-12-03.xlsx')
  })
})

describe('projectionHref — a shortage row opens its item’s projection at its warehouse and location', () => {
  it('carries warehouse, item and storage location, encoded', () => {
    const row = { warehouse: 'DR01', item: '470036', storageLocation: 'A 03' } as Pick<ShortageRow, 'warehouse' | 'item' | 'storageLocation'>
    expect(projectionHref(row)).toBe('/demand-planning/projection?warehouse=DR01&item=470036&location=A+03')
  })
})

describe('pickLocation — the storage location the projection page shows', () => {
  const locations = [location('A001'), location('A003')]

  it('the one asked for, when the item is projected there', () => {
    expect(pickLocation(locations, 'A003')?.storageLocation).toBe('A003')
  })

  it('else the first', () => {
    expect(pickLocation(locations, 'Z999')?.storageLocation).toBe('A001')
    expect(pickLocation(locations, '')?.storageLocation).toBe('A001')
  })

  it('none projected: none', () => {
    expect(pickLocation([], 'A001')).toBeUndefined()
  })
})

describe('projectionAddress — the item and location shown are the address’s (review of oms 1023)', () => {
  const from = new URLSearchParams('warehouse=W001&item=100234&location=0002')

  it('a new item drops the old location and keeps the warehouse', () => {
    const next = projectionAddress(from, { item: ' 200345 ' })
    expect(next.toString()).toBe('warehouse=W001&item=200345')
  })

  it('no item drops the item and its location', () => {
    expect(projectionAddress(from, { item: '  ' }).toString()).toBe('warehouse=W001')
  })

  it('a location picked is written beside the item, and the address given is left alone', () => {
    const next = projectionAddress(from, { location: '0003' })
    expect(next.get('location')).toBe('0003')
    expect(next.get('item')).toBe('100234')
    expect(from.get('location')).toBe('0002')
  })
})
