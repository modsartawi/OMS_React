/**
 * Ticket 4567 (BackOffice spec 4563) — the case's banner and its button are drawn from the server's `allowedAction`, one
 * per invoice, and never re-derived: each of the seven actions maps to its banner and button state, an action the page
 * does not know offers nothing, and without the Act grant every act's button is disabled with "needs the Act grant".
 */
import { describe, expect, it } from 'vitest'
import { REFERRAL_ACTIONS, type ReferralCaseInvoice } from '@/core/models/insurance-referral-support'
import { bannerFor, caseBanners, settleAttempts } from './banner'

const attempt = (attemptId: string, action = 'DISPENSE') => ({ attemptId, action, at: '2026-11-30T09:12:00', callOver: true, unjudged: true, quantity: 2 })

function invoice(allowedAction: string, over: Partial<ReferralCaseInvoice> = {}): ReferralCaseInvoice {
  return {
    trxNumber: 'P077-0412-88231',
    storeCode: 'P077',
    status: 'HELD',
    hqInvoiceState: 'NOT_AT_HQ',
    amount: null,
    patientShare: null,
    creditNotes: [],
    medications: [],
    storeRead: null,
    storeState: '',
    pendingAttempts: allowedAction === 'Settle' ? [attempt('01JD7K')] : [],
    allowedAction,
    allowedActionMessage: '',
    ...over,
  }
}

const shape = (allowedAction: string, canAct: boolean) => {
  const b = bannerFor(invoice(allowedAction), canAct)
  return { action: b.action, tone: b.tone, button: b.button }
}

describe('each allowed action maps to its banner and button (holding Act)', () => {
  it.each([
    ['GiveBack', 'bad', { kind: 'giveBack', enabled: true, why: null }],
    ['ReturnInstead', 'warn', { kind: 'giveBack', enabled: false, why: 'completed' }],
    ['VoidAtTill', 'warn', { kind: 'giveBack', enabled: false, why: 'openOnTill' }],
    ['Settle', 'warn', { kind: 'settle', enabled: true, why: null }],
    ['Resend', 'bad', { kind: 'resend', enabled: true, why: null }],
    ['StoreUnreachable', 'bad', { kind: 'readAgain', enabled: true, why: null }],
    ['Nothing', 'ok', null],
  ] as const)('%s', (action, tone, button) => {
    expect(shape(action, true)).toEqual({ action, tone, button })
  })

  it('covers every action the server names', () => {
    expect([...REFERRAL_ACTIONS].sort()).toEqual(['GiveBack', 'Nothing', 'Resend', 'ReturnInstead', 'Settle', 'StoreUnreachable', 'VoidAtTill'])
  })
})

describe('a missing Act disables every act, saying why', () => {
  it.each(['GiveBack', 'Settle', 'Resend'] as const)('%s → disabled, needs the Act grant', (action) => {
    const b = bannerFor(invoice(action), false)
    expect(b.button).toMatchObject({ enabled: false, why: 'needsAct' })
  })

  it('a refusal the store gave still says the store’s reason, not the grant', () => {
    expect(bannerFor(invoice('ReturnInstead'), false).button).toMatchObject({ enabled: false, why: 'completed' })
    expect(bannerFor(invoice('VoidAtTill'), false).button).toMatchObject({ enabled: false, why: 'openOnTill' })
  })

  it('reading the store again is a read: View is enough', () => {
    expect(bannerFor(invoice('StoreUnreachable'), false).button).toEqual({ kind: 'readAgain', enabled: true, why: null })
  })

  it('nothing to do shows no button either way', () => {
    expect(bannerFor(invoice('Nothing'), false).button).toBeNull()
  })
})

describe('the client never re-derives the rule', () => {
  it('an action the page does not know, or none, offers nothing', () => {
    for (const action of ['', 'Undispense', 'giveback']) {
      const b = bannerFor(invoice(action), true)
      expect([action, b.action, b.tone, b.button]).toEqual([action, 'unknown', 'mute', null])
    }
  })

  it('the store’s state does not change the server’s verdict', () => {
    const b = bannerFor(invoice('GiveBack', { storeState: 'Completed', hqInvoiceState: 'COMPLETED' }), true)
    expect(b.button).toEqual({ kind: 'giveBack', enabled: true, why: null })
    const r = bannerFor(invoice('ReturnInstead', { storeState: 'NeverCompleted' }), true)
    expect(r.button).toMatchObject({ enabled: false, why: 'completed' })
  })

  it('a settle needs a PENDING hand-over to name: none → disabled', () => {
    expect(bannerFor(invoice('Settle', { pendingAttempts: [] }), true).button).toEqual({ kind: 'settle', enabled: false, why: 'noAttempt' })
    expect(bannerFor(invoice('Settle', { pendingAttempts: [attempt('01JD7Q', 'CANCEL')] }), true).button).toMatchObject({ enabled: false, why: 'noAttempt' })
  })

  it('a settle names only DISPENSE attempts (4566 settles hand-overs only)', () => {
    expect(settleAttempts(invoice('Settle', { pendingAttempts: [attempt('A', 'CANCEL'), attempt('B'), attempt('C')] })).map((a) => a.attemptId)).toEqual(['B', 'C'])
  })
})

describe('the case’s banners', () => {
  it('one per invoice, the ones to act on first, carrying the invoice and its store', () => {
    const banners = caseBanners(
      [invoice('Nothing', { trxNumber: 'T1' }), invoice('ReturnInstead', { trxNumber: 'T2', storeCode: 'R014' }), invoice('GiveBack', { trxNumber: 'T3' })],
      true,
    )
    expect(banners.map((b) => [b.action, b.trxNumber, b.storeCode])).toEqual([
      ['GiveBack', 'T3', 'P077'],
      ['ReturnInstead', 'T2', 'R014'],
    ])
  })

  it('every invoice with nothing to do: one “nothing to do” banner', () => {
    const banners = caseBanners([invoice('Nothing', { trxNumber: 'T1' }), invoice('Nothing', { trxNumber: 'T2' })], true)
    expect(banners.map((b) => [b.action, b.button])).toEqual([['Nothing', null]])
  })

  it('no invoice at all: one “nothing to do” banner', () => {
    expect(caseBanners([], true).map((b) => b.action)).toEqual(['Nothing'])
  })
})
