/**
 * Every Store duty DTO (`StoreDutyWeb/*`, BackOffice spec 4456), camelCase as it arrives. Types only, so tickets
 * 1003-1005 never edit this file again; a ticket that finds a field missing adds one line.
 *
 * Path prefixes in the source notes: `DS/` = `Sartawi.Retail.Data/Modules/Duty/Services/`, `DD/` = `…/Duty/Data/`.
 * Dates arrive as `"yyyy-MM-ddT00:00:00"` (local); send days as `yyyy-MM-dd`. `0001-01-01` = unset, `2999-12-31` = an
 * open end. DayNo 1 = Sunday … 7 = Saturday; a weekday absent from `days` = closed.
 */

/** The roster kinds (`DD/DutyRoster.cs:103-108`). */
export const DUTY_KINDS = ['NORMAL', 'PERIOD', 'TEMPORARY'] as const
export type DutyKind = (typeof DUTY_KINDS)[number]

/** An open end on the wire. */
export const OPEN_END = '2999-12-31'

// DS/DutyWeek.cs:11-43 — the week.
export interface DutyStretchInput {
  /** "HH:mm", on the quarter hour. */
  open: string
  close: string
  /** The close falls on the next day. The server does NOT infer it. */
  closesNextDay: boolean
}
export interface DutyDayInput {
  dayNo: number
  open24: boolean
  stretches: DutyStretchInput[]
}
/** The checked form: minutes from the opening day's midnight. */
export interface DutyStretch {
  openMinute: number
  closeMinute: number
  closesNextDay: boolean
  /** closeMinute + (closesNextDay ? 1440 : 0). */
  endMinute: number
}
/** Stretches in time order. */
export interface DutyDay {
  dayNo: number
  open24: boolean
  stretches: DutyStretch[]
}

// DS/DutyService.cs:20-67 — the roster shape every write and proposal carries.
export interface DutyRosterShape {
  storeCode: string
  /** null = NORMAL. */
  kindCode?: DutyKind | null
  /** null = today. */
  fromDate?: string | null
  /** TEMPORARY: required. NORMAL: must be null. PERIOD: within the period. */
  toDate?: string | null
  /** TEMPORARY: required. */
  reasonCode?: string | null
  reasonNote?: string | null
  /** PERIOD: required. */
  periodId?: string | null
  pharmacistsDay: number
  hoursPerPharmacistDay: number
  pharmacistsFriday: number
  hoursPerPharmacistFriday: number
  /** Optional, 0 = none. */
  overlapHours: number
  days: DutyDayInput[]
}
export interface DutyWriteRoster extends DutyRosterShape {
  /** Required. */
  note: string
}
export interface DutyEndRoster {
  rosterId: string
  /** null = yesterday. */
  lastDay?: string | null
  note: string
}
export interface DutyWriteResult {
  rosterId: string
  storeCode: string
  onSaveFailed: boolean
}

// DS/DutyAnswers.cs:13-30 — hours(store, date).
export interface DutyHours {
  rosterId: string
  storeCode: string
  kindCode: string
  fromDate: string
  toDate: string
  sourceCode: string
  pharmacistsDay: number
  hoursPerPharmacistDay: number
  pharmacistsFriday: number
  hoursPerPharmacistFriday: number
  overlapHours: number
  weeklyOpenHours: number
  days: DutyDay[]
}

// DS/DutyStorePage.cs:12-116 — the store page.
export type DutyRosterStatus = 'APPLIES_TODAY' | 'BENEATH' | 'PLANNED' | 'ENDED'
export interface DutyRosterRow {
  rosterId: string
  kindCode: string
  fromDate: string
  toDate: string
  /** toDate = 2999-12-31. */
  openEnd: boolean
  voided: boolean
  reasonCode: string
  reasonNote: string
  sourceCode: 'SEED' | 'PROPOSAL' | 'HEAD_OFFICE' | string
  pharmacistsDay: number
  hoursPerPharmacistDay: number
  pharmacistsFriday: number
  hoursPerPharmacistFriday: number
  overlapHours: number
  weeklyOpenHours: number
  status: DutyRosterStatus
  /** On Day: the first row (latest start) is the one that applies. */
  applies: boolean
}
/** `rosters` = the legend. */
export interface DutyCalendar {
  storeCode: string
  weeks: DutyCalendarWeek[]
  rosters: DutyCalendarRoster[]
}
export interface DutyCalendarWeek {
  sunday: string
  days: DutyCalendarDay[]
}
export interface DutyCalendarDay {
  date: string
  dayNo: number
  /** '' = none. */
  rosterId: string
  kindCode: string
  /** Index into DutyCalendar.rosters; -1 = no roster. */
  colour: number
  open24: boolean
  stretches: DutyStretch[]
}
export interface DutyCalendarRoster {
  rosterId: string
  kindCode: string
  sourceCode: string
  fromDate: string
  toDate: string
  colour: number
}
export interface DutyHistoryEntry {
  /** WRITE END MOVE PROPOSE APPROVE REJECT WITHDRAW LAPSE MOVE_UP. */
  actionCode: string
  proposalId: string
  author: string
  levelCode: string
  capacity: 'HOLDER' | 'DEPUTY' | 'ACTING' | 'MOVED_UP' | 'HEAD_OFFICE' | string
  note: string
  loggedTime: string
}
export interface DutyRosterHistory {
  rosterId: string
  storeCode: string
  kindCode: string
  sourceCode: string
  headOfficeNote: string
  proposalId: string
  approvedBy: string
  approvedTime: string
  endedBy: string
  endedTime: string
  entries: DutyHistoryEntry[]
}

// DS/DutyProposals.cs:21-153 — proposals.
export interface DutyPropose extends DutyRosterShape {
  alsoForStores: string[]
  note?: string | null
}
export interface DutyStepView {
  stepNo: number
  levelCode: string
  levelNameEn: string
  levelNameAr: string
  stateCode: 'PENDING' | 'WAITING' | 'APPROVED' | 'REJECTED' | 'CLOSED' | 'MOVED_UP' | string
  positionId: string
  positionNameEn: string
  /** '' = nobody up the chain. */
  personId: string
  personNameEn: string
  personNameAr: string
  capacity: string
  /** "waiting for <name>, <level> <position>" — ENGLISH ONLY; build the Arabic line from the fields. */
  waitingForEn: string
}
export interface DutyWarning {
  code: 'DutyPastStart' | 'DutyOverlapsWaiting' | string
  storeCode: string
  otherProposalId: string
  messageEn: string
  messageAr: string
}
export interface DutyProposalMade {
  proposalId: string
  storeCode: string
  stateCode: string
  /** Set = applied at once. */
  rosterId: string
  steps: DutyStepView[]
}
export interface DutyProposeResult {
  batchId: string
  proposals: DutyProposalMade[]
  warnings: DutyWarning[]
  onSaveFailed: boolean
}
export interface DutyRouteStore {
  storeCode: string
  proposerLevelCode: string
  /** [] = applies at once. */
  steps: DutyStepView[]
}
export interface DutyPatchStores {
  positionId: string
  nameEn: string
  storeCodes: string[]
}
export interface DutyWaitingProposal {
  proposalId: string
  storeCode: string
  kindCode: string
  fromDate: string
  toDate: string
  reasonCode: string
  proposedBy: string
  note: string
  addedTime: string
  step: DutyStepView | null
  overlapsProposalIds: string[]
  days: DutyDay[]
}
/** before/after: "closed" | "24 hours" | "09:00-21:00, 22:00-02:00+1" — English words; map them to i18n keys. */
export interface DutyDayChange {
  dayNo: number
  /** English. */
  dayName: string
  before: string
  after: string
}
export interface DutyAwaitingLine {
  proposalId: string
  storeCode: string
  kindCode: string
  fromDate: string
  toDate: string
  reasonCode: string
  proposedBy: string
  proposerNameEn: string
  note: string
  stepNo: number
  levelCode: string
  openedTime: string
  movesUpAt: string
  /** ONLY the weekdays that change. */
  changes: DutyDayChange[]
}
export interface DutyAwaitingMe {
  count: number
  lines: DutyAwaitingLine[]
}
export interface DutyDecisionResult {
  proposalId: string
  stateCode: string
  rosterId: string
  onSaveFailed: boolean
}

// DS/DutyProposals.Chain.cs:13-29, DS/DutyProposals.MoveUp.cs:16-44, DS/DutyChainSettings.cs:14-20.
export interface DutyConfirmUnchanged {
  periodId: string
  storeCodes: string[]
  note?: string
}
export interface DutyOwedPerson {
  personId: string
  nameEn: string
  nameAr: string
  employeeNumber: string
  capacity: string
}
export interface DutyListedProposal {
  proposalId: string
  storeCode: string
  kindCode: string
  fromDate: string
  toDate: string
  proposedBy: string
  note: string
  addedTime: string
  stepNo: number
  /** 'DUTY_ADMIN' = stuck at the top. */
  levelCode: string
  openedTime: string
}
export interface DutyAdministrationLists {
  stuckAtTop: DutyListedProposal[]
  weekOld: DutyListedProposal[]
}
export interface DutyChainView {
  kindCode: DutyKind
  levelCodes: string[]
  updatedBy: string
  updatedTime: string
}
export interface DutyChainSet {
  kindCode: DutyKind
  levelCodes: string[]
}

// DS/DutyPeriods.cs:17-118, DD/DutyCalendar.cs:9-77 — calendar periods.
export interface DutyAddPeriodKind {
  countryCode: string
  kindCode: string
  nameEn: string
  nameAr: string
  mustConfirm: boolean
}
export interface DutyPeriodKind {
  kindId: string
  countryCode: string
  kindCode: string
  nameEn: string
  nameAr: string
  mustConfirm: boolean
  addedTime: string
}
export interface DutyAddPeriod {
  kindId: string
  year: number
  hintFromDate?: string | null
  hintToDate?: string | null
}
/** The entity AddPeriod returns; `fromDate`/`toDate` are 0001-01-01 until set. */
export interface DutyPeriod {
  periodId: string
  kindId: string
  periodYear: number
  fromDate: string
  toDate: string
  hintFromDate: string
  hintToDate: string
  datesSetBy: string
  datesSetTime: string
  addedTime: string
}
export interface DutyPeriodDates {
  periodId: string
  fromDate: string
  toDate: string
}
export interface DutyPeriodDatesResult {
  periodId: string
  drafts: number
  rostersMoved: number
  onSaveFailed: boolean
}
export interface DutyDraftPart {
  partNo: number
  fromDate: string
  toDate: string
  sourceRosterId: string
  pharmacistsDay: number
  hoursPerPharmacistDay: number
  pharmacistsFriday: number
  hoursPerPharmacistFriday: number
  overlapHours: number
  weeklyOpenHours: number
  days: DutyDay[]
}
export interface DutyDraft {
  periodId: string
  storeCode: string
  empty: boolean
  parts: DutyDraftPart[]
}
export interface DutyMissingStore {
  storeCode: string
  status: 'WAITING' | 'NOTHING_PROPOSED'
  draft: DutyDraft | null
}
export interface DutyYearPeriod {
  periodId: string
  kindId: string
  kindCode: string
  countryCode: string
  nameEn: string
  nameAr: string
  mustConfirm: boolean
  year: number
  /** null until typed. */
  fromDate: string | null
  toDate: string | null
  hintFromDate: string | null
  hintToDate: string | null
  /** Only the computed date exists. */
  dashed: boolean
  approved: number
  waiting: number
  notYet: number
}
