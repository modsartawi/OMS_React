import { describe, expect, it } from 'vitest'
import { BULK_STORES_MAX } from '@/core/models/hybris-stock'
import { bulkStoresBlock, parseStoreCodes } from './bulk-stores'

describe('bulk Enable / Disable — the pasted store codes (BackOffice 4801)', () => {
  it('splits on space, comma and line, upper-cases, and drops repeats in any case, order kept', () => {
    expect(parseStoreCodes('p001, P002\nr015  p001\r\nP002')).toEqual(['P001', 'P002', 'R015'])
  })

  it('reads nothing from blank text', () => {
    expect(parseStoreCodes('  \n , ')).toEqual([])
  })

  it('blocks an empty batch and one over the door limit', () => {
    expect(bulkStoresBlock([])).toBe('none')
    expect(bulkStoresBlock(['P001'])).toBeNull()
    expect(bulkStoresBlock(Array.from({ length: BULK_STORES_MAX }, (_, i) => `S${i}`))).toBeNull()
    expect(bulkStoresBlock(Array.from({ length: BULK_STORES_MAX + 1 }, (_, i) => `S${i}`))).toBe('tooMany')
  })
})
