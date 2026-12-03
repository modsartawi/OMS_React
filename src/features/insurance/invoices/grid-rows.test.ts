/**
 * Ticket 1012 (BackOffice spec 4649) — a row with returns expands to list each of them: the grid's rows are the invoices,
 * newest first as the server sent them, with an expanded invoice's returns in one full-width row right under it.
 */
import { describe, expect, it } from 'vitest'
import { DETAIL_HEADER, gridRows, rowHeightOf, toggle } from './grid-rows'
import { readPage, type InvoiceRow } from './wire'

const blank = readPage({ rows: [{}] }).rows[0]
const ret = (id: string) => ({ transactionId: id, receiptNumber: id, storeId: 'P077', completedAt: '', grandTotal: 1 })
const row = (id: string, returns = 0): InvoiceRow => ({ ...blank, transactionId: id, returns: Array.from({ length: returns }, (_, i) => ret(`${id}-R${i}`)) })

describe('a row with returns expands', () => {
  it('collapsed: the invoices alone, in the server’s order', () => {
    expect(gridRows([row('A', 2), row('B')], new Set()).map((r) => r.id)).toEqual(['A', 'B'])
  })

  it('expanded: its returns follow it in one row; a row with no returns never expands', () => {
    const shown = gridRows([row('A', 2), row('B'), row('C', 1)], new Set(['A', 'B']))
    expect(shown.map((r) => [r.kind, r.id])).toEqual([
      ['invoice', 'A'],
      ['returns', 'A/returns'],
      ['invoice', 'B'],
      ['invoice', 'C'],
    ])
    const detail = shown[1]
    expect(detail.kind === 'returns' && detail.invoice.returns.map((r) => r.transactionId)).toEqual(['A-R0', 'A-R1'])
  })

  it('each invoice says whether it is open, and whether it can open', () => {
    const shown = gridRows([row('A', 1), row('B')], new Set(['A']))
    expect(shown.filter((r) => r.kind === 'invoice').map((r) => r.kind === 'invoice' && [r.expandable, r.expanded])).toEqual([
      [true, true],
      [false, false],
    ])
  })

  it('the toggle opens and closes one invoice, leaving the others', () => {
    const open = toggle(new Set(['B']), 'A')
    expect([...open].sort()).toEqual(['A', 'B'])
    expect([...toggle(open, 'A')]).toEqual(['B'])
  })

  it('a returns row is tall enough for its header and every return; an invoice row is the grid’s height', () => {
    const [invoice, detail] = gridRows([row('A', 3)], new Set(['A']))
    expect(rowHeightOf(invoice, 26)).toBe(26)
    expect(rowHeightOf(detail, 26)).toBe(DETAIL_HEADER + 3 * 26 + 8)
  })
})
