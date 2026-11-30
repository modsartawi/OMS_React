/**
 * Ticket 4567 (BackOffice spec 4563) — the Give back, Settle and Re-send dialogs send only a form without a problem, in
 * the body the doors of 4564/4566 read; and a server sentence (`English · Arabic`) shows in the page's language.
 */
import { describe, expect, it } from 'vitest'
import type { ReferralSettleResult } from '@/core/models/insurance-referral-support'
import {
  actLines,
  EMPTY_GIVE_BACK,
  emptySettle,
  giveBackBody,
  giveBackProblems,
  outcomeTone,
  resendBody,
  resendProblems,
  sentenceIn,
  settleBody,
  settleShown,
  settleProblems,
} from './acts'

const long = 'x'.repeat(401)

describe('Give back', () => {
  it('needs a reason from the fixed list; the reference is optional', () => {
    expect(giveBackProblems(EMPTY_GIVE_BACK)).toEqual(['reasonMissing'])
    expect(giveBackBody(EMPTY_GIVE_BACK)).toBeNull()
    expect(giveBackProblems({ reason: 'NOPE' as never, reference: '' })).toEqual(['reasonMissing'])
    expect(giveBackBody({ reason: 'TILL_HUNG', reference: '' })).toEqual({ reason: 'TILL_HUNG', reference: '' })
    expect(giveBackBody({ reason: 'VOIDED_NO_ANSWER', reference: '  INC-20411 ' })).toEqual({ reason: 'VOIDED_NO_ANSWER', reference: 'INC-20411' })
  })

  it('a reference longer than the column (400) is refused, never clamped silently', () => {
    expect(giveBackProblems({ reason: 'TILL_HUNG', reference: long })).toEqual(['referenceTooLong'])
    expect(giveBackBody({ reason: 'TILL_HUNG', reference: long })).toBeNull()
  })
})

describe('Settle by hand', () => {
  it('needs the attempt, a verdict and who confirmed it', () => {
    expect(settleProblems(emptySettle())).toEqual(['attemptMissing', 'verdictMissing', 'referenceMissing'])
    expect(settleProblems({ attemptId: 'A', verdict: 'TOOK', reference: '   ' })).toEqual(['referenceMissing'])
    expect(settleProblems({ attemptId: 'A', verdict: 'TOOK', reference: long })).toEqual(['referenceTooLong'])
  })

  it('the reason follows from the verdict', () => {
    expect(settleBody({ attemptId: 'A', verdict: 'TOOK', reference: ' Provider desk, agent Sara ' })).toEqual({
      verdict: 'TOOK',
      reason: 'TAWUNIYA_CONFIRMED_TOOK',
      reference: 'Provider desk, agent Sara',
    })
    expect(settleBody({ attemptId: 'A', verdict: 'NEVER_REACHED', reference: 'Call 10:20' })).toEqual({
      verdict: 'NEVER_REACHED',
      reason: 'TAWUNIYA_CONFIRMED_NEVER',
      reference: 'Call 10:20',
    })
    expect(settleBody(emptySettle('A'))).toBeNull()
  })
})

describe('Re-send', () => {
  it('carries RESEND and an optional reference', () => {
    expect(resendBody({ reference: '' })).toEqual({ reason: 'RESEND', reference: '' })
    expect(resendBody({ reference: ' INC-9 ' })).toEqual({ reason: 'RESEND', reference: 'INC-9' })
    expect(resendProblems({ reference: long })).toEqual(['referenceTooLong'])
    expect(resendBody({ reference: long })).toBeNull()
  })
})

describe('what the dialogs show', () => {
  it('the lines still held, or not known to be taken', () => {
    const m = (serviceId: string, outstanding: number, pending: number) => ({ serviceId, itemNumber: '', dispensed: 0, pending, cancelled: 0, outstanding })
    expect(actLines({ medications: [m('1', 60, 0), m('2', 0, 0), m('3', 0, 2)] }).map((x) => x.serviceId)).toEqual(['1', '3'])
  })

  it('a server sentence in the page’s language', () => {
    const s = 'Invoice T1 completed at store P077: return the invoice at the store. · اكتملت الفاتورة T1 في الفرع P077: أرجِع الفاتورة في الفرع.'
    expect(sentenceIn(s, 'en')).toBe('Invoice T1 completed at store P077: return the invoice at the store.')
    expect(sentenceIn(s, 'ar')).toBe('اكتملت الفاتورة T1 في الفرع P077: أرجِع الفاتورة في الفرع.')
    expect(sentenceIn('Unexpected API error (HTTP 500)', 'ar')).toBe('Unexpected API error (HTTP 500)')
    expect(sentenceIn('English only · ', 'ar')).toBe('English only')
  })

  it('an outcome’s tone', () => {
    expect(['GIVEN_BACK', 'NEVER_REACHED', 'RESENT', 'SETTLED_TOOK'].map(outcomeTone)).toEqual(['ok', 'ok', 'ok', 'ok'])
    expect(['UNRESOLVED', 'COMPLETED_RETURN_IT', 'OPEN_ON_TILL', 'STORE_UNREACHABLE', 'NOT_IN_FLEET'].map(outcomeTone)).toEqual(['warn', 'warn', 'warn', 'warn', 'warn'])
    expect(['NOTHING_OUTSTANDING', 'SOMETHING_NEW'].map(outcomeTone)).toEqual(['mute', 'mute'])
  })

  it('another act running, or the call still answering, is a wait: amber (code review)', () => {
    expect(['ACT_IN_PROGRESS', 'CALL_IN_FLIGHT'].map(outcomeTone)).toEqual(['warn', 'warn'])
  })
})

describe('a settle’s answer (code review)', () => {
  const settled = (outcome: string, giveBack: ReferralSettleResult['giveBack'] = null): ReferralSettleResult => ({
    attemptId: 'A1',
    trxNumber: 'T1',
    verdict: 'TOOK',
    outcome,
    message: 'x · y',
    storeReads: [],
    giveBack,
  })

  it('"took it" while another act holds the invoice: settled, with the give-back not done', () => {
    expect(settleShown(settled('ACT_IN_PROGRESS'))).toEqual({ outcome: 'SETTLED_TOOK', giveBackBlocked: true })
  })

  it('any other answer reads as itself', () => {
    expect(settleShown(settled('NEVER_REACHED'))).toEqual({ outcome: 'NEVER_REACHED', giveBackBlocked: false })
    expect(settleShown(settled('OPEN_ON_TILL'))).toEqual({ outcome: 'OPEN_ON_TILL', giveBackBlocked: false })
  })
})
