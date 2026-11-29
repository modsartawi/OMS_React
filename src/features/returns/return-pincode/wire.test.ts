/**
 * BackOffice ticket 4541 — the return-pincode doors' answers (BackOffice 4540 `## Contract`), read field by field: nothing
 * is spread from the wire, a missing text is '', a missing number 0, a flag that is not `true` is false.
 */
import { describe, expect, it } from 'vitest'
import { readCheck, readInvoice, readSent } from './wire'

describe('the invoice summary', () => {
  it('reads the contract’s example', () => {
    expect(
      readInvoice({
        storeCode: 'S101',
        trxNumber: '20261102000123',
        documentType: 'Insurance',
        refDocumentType: '',
        isSalesInvoice: true,
        soldAt: '2026-11-02T14:30:00',
        hoursSinceSale: 186.0,
        returnWindowHours: 168,
        isWithinReturnWindow: false,
        memberMobile: '0559876543',
        isNewPos: true,
        extra: 'dropped',
      }),
    ).toEqual({
      storeCode: 'S101',
      trxNumber: '20261102000123',
      documentType: 'Insurance',
      refDocumentType: '',
      isSalesInvoice: true,
      soldAt: '2026-11-02T14:30:00',
      hoursSinceSale: 186,
      returnWindowHours: 168,
      isWithinReturnWindow: false,
      memberMobile: '0559876543',
      isNewPos: true,
    })
  })

  it('a sale with no member mobile (null) reads as blank; a non-object reads as empty', () => {
    expect(readInvoice({ memberMobile: null }).memberMobile).toBe('')
    expect(readInvoice(null)).toMatchObject({ storeCode: '', hoursSinceSale: 0, isNewPos: false, isWithinReturnWindow: false })
  })
})

describe('the Check verdict', () => {
  it('allowed and refused', () => {
    expect(readCheck({ allowed: true, errorCode: null, message: null })).toEqual({ allowed: true, errorCode: null, message: null })
    expect(readCheck({ allowed: false, errorCode: 'RTP-00009', message: 'Not open.' })).toEqual({
      allowed: false,
      errorCode: 'RTP-00009',
      message: 'Not open.',
    })
  })

  it('anything not an explicit allowed:true is a refusal (fails closed)', () => {
    expect(readCheck({ allowed: 'yes' }).allowed).toBe(false)
    expect(readCheck(undefined)).toEqual({ allowed: false, errorCode: null, message: null })
  })
})

describe('the sent pincode', () => {
  it('reads the five fields', () => {
    expect(readSent({ storeCode: 'S101', trxNumber: 'T1', pincode: '123456', mobile: '0501234567', pincodeType: 'I' })).toEqual({
      storeCode: 'S101',
      trxNumber: 'T1',
      pincode: '123456',
      mobile: '0501234567',
      pincodeType: 'I',
    })
  })
})
