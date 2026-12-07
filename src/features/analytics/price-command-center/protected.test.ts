/**
 * oms 1055 (BackOffice spec 4922) — the Protected tab's rules: the review date, which entries are in force, the refusals
 * in words, and what a confirmed or declined offer does to the lists on screen.
 */
import { describe, expect, it } from 'vitest'
import { ApiError } from '@/core/api'
import type { ProtectedEntryView, ProtectedList, ProtectionOfferView } from '@/core/models/price-watch-protected'
import {
  offerIsGone,
  answerBody,
  entryStanding,
  isSwitchedOff,
  listRequest,
  protectBody,
  protectProblem,
  protectedViewOf,
  reasonName,
  refusalOf,
  reviewDateProblem,
  withEntry,
  withoutOffer,
  type ProtectForm,
} from './protected'

const entry = (over: Partial<ProtectedEntryView> = {}): ProtectedEntryView => ({
  entryId: 'E1',
  scopeKind: 'PRODUCT',
  scopeValue: '100012345',
  reasonCode: 'SUPPLIER_AGREEMENT',
  reasonFamily: 'BUSINESS_KNOWS_BETTER',
  reasonNameEn: 'Supplier agreement',
  reasonNameAr: 'اتفاقية مع المورد',
  note: '',
  reviewDate: '2027-06-08T00:00:00',
  isDueForReview: false,
  isLive: true,
  addedBy: 'cm1',
  addedAt: '2026-12-08T10:00:00',
  endedBy: '',
  endedAt: null,
  ownerUserId: 'cm1',
  productCount: 1,
  ...over,
})

describe('the review date', () => {
  const today = '2026-12-08'
  const max = '2027-12-08T00:00:00'

  it('is refused beyond the limit, before it is sent', () => {
    expect(reviewDateProblem('2027-12-09', today, max)).toBe('beyondLimit')
  })

  it('may be the limit itself, or any day after today up to it', () => {
    expect(reviewDateProblem('2027-12-08', today, max)).toBeNull()
    expect(reviewDateProblem('2026-12-09', today, max)).toBeNull()
  })

  it('must be after today, and given', () => {
    expect(reviewDateProblem('2026-12-08', today, max)).toBe('notAfterToday')
    expect(reviewDateProblem('2026-01-01', today, max)).toBe('notAfterToday')
    expect(reviewDateProblem('', today, max)).toBe('required')
    expect(reviewDateProblem('  ', today, max)).toBe('required')
  })
})

describe("an entry's standing", () => {
  it('stays in force past its review date — listed to review, never ended by the date', () => {
    expect(entryStanding(entry({ reviewDate: '2026-06-01T00:00:00', isDueForReview: true }))).toBe('dueForReview')
  })

  it('is in force before its date, and ended only once a person ends it', () => {
    expect(entryStanding(entry())).toBe('inForce')
    expect(entryStanding(entry({ isLive: false, endedAt: '2026-12-08T11:00:00', endedBy: 'cm1' }))).toBe('ended')
  })
})

describe('a refusal, in words', () => {
  it("names a brand or sub-category holding another manager's products — not the server's English sentence", () => {
    expect(refusalOf('PWT-00083', 'BRAND')).toBe('notYoursScope')
    expect(refusalOf('PWT-00083', 'SUBCATEGORY')).toBe('notYoursScope')
    expect(refusalOf('PWT-00083', 'PRODUCT')).toBe('notYoursProduct')
  })

  it('says a review date beyond the limit in words', () => {
    expect(refusalOf('PWT-00082', 'PRODUCT')).toBe('reviewDate')
  })

  it("has words for every refusal the tab can meet, and none for a code it does not know (the server's sentence stands)", () => {
    expect(refusalOf('PWT-00084', 'BRAND')).toBe('alreadyProtected')
    expect(refusalOf('PWT-00090', 'BRAND')).toBe('scopeEmpty')
    expect(refusalOf('PWT-00151', 'BRAND')).toBe('offerAnswered')
    expect(refusalOf('PWT-99999', 'BRAND')).toBeNull()
    expect(refusalOf(null, 'BRAND')).toBeNull()
  })
})

const offer = (over: Partial<ProtectionOfferView> = {}): ProtectionOfferView => ({
  offerId: 'O1',
  scopeKind: 'BRAND',
  scopeValue: 'VOORTMAN',
  reasonCode: 'SUPPLIER_AGREEMENT',
  reasonFamily: 'BUSINESS_KNOWS_BETTER',
  reasonNameEn: 'Supplier agreement',
  reasonNameAr: 'اتفاقية مع المورد',
  ownerUserId: 'cm1',
  status: 'OFFERED',
  offeredAt: '2026-12-08T02:00:00',
  answeredBy: '',
  answeredAt: null,
  entryId: '',
  decisionCount: 3,
  firstDecisionAt: '2026-11-01T09:00:00',
  lastDecisionAt: '2026-12-07T09:00:00',
  defaultReviewDate: '2027-06-08T00:00:00',
  maxReviewDate: '2027-12-08T00:00:00',
  decisions: [],
  ...over,
})

describe('an answered offer', () => {
  const list: ProtectedList = { defaultReviewDate: '2027-06-08T00:00:00', maxReviewDate: '2027-12-08T00:00:00', dueForReview: 1, entries: [entry()] }

  it('confirmed: its entry appears in the protected list at once, before the list is read again', () => {
    const made = entry({ entryId: 'E2', scopeKind: 'BRAND', scopeValue: 'VOORTMAN', productCount: 14 })
    const next = withEntry(list, made)
    expect(next?.entries.map((e) => e.entryId)).toEqual(['E1', 'E2'])
    expect(list.entries).toHaveLength(1) // the cached list is not mutated
    // Already there (the re-read won the race): replaced, not doubled.
    expect(withEntry(next, made)?.entries).toHaveLength(2)
    expect(withEntry(undefined, made)).toBeUndefined()
  })

  it('declined (or confirmed): it leaves the open offers', () => {
    const offers = [offer(), offer({ offerId: 'O2', scopeKind: 'SUBCATEGORY', scopeValue: 'B0312' })]
    expect(withoutOffer(offers, 'O1')?.map((o) => o.offerId)).toEqual(['O2'])
    expect(withoutOffer(undefined, 'O1')).toBeUndefined()
  })

  it('sends only the answer on a confirm or a decline, and on a change only the fields that differ from the offer', () => {
    expect(answerBody('CONFIRM')).toEqual({ answer: 'CONFIRM' })
    expect(answerBody('DECLINE')).toEqual({ answer: 'DECLINE' })
    expect(
      answerBody('CHANGE', { scopeKind: 'SUBCATEGORY', scopeValue: ' B0312 ', reason: 'PRICE_IMAGE', reviewDate: '2027-03-01', note: '  why ' }),
    ).toEqual({ answer: 'CHANGE', scopeKind: 'SUBCATEGORY', scopeValue: 'B0312', reason: 'PRICE_IMAGE', reviewDate: '2027-03-01', note: 'why' })
    expect(answerBody('CHANGE', { scopeKind: 'BRAND', scopeValue: '', reason: '', reviewDate: '', note: '' })).toEqual({
      answer: 'CHANGE',
      scopeKind: 'BRAND',
    })
  })
})

describe('a refused answer', () => {
  const refusal = (code: string) => new ApiError('business', 'x', 400, [{ errorCode: code, internalErrorCode: '', errorMessage: 'x' }])

  it("drops the offer from the screen when it is unknown, already answered or not the caller's", () => {
    for (const code of ['PWT-00150', 'PWT-00151', 'PWT-00152']) expect(offerIsGone(refusal(code))).toBe(true)
  })

  it('keeps it on any other refusal or failure', () => {
    expect(offerIsGone(refusal('PWT-00084'))).toBe(false)
    expect(offerIsGone(new ApiError('server', 'x', 500))).toBe(false)
    expect(offerIsGone(new Error('x'))).toBe(false)
  })
})

describe('protecting', () => {
  const today = '2026-12-08'
  const max = '2027-12-08T00:00:00'
  const form: ProtectForm = { scopeKind: 'BRAND', scopeValue: ' VOORTMAN ', reason: 'SUPPLIER_AGREEMENT', note: ' agreed to Q2 ', reviewDate: '2027-06-08' }

  it('sends the scope, the reason, the note and the review date, trimmed', () => {
    expect(protectProblem(form, today, max)).toBeNull()
    expect(protectBody(form)).toEqual({
      scopeKind: 'BRAND',
      scopeValue: 'VOORTMAN',
      reason: 'SUPPLIER_AGREEMENT',
      note: 'agreed to Q2',
      reviewDate: '2027-06-08',
    })
  })

  it('needs a scope value and a reason, a note within its ceiling, and a review date within the limit', () => {
    expect(protectProblem({ ...form, scopeValue: '  ' }, today, max)).toBe('scopeValueRequired')
    expect(protectProblem({ ...form, reason: '' }, today, max)).toBe('reasonRequired')
    expect(protectProblem({ ...form, note: 'x'.repeat(501) }, today, max)).toBe('noteTooLong')
    expect(protectProblem({ ...form, reviewDate: '2028-01-01' }, today, max)).toBe('beyondLimit')
  })
})

describe('the lists the tab reads', () => {
  it("reads the live list, every entry, and 'to review' as the caller's own entries past their date", () => {
    expect(listRequest('live')).toEqual({ state: 'live' })
    expect(listRequest('all')).toEqual({ state: 'all' })
    expect(listRequest('review')).toEqual({ state: 'due', mine: true })
  })

  it('opens the view the URL names (?view=), else the entries in force', () => {
    expect(protectedViewOf(new URLSearchParams('tab=protected&view=offers'))).toBe('offers')
    expect(protectedViewOf(new URLSearchParams('tab=protected&view=review'))).toBe('review')
    expect(protectedViewOf(new URLSearchParams('tab=protected&view=nope'))).toBe('live')
    expect(protectedViewOf(new URLSearchParams('tab=protected'))).toBe('live')
  })
})

describe('the switches and the two languages', () => {
  it('reads a 404 with no code as the server switch being off, and nothing else', () => {
    expect(isSwitchedOff(new ApiError('server', 'Not found', 404))).toBe(true)
    expect(isSwitchedOff(new ApiError('business', 'x', 404, [{ errorCode: 'PWT-00085', internalErrorCode: '', errorMessage: 'x' }]))).toBe(false)
    expect(isSwitchedOff(new ApiError('server', 'x', 500))).toBe(false)
    expect(isSwitchedOff(new Error('x'))).toBe(false)
  })

  it("names a reason in the reader's language, falling back to the other when it is blank", () => {
    expect(reasonName('Supplier agreement', 'اتفاقية مع المورد', 'ar')).toBe('اتفاقية مع المورد')
    expect(reasonName('Supplier agreement', 'اتفاقية مع المورد', 'en')).toBe('Supplier agreement')
    expect(reasonName('Supplier agreement', '', 'ar')).toBe('Supplier agreement')
    expect(reasonName('', 'اتفاقية', 'en')).toBe('اتفاقية')
  })
})
