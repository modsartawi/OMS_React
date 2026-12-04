/**
 * Ticket 1013 (BackOffice spec 4695) — the search rows and the console header map from the wire, field by field, and their
 * codes read as words: kind, state, origin and returned. The answers are the prototype's transactions as the doors 4696 /
 * 4697 are to serve them (`__fixtures__/door`). An unknown code is shown raw; a missing field reads empty, never throws.
 */
import { describe, expect, it } from 'vitest'
import i18n from '@/core/i18n'
import { consoleAnswer, fixture, searchAnswer } from './__fixtures__/door'
import { readConsole, readSearchPage } from './wire'
import { kindText, matchedAsText, originText, returnedText, stateText } from './words'

const t = i18n.getFixedT('en', 'pos-transactions')

describe('the search rows', () => {
  const page = readSearchPage(searchAnswer([fixture('B'), fixture('D'), fixture('EXR'), fixture('EXS'), fixture('C'), fixture('F'), fixture('G')], ['mobile'], true))
  const row = (receipt: string) => page.rows.find((r) => r.receiptNumber === receipt)!

  it('carry matchedAs and truncated', () => {
    expect(page.matchedAs).toEqual(['mobile'])
    expect(page.truncated).toBe(true)
    expect(page.rows).toHaveLength(7)
  })

  it('a delivery-billed sale, partly returned', () => {
    const b = row('P001-0091-008812')
    expect(b).toMatchObject({ storeId: 'P001', kind: 'Sale', state: 'Invoiced', origin: 'Delivery', returned: 'Partly', insured: false, mobile: '0551234567' })
    expect([kindText(t, b.kind), stateText(t, b.state), originText(t, b.origin), returnedText(t, b.returned)]).toEqual(['Sale', 'Invoiced', 'Delivery', 'Partly'])
  })

  it('a return, and both legs of an exchange', () => {
    expect(kindText(t, row(fixture('D').header.receiptNumber).kind)).toBe('Return')
    expect(kindText(t, row(fixture('EXR').header.receiptNumber).kind)).toBe('Exchange return')
    expect(kindText(t, row(fixture('EXS').header.receiptNumber).kind)).toBe('Exchange sale')
  })

  it('an insured sale fully returned, a voided call-center pickup, a suspended basket', () => {
    const c = row(fixture('C').header.receiptNumber)
    expect([c.insured, returnedText(t, c.returned)]).toEqual([true, 'Fully'])
    const f = row(fixture('F').header.receiptNumber)
    expect([stateText(t, f.state), originText(t, f.origin)]).toEqual(['Voided', 'Call center'])
    expect(stateText(t, row(fixture('G').header.receiptNumber).state)).toBe('Open at store')
  })

  it('an unknown code is shown raw; a field left out reads empty', () => {
    const odd = readSearchPage({ matchedAs: ['receipt', 'zatca'], rows: [{ transactionId: 'T1', kind: 'Training', state: 'ARCHIVED', origin: 'KIOSK', returned: 'Maybe' }] })
    const r = odd.rows[0]
    expect([kindText(t, r.kind), stateText(t, r.state), originText(t, r.origin), returnedText(t, r.returned)]).toEqual(['Training', 'ARCHIVED', 'KIOSK', 'Maybe'])
    expect(r).toMatchObject({ receiptNumber: '', completedAt: null, mobile: null, itemCount: 0, grandTotal: 0, insured: false })
    expect(odd.truncated).toBe(false)
    expect(readSearchPage(null)).toEqual({ matchedAs: [], truncated: false, rows: [] })
  })
})

describe('the Matched as chip', () => {
  it('names every key the server matched, and only those it names', () => {
    expect(matchedAsText(t, ['mobile'])).toBe('Matched as: mobile')
    expect(matchedAsText(t, ['receipt', 'zatca'])).toBe('Matched as: receipt no. · ZATCA invoice no.')
    expect(matchedAsText(t, ['delivery', 'order', 'transactionId'])).toBe('Matched as: delivery no. · order no. · TransactionId')
    expect(matchedAsText(t, ['billing'])).toBe('Matched as: billing')
    expect(matchedAsText(t, [])).toBe('Matched nothing')
  })
})

describe('the console header', () => {
  it('a sale: identity, times, operator, shift, loyalty, ZATCA and the money split', () => {
    const a = fixture('A')
    const c = readConsole(consoleAnswer(a))
    const h = c.header
    expect(h).toMatchObject({
      transactionId: a.header.transactionId,
      receiptNumber: '1208-0003-104417',
      storeId: '1208',
      registerId: a.header.registerId,
      kind: 'Sale',
      state: 'Invoiced',
      origin: 'WalkIn',
      loyaltyMobile: '0551234567',
      loyaltyId: '9100023456',
      loyaltyTier: 'GOLD',
      loyaltyUnverified: false,
      invoiceNumber: a.receipt!.invoiceNumber,
      sequentialNumber: a.receipt!.sequentialNumber,
      reprintCount: 1,
      currency: 'SAR',
    })
    expect([kindText(t, h.kind), stateText(t, h.state), originText(t, h.origin)]).toEqual(['Sale', 'Invoiced', 'Walk-in'])
    expect(h.grandTotal).toBe(a.header.grandTotal)
    expect(h.netValue + h.taxValue).toBeCloseTo(h.grandTotal, 2)
    expect(c.lines).toHaveLength(a.lines.length)
    expect(c.lines[0].conditions.length).toBeGreaterThan(0)
    expect(c.conditions).toHaveLength(a.conditions.length)
    expect(c.tenders.map((x) => x.tenderType)).toEqual(a.tenders.map((x) => x.tenderType))
  })

  it('an open basket with no receipt, no tender and no loyalty: the absences read as null and empty', () => {
    const c = readConsole(consoleAnswer(fixture('H')))
    expect(c.header).toMatchObject({ state: 'OpenAtStore', completedAt: null, invoiceNumber: null, sequentialNumber: null, zatcaQrBase64: null, loyaltyMobile: null })
    expect(c.tenders).toEqual([])
  })

  it('the mirror\'s blank strings read as absent, and a missing section is empty', () => {
    const c = readConsole({ header: { transactionId: 'T', originalTransactionId: '', exchangeGroupId: '', loyaltyMobile: '', completedAt: '' } })
    expect(c.header).toMatchObject({ originalTransactionId: null, exchangeGroupId: null, loyaltyMobile: null, completedAt: null })
    expect([c.lines, c.conditions, c.tenders]).toEqual([[], [], []])
  })
})
