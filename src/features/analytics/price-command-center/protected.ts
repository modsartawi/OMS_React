/**
 * The Protected tab's pure rules (oms 1055, BackOffice spec 4922): the review date checked before sending (the server's
 * PWT-00082 rule), an entry's standing, the refusals in words, the bodies sent, and what an answered offer does to the
 * lists on screen. No React, no `t`.
 */
import { ApiError, apiErrorCode } from '@/core/api'
import {
  PROTECTED_ERRORS,
  PROTECTED_NOTE_MAX,
  type AnswerOfferBody,
  type ProtectBody,
  type ProtectedListState,
  type OfferAnswer,
  type ProtectedEntryView,
  type ProtectedList,
  type ProtectedScope,
  type ProtectionOfferView,
} from '@/core/models/price-watch-protected'
import { toIsoDate } from '@/core/util/date-format'

/** Why a review date cannot be sent: none, not after today, or past the latest allowed. */
export type ReviewDateProblem = 'required' | 'notAfterToday' | 'beyondLimit'

/** The day part of a wire date (`2027-12-08T00:00:00` → `2027-12-08`). */
export const dayOf = (wire: string | null | undefined): string => (wire ?? '').slice(0, 10)

/** Today as the local `yyyy-MM-dd` the server compares against (no UTC: the estate keeps one wall clock). */
export const todayIso = (now: Date = new Date()): string => toIsoDate(now)

/**
 * The server's review-date rule (`PriceWatchProtectedService.ReviewDate`): given, after today, and no later than the
 * list's `maxReviewDate`. Days compare as `yyyy-MM-dd` strings.
 */
export function reviewDateProblem(value: string, today: string, maxReviewDate: string): ReviewDateProblem | null {
  const day = value.trim()
  if (!day) return 'required'
  if (day <= today) return 'notAfterToday'
  if (day > dayOf(maxReviewDate)) return 'beyondLimit'
  return null
}

/** An entry's standing on screen. Past its review date a live entry is still IN FORCE, only due for review. */
export const ENTRY_STANDINGS = ['inForce', 'dueForReview', 'ended'] as const
export type EntryStanding = (typeof ENTRY_STANDINGS)[number]

/** Only a person ends an entry: the date never does (`isLive` stays true past it). */
export function entryStanding(entry: ProtectedEntryView): EntryStanding {
  if (!entry.isLive) return 'ended'
  return entry.isDueForReview ? 'dueForReview' : 'inForce'
}

/** Every refusal the tab says in its own words (`protected.refusal.<name>` in both languages). */
export const REFUSALS = [
  'productUnknown',
  'reasonInvalid',
  'reviewDate',
  'notYoursProduct',
  'notYoursScope',
  'alreadyProtected',
  'entryUnknown',
  'entryEnded',
  'scopeUnknown',
  'scopeEmpty',
  'changeEmpty',
  'offerUnknown',
  'offerAnswered',
  'offerNotYours',
] as const
export type Refusal = (typeof REFUSALS)[number]

const BY_CODE: Record<string, Refusal> = {
  [PROTECTED_ERRORS.productUnknown]: 'productUnknown',
  [PROTECTED_ERRORS.reasonInvalid]: 'reasonInvalid',
  [PROTECTED_ERRORS.reviewDateInvalid]: 'reviewDate',
  [PROTECTED_ERRORS.alreadyProtected]: 'alreadyProtected',
  [PROTECTED_ERRORS.entryUnknown]: 'entryUnknown',
  [PROTECTED_ERRORS.entryEnded]: 'entryEnded',
  [PROTECTED_ERRORS.scopeUnknown]: 'scopeUnknown',
  [PROTECTED_ERRORS.scopeEmpty]: 'scopeEmpty',
  [PROTECTED_ERRORS.changeEmpty]: 'changeEmpty',
  [PROTECTED_ERRORS.offerUnknown]: 'offerUnknown',
  [PROTECTED_ERRORS.offerAnswered]: 'offerAnswered',
  [PROTECTED_ERRORS.offerNotYours]: 'offerNotYours',
}

/**
 * A refusal's words, by its code (the server's message is English only). PWT-00083 reads by scope: a product belongs to
 * another category manager; a brand or sub-category holds products of another one, so only the pricing lead may act on
 * it. `null` = a code this tab does not know: the server's sentence is shown as it is.
 */
export function refusalOf(code: string | null, scope: ProtectedScope): Refusal | null {
  if (code === null) return null
  if (code === PROTECTED_ERRORS.notYours) return scope === 'PRODUCT' ? 'notYoursProduct' : 'notYoursScope'
  return BY_CODE[code] ?? null
}

/**
 * A cached protected list with one entry added (or replaced, when the re-read already holds it), so a confirmed offer's
 * entry shows at once. Never mutates the cache; `undefined` (not read yet) stays so.
 */
export function withEntry(list: ProtectedList | undefined, entry: ProtectedEntryView): ProtectedList | undefined {
  if (!list) return list
  const known = list.entries.some((e) => e.entryId === entry.entryId)
  return {
    ...list,
    entries: known ? list.entries.map((e) => (e.entryId === entry.entryId ? entry : e)) : [...list.entries, entry],
  }
}

/**
 * A refused answer that says the offer is no longer there to answer: unknown (PWT-00150), already answered (PWT-00151)
 * or not the caller's (PWT-00152). It leaves the screen and the offers are read again.
 */
export function offerIsGone(err: unknown): boolean {
  const code = apiErrorCode(err)
  return code === PROTECTED_ERRORS.offerUnknown || code === PROTECTED_ERRORS.offerAnswered || code === PROTECTED_ERRORS.offerNotYours
}

/** The cached open offers without an answered one: it leaves the list at once, whatever the answer. */
export function withoutOffer(offers: ProtectionOfferView[] | undefined, offerId: string): ProtectionOfferView[] | undefined {
  return offers?.filter((o) => o.offerId !== offerId)
}

/** What a person changed on an offer before protecting (CHANGE). */
export interface OfferChange {
  scopeKind: ProtectedScope
  scopeValue: string
  reason: string
  reviewDate: string
  note: string
}

/** The answer sent: CONFIRM / DECLINE carry nothing else; CHANGE only its non-blank fields (a blank = as offered). */
export function answerBody(answer: OfferAnswer, change?: OfferChange): AnswerOfferBody {
  if (answer !== 'CHANGE' || !change) return { answer }
  const body: AnswerOfferBody = { answer, scopeKind: change.scopeKind }
  const scopeValue = change.scopeValue.trim()
  const reason = change.reason.trim()
  const reviewDate = change.reviewDate.trim()
  const note = change.note.trim()
  if (scopeValue) body.scopeValue = scopeValue
  if (reason) body.reason = reason
  if (reviewDate) body.reviewDate = reviewDate
  if (note) body.note = note
  return body
}

/** The protect form as typed. */
export type ProtectForm = ProtectBody

export type ProtectProblem = 'scopeValueRequired' | 'reasonRequired' | 'noteTooLong' | ReviewDateProblem

/** Why the form cannot be sent yet (the server's PWT-00080/00081/00082 rules, checked first), or `null`. */
export function protectProblem(form: ProtectForm, today: string, maxReviewDate: string): ProtectProblem | null {
  if (!form.scopeValue.trim()) return 'scopeValueRequired'
  if (!form.reason.trim()) return 'reasonRequired'
  if (form.note.trim().length > PROTECTED_NOTE_MAX) return 'noteTooLong'
  return reviewDateProblem(form.reviewDate, today, maxReviewDate)
}

export function protectBody(form: ProtectForm): ProtectBody {
  return {
    scopeKind: form.scopeKind,
    scopeValue: form.scopeValue.trim(),
    reason: form.reason.trim(),
    note: form.note.trim(),
    reviewDate: form.reviewDate.trim(),
  }
}

/**
 * The Protected tab's views: the entries (live, or all with the ended ones), "to review" (the caller's own entries past
 * their review date), the protected share per category, and the offers made to the caller.
 */
export const PROTECTED_VIEWS = ['live', 'all', 'review', 'share', 'offers'] as const
export type ProtectedView = (typeof PROTECTED_VIEWS)[number]
export type EntryListView = Extract<ProtectedView, 'live' | 'all' | 'review'>

/** The view the URL names (`?view=`, so a link or Back lands on it), else the entries in force. */
export function protectedViewOf(params: URLSearchParams): ProtectedView {
  return PROTECTED_VIEWS.find((v) => v === params.get('view')) ?? 'live'
}

/** `GET PriceWatch/Protected` query for a list view. */
export function listRequest(view: EntryListView): { state: ProtectedListState; mine?: true } {
  return view === 'review' ? { state: 'due', mine: true } : { state: view }
}

/** A 404 with no code: the server switch is off and the route is absent (as `command-center`'s cluster alerts read it). */
export const isSwitchedOff = (err: unknown): boolean => err instanceof ApiError && err.statusCode === 404 && !apiErrorCode(err)

/** A reason's name in the reader's language (`ar*` → Arabic), the other when that one is blank. */
export function reasonName(nameEn: string, nameAr: string, lang: string): string {
  return lang.startsWith('ar') ? nameAr || nameEn : nameEn || nameAr
}
