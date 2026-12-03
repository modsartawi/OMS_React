/**
 * Ticket 1012 (BackOffice spec 4649) — `GET InsuranceInvoiceLookup`'s answer, as 4650 + 4651 built it, read field by field:
 * each row's state, returned and undispense codes reach the screen as their words, and a null undispense reads blank.
 */
import { describe, expect, it } from 'vitest'
import type { TFunction } from 'i18next'
import { readPage } from './wire'
import { returnedText, stateText, undispenseText } from './words'

// The page's `t` stand-in: the key it was asked for, so the test reads which words a code reaches.
const t = ((key: string) => `[${key}]`) as unknown as TFunction

const ROW = {
  transactionId: 'TRX-1',
  storeId: 'P077',
  receiptNumber: 'R-0042',
  openedAt: '2026-12-01T10:15:00',
  completedAt: '2026-12-01T10:20:00',
  status: 'COMPLETED',
  state: 'Invoiced',
  payerCode: 'BUPA',
  actionType: '1',
  insuranceType: 'NPHIES',
  approvalNumber: 'PA-9',
  authorizationId: 'AUTH-7',
  patientId: '1012345678',
  grandTotal: 152.5,
  returned: 'Fully',
  returns: [{ transactionId: 'TRX-2', receiptNumber: 'R-0050', storeId: 'P077', completedAt: '2026-12-02T09:00:00', grandTotal: -152.5, extra: 'dropped' }],
  undispense: 'Ready',
  linkKind: 'undispense',
  episodeNumber: null,
  patientName: 'never kept',
}

describe('rows map from the wire', () => {
  it('keeps the agreed fields, drops the rest, and reads asOf and truncated', () => {
    const page = readPage({ asOf: '2026-12-04T09:00:00', truncated: true, rows: [ROW] })
    expect(page.asOf).toBe('2026-12-04T09:00:00')
    expect(page.truncated).toBe(true)
    expect(page.rows[0]).toEqual({
      transactionId: 'TRX-1',
      storeId: 'P077',
      receiptNumber: 'R-0042',
      openedAt: '2026-12-01T10:15:00',
      completedAt: '2026-12-01T10:20:00',
      status: 'COMPLETED',
      state: 'Invoiced',
      payerCode: 'BUPA',
      actionType: '1',
      insuranceType: 'NPHIES',
      approvalNumber: 'PA-9',
      authorizationId: 'AUTH-7',
      patientId: '1012345678',
      grandTotal: 152.5,
      returned: 'Fully',
      returns: [{ transactionId: 'TRX-2', receiptNumber: 'R-0050', storeId: 'P077', completedAt: '2026-12-02T09:00:00', grandTotal: -152.5 }],
      undispense: 'Ready',
      linkKind: 'undispense',
      episodeNumber: null,
    })
  })

  it('a missing answer is an empty, untruncated page; a missing field reads empty, never undefined', () => {
    expect(readPage(undefined)).toEqual({ asOf: '', truncated: false, rows: [] })
    const row = readPage({ rows: [{}] }).rows[0]
    expect(row).toMatchObject({ transactionId: '', completedAt: null, grandTotal: 0, returns: [], undispense: null, linkKind: 'none', episodeNumber: null, returned: '' })
  })

  it('an unknown link kind reads as none, so it never draws a link', () => {
    expect(readPage({ rows: [{ ...ROW, linkKind: 'elsewhere' }] }).rows[0].linkKind).toBe('none')
  })

  it('a blank undispense or episode reads null', () => {
    expect(readPage({ rows: [{ ...ROW, undispense: '', episodeNumber: '' }] }).rows[0]).toMatchObject({ undispense: null, episodeNumber: null })
  })
})

describe('the codes in words', () => {
  it('state: Invoiced, Open at store, Voided; any other code is shown raw', () => {
    expect(['Invoiced', 'OpenAtStore', 'Voided'].map((s) => stateText(t, s))).toEqual(['[state.Invoiced]', '[state.OpenAtStore]', '[state.Voided]'])
    expect(stateText(t, 'PARKED')).toBe('PARKED')
  })

  it('returned: Not, Partly, Fully; an unknown one has the unknown words', () => {
    expect(['Not', 'Partly', 'Fully', 'x'].map((r) => returnedText(t, r))).toEqual(['[returned.Not]', '[returned.Partly]', '[returned.Fully]', '[returned.unknown]'])
  })

  it('undispense: Ready, Pending, Failed, Done; a null one is blank', () => {
    expect(['Ready', 'Pending', 'Failed', 'Done'].map((u) => undispenseText(t, u))).toEqual([
      '[undispense.Ready]',
      '[undispense.Pending]',
      '[undispense.Failed]',
      '[undispense.Done]',
    ])
    expect(undispenseText(t, null)).toBe('')
  })
})
