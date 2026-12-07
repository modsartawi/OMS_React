// The protected list and its offers (BackOffice spec 4922; oms 1055). Read from BackOffice `spec4922` at 813cd6a66:
// `Services/SIS.Api/Endpoints/PriceWatch/PriceWatchWebEndpoints.cs` and `Modules/PriceWatch/Protected/`
// (`PriceWatchProtectedService.cs`, tickets 4923/4924; `PriceWatchOfferService.cs`, ticket 4930).
//
// Every route exists only while its server switch is on: `PriceWatch:Decisions:Protected` for `PriceWatch/Protected*`,
// `PriceWatch:Decisions:Offers` for `PriceWatch/Offers*` — a switched-off route is a 404 with no code. Reads behind
// `PriceWatch:03` (View), writes behind `PriceWatch:06` (Manage). Dates are local wall-clock, no offset; a review date is
// a day (`yyyy-MM-ddT00:00:00`). Refusals carry an English-only message and a `PWT-` code.

/** What a protected entry covers (`PriceWatchProtectedScopes`): one product, a whole brand or a whole sub-category. */
export const PROTECTED_SCOPES = ['PRODUCT', 'BRAND', 'SUBCATEGORY'] as const
export type ProtectedScope = (typeof PROTECTED_SCOPES)[number]

/** `GET PriceWatch/Protected?state=` (PWT-00088 otherwise). */
export type ProtectedListState = 'live' | 'due' | 'all'

/** The `PWT-` refusals the protected list and its offers read by name (`PriceWatchErrorCodes.cs`). */
export const PROTECTED_ERRORS = {
  productUnknown: 'PWT-00080',
  reasonInvalid: 'PWT-00081',
  reviewDateInvalid: 'PWT-00082',
  notYours: 'PWT-00083',
  alreadyProtected: 'PWT-00084',
  entryUnknown: 'PWT-00085',
  entryEnded: 'PWT-00086',
  scopeUnknown: 'PWT-00087',
  scopeEmpty: 'PWT-00090',
  changeEmpty: 'PWT-00091',
  offerUnknown: 'PWT-00150',
  offerAnswered: 'PWT-00151',
  offerNotYours: 'PWT-00152',
} as const

/** A protected entry's note ceiling (`PwProtectedEntry.Widths.Note`). */
export const PROTECTED_NOTE_MAX = 500
/** A scope value's ceiling (`PwProtectedEntry.Widths.ScopeValue`). */
export const PROTECTED_SCOPE_VALUE_MAX = 100

/** One change to an entry (`PriceWatchProtectedEventView`): PROTECTED / ENDED / RENEWED / CHANGED, as it stood after. */
export interface ProtectedEventView {
  eventType: string
  eventAt: string
  eventBy: string
  reasonCode: string
  note: string
  reviewDate: string
}

/** One entry (`PriceWatchProtectedEntryView`). Past its review date a live entry stays in force (`isDueForReview`). */
export interface ProtectedEntryView {
  entryId: string
  scopeKind: ProtectedScope
  /** The item master's own spelling: a material, a brand or a sub-category (B-level) code. */
  scopeValue: string
  reasonCode: string
  reasonFamily: string
  reasonNameEn: string
  reasonNameAr: string
  note: string
  reviewDate: string
  isDueForReview: boolean
  isLive: boolean
  addedBy: string
  addedAt: string
  endedBy: string
  endedAt: string | null
  /** The one user every product in the scope maps to, else the pricing lead. */
  ownerUserId: string
  productCount: number
  /** Only on `GET PriceWatch/Protected/{entryId}`. */
  events?: ProtectedEventView[] | null
}

/** `GET PriceWatch/Protected` (`PriceWatchProtectedList`): due first, then by review date. */
export interface ProtectedList {
  /** The review date offered (today + 6 months by default). */
  defaultReviewDate: string
  /** The latest review date allowed (today + 12 months by default); later is PWT-00082. */
  maxReviewDate: string
  dueForReview: number
  entries: ProtectedEntryView[]
}

/** `GET PriceWatch/Protected/Reasons` row (`PriceWatchReasonView`). */
export interface ProtectedReason {
  reasonCode: string
  family: string
  nameEn: string
  nameAr: string
}

/** `POST PriceWatch/Protected` body. */
export interface ProtectBody {
  scopeKind: ProtectedScope
  scopeValue: string
  reason: string
  note: string
  /** `yyyy-MM-dd`, after today and at most `maxReviewDate`. */
  reviewDate: string
}

/** `POST PriceWatch/Protected/{entryId}/Renew` body. */
export interface RenewProtectedBody {
  reviewDate: string
}

/** `POST PriceWatch/Protected/{entryId}/Change` body: a blank reason / a null note = unchanged. */
export interface ChangeProtectedBody {
  reason: string
  note: string | null
}

/** One category's protected share (`PriceWatchProtectedShare`), over the alerts' thirty-day window. */
export interface ProtectedShareRow {
  /** A-level code. */
  categoryCode: string
  categoryName: string
  salesValue: number
  protectedSalesValue: number
  sharePercent: number
  protectedProducts: number
}

/** `GET PriceWatch/Protected/Share`: largest share first. */
export interface ProtectedShare {
  from: string
  to: string
  categories: ProtectedShareRow[]
  /** False before the evaluator's daily window is read: no categories, and the note says so. Absent on an older server. */
  isRead?: boolean
  noteEn?: string
  noteAr?: string
}

/** `PriceWatchOfferStatuses`. */
export type OfferStatus = 'OFFERED' | 'CONFIRMED' | 'CHANGED' | 'DECLINED'
/** `PriceWatchOfferAnswers`. */
export type OfferAnswer = 'CONFIRM' | 'CHANGE' | 'DECLINE'

/** One dismissal an offer rests on (`PriceWatchOfferDecisionView`); `note` only when the reader wrote it. */
export interface OfferDecisionView {
  eventId: string
  alertId: string
  materialNumber: string
  competitorCode: string
  decidedAt: string
  decidedBy: string
  reasonCode: string
  gapPercent: number
  note: string
}

/** `GET PriceWatch/Offers/Mine?state=open|all` row (`PriceWatchOfferView`): open first, then newest. */
export interface ProtectionOfferView {
  offerId: string
  scopeKind: 'BRAND' | 'SUBCATEGORY'
  scopeValue: string
  /** The dismissal reason given (an ALERT_DISMISSAL code), with its names. */
  reasonCode: string
  reasonFamily: string
  reasonNameEn: string
  reasonNameAr: string
  ownerUserId: string
  status: OfferStatus
  offeredAt: string
  answeredBy: string
  answeredAt: string | null
  /** The protected entry a confirm or change created, else ''. */
  entryId: string
  decisionCount: number
  firstDecisionAt: string
  lastDecisionAt: string
  defaultReviewDate: string
  maxReviewDate: string
  decisions: OfferDecisionView[]
}

/** `POST PriceWatch/Offers/{offerId}/Answer` body. On CHANGE a blank field = as offered; CONFIRM / DECLINE send only `answer`. */
export interface AnswerOfferBody {
  answer: OfferAnswer
  scopeKind?: ProtectedScope
  scopeValue?: string
  /** A PROTECTED_ENTRY reason code. */
  reason?: string
  reviewDate?: string
  note?: string
}
