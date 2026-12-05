/**
 * oms 1052 (BackOffice spec 4802, ticket 4809): the rules of the list of items that sell nowhere: who may mark a row, when
 * a mark cannot be saved (a mark of the list and a note are required, the note at most 200 characters), what the server's
 * refusals mean, and the address.
 */
import { describe, expect, it } from 'vitest'
import { ApiError } from '@/core/api'
import type { SellsNowhereItem, SellsNowhereList } from '@/core/models/demand-planning-dead-stock'
import {
  MARK_NOTE_MAX,
  holderKey,
  markBlock,
  markFailure,
  markKey,
  mayMark,
  noteMax,
  sellsNowhereFilter,
  sellsNowhereTarget,
  whoMarked,
  withItem,
} from './sells-nowhere'

const item = (over: Partial<SellsNowhereItem> = {}): SellsNowhereItem => ({
  item: '100500', itemName: 'كريم مرطب', category: 'C12', categoryName: 'Face creams', topCategory: 'Skin Care', classB: 'Face', manager: 'CM1', managerName: 'Category manager one',
  supplier: 'S1', supplierName: 'Supplier one', isDiscontinued: false, units: 40, value: 8000, isCostMissing: false, stores: 12, warehouses: 1, warehouseUnits: 60,
  daysSinceLastSale: 140, lastSaleOn: '2026-07-17T00:00:00', neverSold: false, mark: '', markId: '', markNote: '', markedBy: '', markedByName: null, markedAt: null, canMark: true, ...over,
})

const MARKS = ['markdown', 'supplier', 'writeoff', 'keep']

describe('a mark needs a note', () => {
  it('🚩 cannot be saved without a mark of the list', () => {
    expect(markBlock({ mark: '', note: 'Because' }, MARKS)).toBe('mark')
    expect(markBlock({ mark: 'burn', note: 'Because' }, MARKS)).toBe('mark')
    expect(markBlock({ mark: 'keep', note: 'Seasonal: sells in Ramadan' }, MARKS)).toBeNull()
  })

  it('🚩 cannot be saved without a note, whatever the mark', () => {
    for (const mark of MARKS) {
      expect([mark, markBlock({ mark, note: '' }, MARKS)]).toEqual([mark, 'note'])
      expect([mark, markBlock({ mark, note: '   ' }, MARKS)]).toEqual([mark, 'note'])
    }
  })

  it('🚩 a note is at most 200 characters, counted after trimming; the server’s width wins when it sends one', () => {
    expect(MARK_NOTE_MAX).toBe(200)
    expect(markBlock({ mark: 'keep', note: 'x'.repeat(200) }, MARKS)).toBeNull()
    expect(markBlock({ mark: 'keep', note: `  ${'x'.repeat(200)}  ` }, MARKS)).toBeNull()
    expect(markBlock({ mark: 'keep', note: 'x'.repeat(201) }, MARKS)).toBe('noteTooLong')
    expect(markBlock({ mark: 'keep', note: 'ملاحظة'.repeat(34) }, MARKS)).toBe('noteTooLong')
    expect(noteMax({ noteWidth: 120 })).toBe(120)
    expect(noteMax({ noteWidth: 0 })).toBe(200)
    expect(noteMax(undefined)).toBe(200)
    expect(markBlock({ mark: 'keep', note: 'x'.repeat(121) }, MARKS, 120)).toBe('noteTooLong')
  })
})

describe('who may mark', () => {
  it('🚩 the mark grant AND the server’s word for this row (the category is theirs or nobody’s)', () => {
    expect(mayMark(item(), true)).toBe(true)
    expect(mayMark(item({ canMark: false }), true)).toBe(false)
    expect(mayMark(item(), false)).toBe(false)
  })

  it('a mark is named by its own words; an unknown one is never printed raw; none is none', () => {
    for (const mark of MARKS) expect(markKey(mark)).toBe(mark)
    expect(markKey('')).toBe('none')
    expect(markKey('burn')).toBe('unknown')
  })

  it('🚩 who made the mark: their name when the server knows it, else their user id; nobody when unmarked', () => {
    expect(whoMarked(item({ mark: 'keep', markedBy: 'CM1', markedByName: 'سارة' }))).toBe('سارة')
    expect(whoMarked(item({ mark: 'keep', markedBy: 'CM1', markedByName: null }))).toBe('CM1')
    expect(whoMarked(item({ mark: 'keep', markedBy: 'CM1', markedByName: '  ' }))).toBe('CM1')
    expect(whoMarked(item())).toBe('')
  })
})

describe('a mark the server refused', () => {
  const refused = (code: string, status = 400) => new ApiError('business', code, status, [{ errorCode: code, errorMessage: code, internalErrorCode: '' }])

  it('each code has its meaning; a bare 404 is the switch', () => {
    expect(markFailure(refused('DP-DEAD-MARK'))).toBe('mark')
    expect(markFailure(refused('DP-DEAD-NOTE'))).toBe('note')
    expect(markFailure(refused('DP-DEAD-NOT-YOURS'))).toBe('notYours')
    expect(markFailure(refused('DP-DEAD-ITEM'))).toBe('item')
    expect(markFailure(new ApiError('business', 'Not found', 404))).toBe('off')
    expect(markFailure(new Error('boom'))).toBe('other')
    expect(markFailure(refused('ANYTHING-ELSE'))).toBe('other')
  })

  it('reads the code from the refusal’s data when the error line has none', () => {
    expect(markFailure(new ApiError('business', 'Refused', 400, [], { code: 'DP-DEAD-NOT-YOURS' }))).toBe('notYours')
  })
})

describe('the address', () => {
  const target = (query: string) => sellsNowhereTarget(new URLSearchParams(query))

  it('opens on the reader’s own list', () => {
    expect(target('')).toEqual({ manager: '', category: '', topCategory: '', classB: '', mark: '', item: '', page: 1 })
  })

  it('reads a manager, the filters, the item opened and the page', () => {
    expect(target('manager=all&topCategory=Skin+Care&classB=Face&mark=unmarked&item=100500&page=3')).toEqual({
      manager: 'all', category: '', topCategory: 'Skin Care', classB: 'Face', mark: 'unmarked', item: '100500', page: 3,
    })
    expect(target('manager=none&category=C12&mark=writeoff')).toMatchObject({ manager: 'none', category: 'C12', mark: 'writeoff' })
  })

  it('a mark filter the server would refuse is no filter; a bad page is the first', () => {
    expect(target('mark=burn&page=0').mark).toBe('')
    expect(target('mark=marked&page=x')).toMatchObject({ mark: 'marked', page: 1 })
  })

  it('the filter sent to the server is the address’s, without the item and the page', () => {
    expect(sellsNowhereFilter(target('manager=all&category=C12&item=1&page=2'))).toEqual({ manager: 'all', category: 'C12', topCategory: '', classB: '', mark: '' })
  })
})

describe('the list after a mark', () => {
  const list = { items: [item({ item: '1' }), item({ item: '2' })] } as SellsNowhereList

  it('the row the server answered takes its place; the order stays the server’s', () => {
    const next = withItem(list, item({ item: '2', mark: 'keep', markNote: 'Seasonal', markedBy: 'CM1' }))
    expect(next.items.map((i) => [i.item, i.mark])).toEqual([
      ['1', ''],
      ['2', 'keep'],
    ])
    expect(list.items[1].mark).toBe('')
  })

  it('🚩 a mark answered with no row reads the list again: the list is left as it is, nothing throws', () => {
    // The mark is saved, but the night made a new list current before the row was read back: the server answers no row.
    expect(withItem(list, null)).toBe(list)
    expect(withItem(list, undefined)).toBe(list)
  })

  it('an item that is not on the page leaves it unchanged', () => {
    expect(withItem(list, item({ item: '9', mark: 'keep' }))).toBe(list)
  })
})

describe('a holder', () => {
  it('is a store or a warehouse; anything else is not printed raw', () => {
    expect(holderKey('store')).toBe('store')
    expect(holderKey('warehouse')).toBe('warehouse')
    expect(holderKey('depot')).toBe('unknown')
  })
})
