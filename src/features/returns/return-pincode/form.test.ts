/**
 * BackOffice ticket 4541 (spec 4536 D9) — what the page offers and what it sends. Show and hide only: the server decides
 * every verdict (Send re-runs it and never trusts Check), so nothing here judges an invoice, an age or a mobile.
 */
import { describe, expect, it } from 'vitest'
import type { ReturnPincodeInvoice } from '@/core/models/return-pincode'
import { ageDays, canLoad, checkBody, checkRequest, defaultPincodeType, pincodeTypeChoices, sendCommit } from './form'

const invoice = (over: Partial<ReturnPincodeInvoice> = {}): ReturnPincodeInvoice => ({
  storeCode: 'S101',
  trxNumber: '20261102000123',
  documentType: 'Cash',
  refDocumentType: '',
  isSalesInvoice: true,
  soldAt: '2026-11-02T14:30:00',
  hoursSinceSale: 186,
  returnWindowHours: 168,
  isWithinReturnWindow: false,
  memberMobile: '0559876543',
  isNewPos: true,
  ...over,
})

describe('Load needs a store and an invoice number', () => {
  it('both, once trimmed', () => {
    expect(canLoad(' S101 ', '20261102000123')).toBe(true)
    expect(canLoad('', '20261102000123')).toBe(false)
    expect(canLoad('S101', '   ')).toBe(false)
  })
})

describe('within time / after time', () => {
  it('after time is offered only with the AFTERTIME grant', () => {
    expect(pincodeTypeChoices(true)).toEqual(['I', 'A'])
    expect(pincodeTypeChoices(false)).toEqual(['I'])
  })

  it('defaults to within inside the window, after outside it', () => {
    expect(defaultPincodeType(invoice({ isWithinReturnWindow: true }), true)).toBe('I')
    expect(defaultPincodeType(invoice({ isWithinReturnWindow: false }), true)).toBe('A')
  })

  it('never defaults to a choice the page does not offer (the server answers within-time outside the window)', () => {
    expect(defaultPincodeType(invoice({ isWithinReturnWindow: false }), false)).toBe('I')
  })
})

// Review finding 8: Load of an out-of-window invoice used to Check twice - first with the stale 'I', then with the 'A' an
// effect set afterwards. The type Check uses is derived from the loaded invoice itself, so the first Check is the right one.
describe('the Check request follows the loaded invoice from its first render', () => {
  const outside = invoice({ isWithinReturnWindow: false })

  it('nothing chosen yet: the invoice’s own default, so an out-of-window invoice is checked once, as after-time', () => {
    expect(checkRequest(outside, null, true)?.pincodeType).toBe('A')
    expect(checkRequest(invoice({ isWithinReturnWindow: true }), null, true)?.pincodeType).toBe('I')
  })

  it('without the after-time grant it is checked as within-time, and the server’s RTP-00016 refusal is what shows', () => {
    expect(checkRequest(outside, null, false)?.pincodeType).toBe('I')
  })

  it('the agent’s choice wins once made, but never a choice the page does not offer', () => {
    expect(checkRequest(outside, 'I', true)?.pincodeType).toBe('I')
    expect(checkRequest(outside, 'A', false)?.pincodeType).toBe('I')
  })

  it('no invoice, no Check', () => {
    expect(checkRequest(null, null, true)).toBeNull()
  })
})

describe('the age against the window, in days', () => {
  it('one decimal, from the server’s hours', () => {
    expect(ageDays(186)).toBe(7.8)
    expect(ageDays(168)).toBe(7)
    expect(ageDays(0.5)).toBe(0)
  })
})

describe('Check sends the loaded invoice and the chosen type, no mobile', () => {
  it('the loaded invoice’s own keys', () => {
    expect(checkBody(invoice(), 'A')).toEqual({ storeCode: 'S101', trxNumber: '20261102000123', mobile: '', pincodeType: 'A' })
  })
})

describe('Send', () => {
  const ready = { invoice: invoice(), mobile: ' 0501234567 ', pincodeType: 'I' as const, canAfterTime: false, pending: false }

  it('sends the loaded invoice, the trimmed mobile and the type', () => {
    expect(sendCommit(ready)).toEqual({
      canSend: true,
      body: { storeCode: 'S101', trxNumber: '20261102000123', mobile: '0501234567', pincodeType: 'I' },
    })
  })

  it('waits for a loaded invoice and a typed mobile, and never sends twice at once', () => {
    expect(sendCommit({ ...ready, invoice: null }).canSend).toBe(false)
    expect(sendCommit({ ...ready, mobile: '  ' }).canSend).toBe(false)
    expect(sendCommit({ ...ready, pending: true })).toEqual({ canSend: false, body: null })
  })

  it('does not judge the mobile: a short one goes to the server, which answers RTP-00012', () => {
    expect(sendCommit({ ...ready, mobile: '05' }).canSend).toBe(true)
  })

  it('an after-time choice is sent only while it is offered', () => {
    expect(sendCommit({ ...ready, pincodeType: 'A', canAfterTime: false }).canSend).toBe(false)
    expect(sendCommit({ ...ready, pincodeType: 'A', canAfterTime: true }).body?.pincodeType).toBe('A')
  })
})
