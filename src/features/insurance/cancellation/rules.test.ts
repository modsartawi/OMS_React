/**
 * oms 1060 (BackOffice spec 4960) — the pages' pure rules: what blocks a request, a rejection, a reason or a figures range;
 * the bodies sent; a wait in words (overdue is SAID); who may withdraw; reasons in the page language.
 */
import { describe, expect, it } from 'vitest'
import {
  ageOf,
  canWithdraw,
  dayOf,
  figuresRangeBlock,
  invoiceSearchBlock,
  noteBlock,
  raiseBlock,
  raiseBody,
  reasonFormBlock,
  reasonLabel,
  rejectBlock,
  waitWords,
} from './rules'
import type { IcInvoice, IcReason, IcRequest } from './wire'

const REASONS: IcReason[] = [
  { listKind: 'REQUEST', code: 'WRONG_DATA', nameEn: 'Wrong data entered at the till', nameAr: 'بيانات خاطئة', isActive: true, sortOrder: 1, needsNote: false },
  { listKind: 'REQUEST', code: 'OTHER', nameEn: 'Other', nameAr: 'سبب آخر', isActive: true, sortOrder: 9, needsNote: true },
]

const invoice = (over: Partial<IcInvoice> = {}): IcInvoice => ({
  store: 'P101',
  machine: '01',
  trxNumber: 'P1010120261201093000',
  day: '2026-12-01T00:00:00',
  closedAt: '2026-12-01T09:30:00',
  payerCode: 'BUPA',
  payerName: 'Bupa Arabia',
  amount: 230,
  patientShare: 30,
  insuranceShare: 200,
  currency: 'SAR',
  hasOpenRequest: false,
  ...over,
})

const request = (over: Partial<IcRequest> = {}) =>
  ({ requestId: 'R1', store: 'P101', state: 'Waiting', overdue: false, dueTime: '2026-12-03T09:00:00', ageHours: 5, ...over }) as IcRequest

describe('a request', () => {
  it('🚩 cannot be sent without an invoice, a reason, or OTHER without a note', () => {
    expect(raiseBlock({ invoice: null, reasonCode: 'WRONG_DATA', note: '' }, REASONS)).toBe('invoice')
    expect(raiseBlock({ invoice: invoice(), reasonCode: '', note: 'a note' }, REASONS)).toBe('reason')
    expect(raiseBlock({ invoice: invoice(), reasonCode: 'OTHER', note: '   ' }, REASONS)).toBe('note')
    expect(raiseBlock({ invoice: invoice(), reasonCode: 'OTHER', note: 'The payer changed' }, REASONS)).toBeNull()
    expect(raiseBlock({ invoice: invoice(), reasonCode: 'WRONG_DATA', note: '' }, REASONS)).toBeNull()
  })

  it('cannot be sent for an invoice that already has one waiting, a reason not on the list, or a note over 400', () => {
    expect(raiseBlock({ invoice: invoice({ hasOpenRequest: true }), reasonCode: 'WRONG_DATA', note: '' }, REASONS)).toBe('open')
    expect(raiseBlock({ invoice: invoice(), reasonCode: 'RETIRED', note: '' }, REASONS)).toBe('reason')
    expect(raiseBlock({ invoice: invoice(), reasonCode: 'WRONG_DATA', note: 'x'.repeat(401) }, REASONS)).toBe('tooLong')
  })

  it('sends the invoice’s store, number and day, the reason and the note trimmed', () => {
    expect(raiseBody(invoice(), 'OTHER', '  The payer changed ')).toEqual({
      store: 'P101',
      trxNumber: 'P1010120261201093000',
      day: '2026-12-01',
      reasonCode: 'OTHER',
      note: 'The payer changed',
    })
  })

  it('the invoice search needs a number, or a day', () => {
    expect(invoiceSearchBlock('number', '  ', '')).toBe('number')
    expect(invoiceSearchBlock('number', 'P101-1', '')).toBeNull()
    expect(invoiceSearchBlock('day', '', '')).toBe('day')
    expect(invoiceSearchBlock('day', '', '2026-12-01')).toBeNull()
  })
})

describe('a rejection', () => {
  const REJECTIONS: IcReason[] = [
    { ...REASONS[0], listKind: 'REJECTION', code: 'ALREADY_CLAIMED' },
    { ...REASONS[1], listKind: 'REJECTION' },
  ]
  it('🚩 cannot be saved without a reason; OTHER needs a note', () => {
    expect(rejectBlock('', 'words', REJECTIONS)).toBe('reason')
    expect(rejectBlock('OTHER', '', REJECTIONS)).toBe('note')
    expect(rejectBlock('ALREADY_CLAIMED', '', REJECTIONS)).toBeNull()
    expect(rejectBlock('OTHER', 'Claimed twice', REJECTIONS)).toBeNull()
  })

  it('an execute or a withdrawal note is optional, never over 400', () => {
    expect(noteBlock('')).toBeNull()
    expect(noteBlock('x'.repeat(401))).toBe('tooLong')
  })
})

describe('a wait in words', () => {
  it('🚩 an overdue waiting request says so, with its due day; a waiting one its due day; an answered one nothing', () => {
    expect(waitWords(request({ overdue: true }))).toEqual({ key: 'overdue', due: '2026-12-03', sev: 'bad' })
    expect(waitWords(request())).toEqual({ key: 'due', due: '2026-12-03', sev: 'warn' })
    expect(waitWords(request({ state: 'Executed', overdue: false }))).toBeNull()
  })

  it('an age is days and hours', () => {
    expect(ageOf(5)).toEqual({ days: 0, hours: 5 })
    expect(ageOf(53)).toEqual({ days: 2, hours: 5 })
    expect(ageOf(-1)).toEqual({ days: 0, hours: 0 })
  })

  it('a server stamp’s day; none for the server’s 0001-01-01', () => {
    expect(dayOf('2026-12-03T09:00:00')).toBe('2026-12-03')
    expect(dayOf('0001-01-01T00:00:00')).toBe('')
  })
})

describe('who may withdraw', () => {
  it('the raise grant on the request’s store, while it waits', () => {
    const access = { canRaise: true, canAnswer: false, canViewAll: false, stores: ['P101'] }
    expect(canWithdraw(request(), access)).toBe(true)
    expect(canWithdraw(request({ state: 'Rejected' }), access)).toBe(false)
    expect(canWithdraw(request({ store: 'P202' }), access)).toBe(false)
    expect(canWithdraw(request(), { ...access, canRaise: false })).toBe(false)
    expect(canWithdraw(request(), undefined)).toBe(false)
  })
})

describe('reasons', () => {
  it('in the page language: the Arabic on an Arabic page, else the English', () => {
    expect(reasonLabel(REASONS[1], 'ar')).toBe('سبب آخر')
    expect(reasonLabel(REASONS[1], 'en')).toBe('Other')
    expect(reasonLabel({ ...REASONS[1], nameAr: '' }, 'ar')).toBe('Other')
  })

  it('a new reason needs a code of A-Z, 0-9 and _, both names, a whole order', () => {
    const ok = { code: 'NEW_ONE', nameEn: 'New', nameAr: 'جديد', sortOrder: '3' }
    expect(reasonFormBlock(ok, true)).toBeNull()
    expect(reasonFormBlock({ ...ok, code: 'new one' }, true)).toBe('code')
    expect(reasonFormBlock({ ...ok, nameEn: ' ' }, true)).toBe('nameEn')
    expect(reasonFormBlock({ ...ok, nameAr: '' }, true)).toBe('nameAr')
    expect(reasonFormBlock({ ...ok, nameEn: 'x'.repeat(101) }, true)).toBe('tooLong')
    expect(reasonFormBlock({ ...ok, sortOrder: '1.5' }, true)).toBe('sortOrder')
    // A change never touches the code.
    expect(reasonFormBlock({ ...ok, code: '' }, false)).toBeNull()
  })
})

describe('the figures’ range', () => {
  it('ends on or after its start, and covers at most 400 days', () => {
    expect(figuresRangeBlock('', '')).toBeNull()
    expect(figuresRangeBlock('2026-12-01', '2026-11-30')).toBe('order')
    expect(figuresRangeBlock('2025-01-01', '2026-12-01')).toBe('tooLong')
    expect(figuresRangeBlock('2026-09-01', '2026-12-01')).toBeNull()
  })
})
