/**
 * Store targets' change requests (BackOffice spec 4974, ticket 4978; web 1064): the wire shapes of SIS.Api's
 * `StoreTargetRequests*` doors, in the server's camelCase. Dates are the server's local wall-clock stamps
 * (`2026-12-05T10:30:00`); `0001-01-01…` = none. Codes and states are machine values, matched here and worded by the pages.
 */

/** `StoreTargetRequestStates`: Draft → Waiting (step 1..n) → WithOwner → Answered | Declined; a step's refusal → Refused. */
export const ST_REQUEST_STATES = ['Draft', 'Waiting', 'WithOwner', 'Refused', 'Declined', 'Answered'] as const
export type StRequestState = (typeof ST_REQUEST_STATES)[number]
export const ST_FINAL_STATES: readonly string[] = ['Refused', 'Declined', 'Answered']

/** `StoreTargetRequestEventKinds`. */
export const ST_EVENT_KINDS = ['Raised', 'Submitted', 'Approved', 'Refused', 'Declined', 'Answered'] as const

/** The Operations levels a step may be (`StoreTargets:Approval:Levels`, default supervisor then senior). */
export const ST_LEVELS = ['OPS_SUPERVISOR', 'OPS_SENIOR', 'OPS_DISTRICT', 'OPS_DIRECTOR'] as const

/** `StoreTargetRequestRefusals` (STT-300..312), a 400 with the code on the envelope. */
export const ST_REFUSALS = {
  notFound: 'STT-300',
  store: 'STT-301',
  month: 'STT-302',
  period: 'STT-303',
  reason: 'STT-304',
  file: 'STT-305',
  state: 'STT-306',
  notYourStep: 'STT-307',
  note: 'STT-308',
  grant: 'STT-309',
  reasonText: 'STT-310',
  hierarchy: 'STT-311',
  link: 'STT-312',
} as const

/** The server's widths (`StoreTargetRequest.Widths`, `StoreTargetReason.Widths`). */
export const ST_NOTE_MAX = 400
export const ST_REASON_NAME_MAX = 100
export const ST_REASON_CODE_MAX = 30

/** A request's files: owner kind = category = `STORE_TARGET_REQ`, kind `SUPPORTING_DOCUMENT`, key = the request id. */
export const ST_ATTACHMENT_CATEGORY = 'STORE_TARGET_REQ'
export const ST_ATTACHMENT_KIND = 'SUPPORTING_DOCUMENT'

/** `GET StoreTargetRequests/Access`: the reader's grants and the stores they reach (never the session's store). */
export interface StAccess {
  canRaise: boolean
  canApprove: boolean
  canView: boolean
  canViewAll: boolean
  /** The target owner (`StoreTargets:02`): the approved list, decline, the reasons. */
  canAnswer: boolean
  stores: string[]
}

export interface StReason {
  code: string
  nameEn: string
  nameAr: string
  needsFile: boolean
  beforePublish: boolean
  afterPublish: boolean
  active: boolean
  sortOrder: number
}

export interface StStepPerson {
  employeeNumber: string
  nameEn: string
  nameAr: string
}

export interface StEvent {
  kind: string
  fromState: string
  toState: string
  stepNo: number
  stepLevel: string
  note: string
  by: string
  time: string
}

export interface StRequest {
  requestId: string
  store: string
  /** `yyyy-MM`. */
  month: string
  from: string
  to: string
  reasonCode: string
  reasonNameEn: string
  reasonNameAr: string
  reasonNeedsFile: boolean
  reasonRetired: boolean
  note: string
  state: string
  stateTime: string
  stepLevels: string[]
  /** 1-based; 0 when not waiting. */
  stepNo: number
  stepLevel: string
  waitingFor: StStepPerson[]
  /** The caller may decide the step it waits at (or, as the owner, answer it). */
  awaitsMe: boolean
  files: number
  raisedBy: string
  raisedTime: string
  submittedTime: string
  closedTime: string
  answerNote: string
  answeredBy: string
  answeredTime: string
  correctionId: string
  /** Only on `GET StoreTargetRequests/{id}`; the list sends none. */
  events: StEvent[]
}

/** `POST StoreTargetRequests` (a draft). `from` / `to` are `yyyy-MM-dd`. */
export interface StRaiseBody {
  store: string
  month: string
  from: string
  to: string
  reason: string
  note: string
}

/** `POST StoreTargetRequests/Reasons`. */
export type StReasonBody = StReason
