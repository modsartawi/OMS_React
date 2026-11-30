/**
 * The Tawuniya referral support console's wire shapes (BackOffice spec 4563, doors tickets 4564–4566:
 * `Services/SIS.Api/Endpoints/Insurance/Waseel/InsuranceReferralSupportWebEndpoints.cs`, models
 * `Sartawi.Retail.Data/Modules/Waseel/Support/WaseelSupportCaseModels.cs` and `WaseelSupportService*.cs`), mirrored field
 * for field, camelCase.
 *
 * ⚠️ Times are the estate's local wall-clock (`yyyy-MM-ddTHH:mm:ss`, no offset) and stay strings.
 * 🚩 No patient name travels: the member id only.
 */

/** Why a hand-over needs support (`WaseelSupportReasonsToLook`), in the server's order. */
export const REFERRAL_REASONS = ['UNANSWERED', 'HELD_ON_UNFINISHED', 'UNJUDGED', 'CANCEL_FAILED'] as const
export type ReferralReason = (typeof REFERRAL_REASONS)[number]

/** A hand-over's own status (`WaseelHandOverStatuses`). */
export const REFERRAL_STATUSES = ['PENDING', 'HELD', 'GIVEN_BACK', 'FAILED'] as const
export type ReferralStatus = (typeof REFERRAL_STATUSES)[number]

/** The invoice's last state in HQ's copy (`WaseelHqInvoiceStates`); '' = the hand-over named no invoice. */
export const REFERRAL_HQ_STATES = ['COMPLETED', 'NOT_AT_HQ'] as const

/** The selling store's own answer (`ReferralInvoiceStoreState`, sent by name as `storeState`). */
export const REFERRAL_STORE_STATES = ['Completed', 'OpenOnTill', 'NeverCompleted', 'Unreachable', 'NotInFleet'] as const
export type ReferralStoreState = (typeof REFERRAL_STORE_STATES)[number]

/** The list's two views: the hand-overs that need attention (the default) or every hand-over. */
export const REFERRAL_VIEWS = ['attention', 'all'] as const
export type ReferralView = (typeof REFERRAL_VIEWS)[number]

/**
 * The one act the case allows on an invoice (`WaseelSupportActions`). The SERVER decides it; the screen only draws it
 * (`features/insurance/referrals/banner`).
 */
export const REFERRAL_ACTIONS = ['GiveBack', 'ReturnInstead', 'VoidAtTill', 'Settle', 'Resend', 'StoreUnreachable', 'Nothing'] as const
export type ReferralAction = (typeof REFERRAL_ACTIONS)[number]

/** The fixed reasons a give-back may carry (`WaseelSupportReasons.GiveBack`). */
export const GIVE_BACK_REASONS = ['TILL_HUNG', 'VOIDED_NO_ANSWER', 'CANCEL_FAILED', 'PHARMACIST_REQUEST'] as const
export type GiveBackReason = (typeof GIVE_BACK_REASONS)[number]

/** Every act reason (`WaseelSupportReasons.All`): the timeline names a support act's reason by one of these. */
export const ACT_REASONS = [...GIVE_BACK_REASONS, 'TAWUNIYA_CONFIRMED_TOOK', 'TAWUNIYA_CONFIRMED_NEVER', 'RESEND'] as const

/** A settle's two verdicts (`WaseelSupportVerdicts`) and the reason each carries. */
export const SETTLE_VERDICTS = ['TOOK', 'NEVER_REACHED'] as const
export type SettleVerdict = (typeof SETTLE_VERDICTS)[number]
export const VERDICT_REASON: Record<SettleVerdict, string> = { TOOK: 'TAWUNIYA_CONFIRMED_TOOK', NEVER_REACHED: 'TAWUNIYA_CONFIRMED_NEVER' }

/** The re-send's reason (`WaseelSupportReasons.Resend`). */
export const RESEND_REASON = 'RESEND'

/** `WaseelDispense.ActReference` is NVARCHAR(400) (`WaseelDispenseWidths.ActReference`); the server clamps, the page refuses. */
export const ACT_REFERENCE_MAX = 400

/**
 * What an act answers (`WaseelSupportCodes`): a refusal comes back as the 400 envelope with one of these codes, a
 * finished act as its `outcome`. A settle "took it" on an invoice that did not read NeverCompleted answers the store's
 * code as its outcome (the settle stands).
 */
export const REFERRAL_ACT_CODES = [
  'COMPLETED_RETURN_IT',
  'OPEN_ON_TILL',
  'STORE_UNREACHABLE',
  'NOT_IN_FLEET',
  'NOTHING_OUTSTANDING',
  'REASON_REQUIRED',
  'GIVEN_BACK',
  'NEVER_REACHED',
  'UNRESOLVED',
  'REFERENCE_REQUIRED',
  'VERDICT_REQUIRED',
  'ATTEMPT_NOT_FOUND',
  'NOT_PENDING',
  'NOT_A_HAND_OVER',
  'SETTLED_TOOK',
  'RESENT',
  // Spec 4563 code review: Settle refuses while the hand-over's own call may still answer; GiveBack and ResendCancel
  // refuse while another act holds the invoice — and a Settle "took it" answers it as its outcome (the settle stands).
  'CALL_IN_FLIGHT',
  'ACT_IN_PROGRESS',
] as const

/** The read doors' refusal codes (`WaseelSupportCaseCodes`). */
export const REFERRAL_READ_REFUSALS = { episodeNotFound: 'REFERRAL_EPISODE_NOT_FOUND', queryInvalid: 'REFERRAL_QUERY_INVALID' } as const

/** `GET InsuranceReferralSupport/List`'s query. A blank value is dropped by `buildQuery`. */
export interface ReferralListQuery {
  view?: ReferralView
  /** `yyyy-MM-dd`, local, inclusive. Blank: the server's default (the last 30 days). */
  from?: string
  to?: string
  store?: string
  status?: ReferralStatus | ''
  reason?: ReferralReason | ''
  /** An episode number, member id or invoice number, exact. A search covers all time. */
  search?: string
  page?: number
  pageSize?: number
}

/** The tiles: hand-overs per reason, over the dates, store, status and search. */
export interface ReferralCounts {
  all: number
  needsAttention: number
  unanswered: number
  heldOnUnfinished: number
  unjudged: number
  cancelFailed: number
}

/** One medication of a hand-over, from our rows. */
export interface ReferralMedication {
  serviceId: string
  itemNumber: string
  dispensed: number
  pending: number
  cancelled: number
  outstanding: number
}

/** One hand-over: an episode on an invoice. */
export interface ReferralListRow {
  episodeNumber: string
  memberId: string
  storeCode: string
  trxNumber: string
  /** `COMPLETED`, `NOT_AT_HQ`, or '' for no invoice. The list never calls a store. */
  hqInvoiceState: string
  status: string
  handedOverAt: string
  lastActivityAt: string
  ageMinutes: number
  reasons: string[]
  medications: ReferralMedication[]
}

export interface ReferralListPage {
  from: string
  to: string
  page: number
  pageSize: number
  total: number
  counts: ReferralCounts
  rows: ReferralListRow[]
}

export interface ReferralDispensedBy {
  dispensedBy: string
  providerId: string
  quantity: number
  isUs: boolean
}

export interface ReferralLiveMedication {
  serviceId: string
  sbsCode: string
  description: string
  status: string
  requested: number
  approved: number
  remaining: number
  dispensedByUs: number
  dispensedElsewhere: number
  ourRecordsOutstanding: number
  breakdown: ReferralDispensedBy[]
}

export interface ReferralLiveRejected {
  serviceId: string
  description: string
  requested: number
  rejectionReason: string
}

/** What Tawuniya holds now. A failed read is stated (`isRead` false, `readError`), never thrown. */
export interface ReferralLiveEpisode {
  isRead: boolean
  readError: string
  status: string
  providerName: string
  medications: ReferralLiveMedication[]
  rejected: ReferralLiveRejected[]
}

/** One of our DISPENSE / CANCEL rows, support acts included. */
export interface ReferralTimelineRow {
  at: string
  completedAt: string | null
  dispenseId: string
  attemptId: string
  action: string
  status: string
  serviceId: string
  itemNumber: string
  quantity: number
  storeCode: string
  staffId: string
  failureReason: string
  guardCheckId: string
  guardDecisionId: string
  isGuardUnchecked: boolean
  eligibilityId: string
  trxNumber: string
  refundTrxNumber: string
  isSupportAct: boolean
  actedBy: string
  actReason: string
  actReference: string
}

/** One store read (`ReferralInvoiceStoreAnswer`). `state` is the name, whether the server sent the enum's name or number. */
export interface ReferralStoreRead {
  storeCode: string
  trxNumber: string
  state: string
  /** `NewPos`, `Legacy`, or ''. */
  source: string
  /** The raw status it was judged from, or ''. */
  storeStatus: string
}

export interface ReferralPendingAttempt {
  attemptId: string
  action: string
  at: string
  callOver: boolean
  unjudged: boolean
  quantity: number
}

export interface ReferralCaseInvoice {
  trxNumber: string
  storeCode: string
  status: string
  hqInvoiceState: string
  /** Null while HQ does not hold the sale. */
  amount: number | null
  patientShare: number | null
  creditNotes: string[]
  medications: ReferralMedication[]
  /** The selling store, read when the case opened. Null for no invoice. */
  storeRead: ReferralStoreRead | null
  /** `storeRead`'s state by name (`Completed`, `OpenOnTill`, …), or ''. */
  storeState: string
  pendingAttempts: ReferralPendingAttempt[]
  /** The one act the server allows on this invoice (`REFERRAL_ACTIONS`). */
  allowedAction: string
  /** The banner's sentence, English then Arabic (`EN · AR`). */
  allowedActionMessage: string
}

/** `GET InsuranceReferralSupport/Case/{episodeNumber}`. */
export interface ReferralCase {
  episodeNumber: string
  memberId: string
  /** From Tawuniya's live read; '' when the read failed. */
  policyNumber: string
  eligibilityIds: string[]
  storeCodes: string[]
  status: string
  episode: ReferralLiveEpisode
  timeline: ReferralTimelineRow[]
  invoices: ReferralCaseInvoice[]
}

/** One line of a give-back (`WaseelGiveBackLine`); `reason` is empty on a line given back. */
export interface ReferralGiveBackLine {
  episodeNumber: string
  serviceId: string
  itemNumber: string
  quantity: number
  reason: string
}

/** `POST …/Invoices/{trxNumber}/GiveBack` and `…/ResendCancel` (`WaseelSupportGiveBackResult`). */
export interface ReferralGiveBackResult {
  trxNumber: string
  outcome: string
  /** The outcome, English then Arabic. */
  message: string
  storeReads: ReferralStoreRead[]
  givenBack: ReferralGiveBackLine[]
  neverReached: ReferralGiveBackLine[]
  unresolved: ReferralGiveBackLine[]
}

/** `POST …/Attempts/{attemptId}/Settle` (`WaseelSupportSettleResult`). */
export interface ReferralSettleResult {
  attemptId: string
  trxNumber: string
  verdict: string
  outcome: string
  message: string
  storeReads: ReferralStoreRead[]
  /** The give-back that followed "took it" on an invoice that never completed; null when none ran. */
  giveBack: ReferralGiveBackResult | null
}

/** `GET InsuranceReferralSupport/Access`: the leaf's probe (not called by the app: the one permissions answer is read). */
export interface ReferralAccess {
  canView: boolean
  canAct: boolean
}
