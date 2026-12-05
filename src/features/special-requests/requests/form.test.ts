/**
 * oms 1047 — the raise form's and the actions' rules (pure): what blocks a send, the body sent, and how a refusal is read
 * (the server's message, and a hint for a receipt that has not reached the back office yet).
 */
import { describe, expect, it } from 'vitest'
import { ApiError } from '@/core/api'
import { emptyForm, handOverBlock, raiseBlock, raiseBody, refusalOf, type RaiseForm } from './form'

const filled = (over: Partial<RaiseForm> = {}): RaiseForm => ({
  ...emptyForm('P101'),
  kind: 'Cash',
  customerName: 'محمد علي',
  customerMobile: '0551234567',
  lines: [{ key: 'a', item: '100234', description: 'Glucose sensor', text: '', qty: '2' }],
  ...over,
})

describe('the raise form', () => {
  it('sends once the store, kind, customer, a valid mobile and good lines are there', () => {
    expect(raiseBlock(filled())).toBeNull()
    expect(raiseBlock(filled({ store: '' }))).toBe('store')
    expect(raiseBlock(filled({ kind: '' }))).toBe('kind')
    expect(raiseBlock(filled({ customerName: '  ' }))).toBe('name')
    expect(raiseBlock(filled({ customerMobile: '12' }))).toBe('mobile')
    expect(raiseBlock(filled({ lines: [] }))).toBe('lines')
    expect(raiseBlock(filled({ lines: [{ key: 'a', item: '', description: '', text: '', qty: '1' }] }))).toBe('line')
    expect(raiseBlock(filled({ lines: [{ key: 'a', item: '100234', description: '', text: '', qty: '1.5' }] }))).toBe('qty')
    expect(raiseBlock(filled({ note: 'x'.repeat(401) }))).toBe('noteTooLong')
    const twice = [
      { key: 'a', item: '100234', description: '', text: '', qty: '1' },
      { key: 'b', item: '100234', description: '', text: '', qty: '1' },
    ]
    expect(raiseBlock(filled({ lines: twice }))).toBe('duplicate')
  })

  it('takes a mobile in Arabic-Indic digits, with spaces or a leading +', () => {
    expect(raiseBlock(filled({ customerMobile: '٠٥٥١٢٣٤٥٦٧' }))).toBeNull()
    expect(raiseBlock(filled({ customerMobile: '+966 55 123 4567' }))).toBeNull()
  })

  it('a described line (not in the item master) goes with its text and no item', () => {
    const body = raiseBody(filled({ kind: 'Insurance', note: '  call after 5 ', lines: [{ key: 'a', item: '', description: '', text: ' Freestyle Libre 3 ', qty: '1' }] }))
    expect(body).toEqual({
      store: 'P101',
      kind: 'Insurance',
      customerName: 'محمد علي',
      customerMobile: '0551234567',
      note: 'call after 5',
      lines: [{ item: '', text: 'Freestyle Libre 3', qty: 1 }],
    })
  })
})

describe('the hand-over', () => {
  it('needs the receipt number', () => {
    expect(handOverBlock('')).toBe('receipt')
    expect(handOverBlock(' 000123 ')).toBeNull()
  })
})

describe('a refusal', () => {
  const refused = (code: string, message: string) => new ApiError('business', message, 400, [{ errorCode: code, errorMessage: message }] as never, { code })

  it('🚩 carries the server’s own message: a receipt that does not hold the item', () => {
    expect(refusalOf(refused('SR-RECEIPT-ITEM', 'Receipt 000123 holds none of the items waiting for this customer.'), 'Refused')).toEqual({
      code: 'SR-RECEIPT-ITEM',
      message: 'Receipt 000123 holds none of the items waiting for this customer.',
      retryLater: false,
    })
  })

  it('a receipt not at the back office yet says try again in a minute; anything else falls back to the page’s words', () => {
    expect(refusalOf(refused('SR-RECEIPT-NOT-FOUND', 'No sale 9 at P101 yet.'), 'Refused').retryLater).toBe(true)
    expect(refusalOf(new Error('boom'), 'Refused')).toEqual({ code: null, message: 'Refused', retryLater: false })
  })
})
