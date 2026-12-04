/**
 * Ticket 1015 (BackOffice spec 4695, door 4699) — the delivery page's Invoice back-link: Document Details (both routes)
 * asks `PosTransactionConsole/ByDelivery` for the delivery it shows, and only for a holder of `PosTransactionConsole:03`.
 * Words in en and ar.
 */
import { describe, expect, it } from 'vitest'
import { permissionsOf } from '@/core/permissions'
import { hasLocaleKey } from '@/core/test/locale'
import en from '@/locales/en/document.json'
import ar from '@/locales/ar/document.json'
import { posInvoiceAsk } from './pos-invoice'

const GRANTED = permissionsOf({ screens: ['DocumentDetails:03', 'PosTransactionConsole:03'] })
const NOT = permissionsOf({ screens: ['DocumentDetails:03', 'RetailInvoice:03', 'PosTransactionConsole:06'] })

describe('the delivery page shows Invoice only with the grant', () => {
  it('a delivery (category D), on either route, asks by its own number, trimmed', () => {
    expect(posInvoiceAsk({ documentNo: ' 8007012345 ', documentCategory: 'D' }, GRANTED)).toBe('8007012345')
  })

  it('without PosTransactionConsole:03 it asks nothing, so it shows nothing', () => {
    expect(posInvoiceAsk({ documentNo: '8007012345', documentCategory: 'D' }, NOT)).toBeNull()
    expect(posInvoiceAsk({ documentNo: '8007012345', documentCategory: 'D' }, permissionsOf(null))).toBeNull()
  })

  it('an order or an e-Rx is not a delivery: no ByDelivery read', () => {
    expect(posInvoiceAsk({ documentNo: '1005561234', documentCategory: 'O' }, GRANTED)).toBeNull()
    expect(posInvoiceAsk({ documentNo: '1005561234', documentCategory: 'X' }, GRANTED)).toBeNull()
    expect(posInvoiceAsk({ documentNo: '  ', documentCategory: 'D' }, GRANTED)).toBeNull()
  })

  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s: the link has its words', (_lang, locale) => {
    for (const key of ['posInvoice.invoice', 'posInvoice.return', 'posInvoice.title']) expect([key, hasLocaleKey(locale, key)]).toEqual([key, true])
  })
})
