/**
 * The Bupa Care Connect support console's wire shapes (BackOffice spec 4563, doors ticket 4568:
 * `Services/SIS.Api/Endpoints/Sd/CareConnectSupportWebEndpoints.cs`, models
 * `Sartawi.Retail.Data/Modules/Sd/CareConnectSupport/CareConnectSupportModels.cs`), mirrored field for field, camelCase.
 *
 * Read-only on orders. ⚠️ Times are the estate's local wall-clock (`yyyy-MM-ddTHH:mm:ss`, no offset) and stay strings.
 * 🚩 No patient name travels; the mobile comes masked to its last three digits by the server.
 */

/** Why an order needs attention (`CareConnectAttentionReasons`), in the server's order. */
export const CARE_CONNECT_REASONS = ['REFUSE_GUARD', 'LINE_DIFFERS', 'RETURN_IN_PROGRESS', 'NOT_INVOICED'] as const
export type CareConnectReason = (typeof CARE_CONNECT_REASONS)[number]

/** An order's state on the console (`CareConnectOrderStatuses`). */
export const CARE_CONNECT_STATUSES = ['LANDED', 'HELD', 'INVOICED', 'CANCELLED'] as const
export type CareConnectStatus = (typeof CARE_CONNECT_STATUSES)[number]

/** The list's two views: the orders that need attention (the default) or every order. */
export const CARE_CONNECT_VIEWS = ['attention', 'all'] as const
export type CareConnectView = (typeof CARE_CONNECT_VIEWS)[number]

/** The doors' refusal codes (`CareConnectSupportRefusals`). */
export const CARE_CONNECT_REFUSALS = {
  queryInvalid: 'CARE_CONNECT_QUERY_INVALID',
  notFound: 'CARE_CONNECT_ORDER_NOT_FOUND',
  settingInvalid: 'CARE_CONNECT_SETTING_INVALID',
} as const

/** `GET CareConnectSupport/List`'s query. A blank value is dropped by `buildQuery`. */
export interface CareConnectListQuery {
  view?: CareConnectView
  /** `yyyy-MM-dd`, local, inclusive. Blank: the server's default (the last 30 days). */
  from?: string
  to?: string
  store?: string
  status?: CareConnectStatus | ''
  reason?: CareConnectReason | ''
  /** An order number, ERX order number, member id, mobile or invoice number. A search ignores the dates. */
  search?: string
  page?: number
  pageSize?: number
}

/** The tiles: orders per reason, over the dates, store and search. */
export interface CareConnectCounts {
  needsAttention: number
  refuseGuard: number
  lineDiffers: number
  returnInProgress: number
  notInvoiced: number
  all: number
}

export interface CareConnectListRow {
  documentNo: string
  erxOrderNo: string
  memberId: string
  /** Masked by the server. */
  mobile: string
  storeCode: string
  placedAt: string
  status: string
  lines: number
  /** '' while not invoiced. */
  invoiceNo: string
  reasons: string[]
}

export interface CareConnectListPage {
  from: string
  to: string
  page: number
  pageSize: number
  total: number
  agingDays: number
  counts: CareConnectCounts
  rows: CareConnectListRow[]
}

/** One line: what Bupa sent beside what is dispensed, our SFDA code and the line outcome. */
export interface CareConnectCaseLine {
  lineNumber: number
  voided: boolean
  /** One of the Bupa line-outcome kinds, or `unchanged` when it matches what was sent. */
  outcome: string
  unresolvedReason: string
  sentMaterialNumber: string
  sentSfdaCode: string
  sentText: string
  sentQuantity: number
  sentUom: string
  dispensedMaterialNumber: string
  dispensedNameEn: string
  dispensedNameAr: string
  dispensedQuantity: number
  dispensedUom: string
  /** '' when the line dispenses nothing. */
  ourSfdaCode: string
}

export interface CareConnectRefusal {
  code: string
  english: string
  arabic: string
}

export interface CareConnectMoneyFigures {
  gross: number | null
  deductibleBase: number | null
  deductible: number | null
  patientShare: number | null
  insurerShare: number | null
}

export interface CareConnectHeaderCondition {
  conditionType: string
  description: string
  conditionRate: number
  /** The condition's money: its rate (header-condition-money). */
  money: number
  isStatistical: boolean
}

export interface CareConnectLineMoney {
  lineNumber: number
  engineState: string
  stored: CareConnectMoneyFigures
  priced: CareConnectMoneyFigures | null
}

export interface CareConnectCaseMoney {
  available: boolean
  unavailable: CareConnectRefusal | null
  moneySource: string
  stored: CareConnectMoneyFigures
  /** Null when the engine refused the order (`engineRefusal`). */
  priced: CareConnectMoneyFigures | null
  engineRefusal: CareConnectRefusal | null
  headerConditions: CareConnectHeaderCondition[]
  lines: CareConnectLineMoney[]
}

/** The document kinds the server names a family member by. */
export const CARE_CONNECT_DOCUMENT_KINDS = ['ORDER', 'DELIVERY', 'INVOICE', 'CREDIT', 'RETURN', 'OTHER'] as const

export interface CareConnectCaseDocument {
  no: string
  category: string
  kind: string
  parentNo: string | null
  documentType: string | null
  documentTypeDescription: string | null
  status: string | null
  statusDescription: string | null
  storeCode: string | null
  entryTime: string
  /** `delivery`, `document`, or null: the web OMS page that opens it. */
  pageKind: string | null
  tillInvoiceNo: string | null
}

export interface CareConnectGuardDecision {
  outcome: string
  outcomeCode: string
  reasonCode: string
  note: string
  user: string
  answeredAt: string
}

export interface CareConnectGuardFinding {
  lineNumber: number
  lineLive: boolean
  severity: string
  ruleId: string
  /** `SEVERITY · RULE-ID`. */
  heading: string
  en: string
  ar: string
  /** '' when no HQ exception passed it. */
  exceptionId: string
  decision: CareConnectGuardDecision | null
  blocksInvoicing: boolean
}

/** The guard check's states (`none` when never checked). */
export const CARE_CONNECT_GUARD_STATES = ['none', 'actionNeeded', 'pending', 'unchecked'] as const

export interface CareConnectCaseGuards {
  state: string
  checkedAt: string | null
  failure: string
  blocksInvoicing: boolean
  findings: CareConnectGuardFinding[]
  /** Null when the findings were read; else why not (spec 4563 code review). The findings are then empty and
   *  `blocksInvoicing` says nothing: the section is unknown, not clear. */
  unavailable: CareConnectRefusal | null
}

/** `GET CareConnectSupport/Case/{documentNo}`. */
export interface CareConnectCase {
  documentNo: string
  erxOrderNo: string
  bupaReference: string
  approvalNo: string
  memberId: string
  mobile: string
  storeCode: string
  placedAt: string
  status: string
  reasons: string[]
  agingDays: number
  lines: CareConnectCaseLine[]
  money: CareConnectCaseMoney
  documents: CareConnectCaseDocument[]
  /** Null when the documents were read; else why not (`documents` is then empty; spec 4563 code review). */
  documentsUnavailable: CareConnectRefusal | null
  guards: CareConnectCaseGuards
}

export interface CareConnectSettingChange {
  key: string
  oldValue: number
  newValue: number
  changedBy: string
  changedAt: string
}

/** `GET/PUT CareConnectSupport/Settings`. */
export interface CareConnectSettings {
  agingDays: number
  defaultAgingDays: number
  min: number
  max: number
  updatedBy: string
  updatedAt: string | null
  changes: CareConnectSettingChange[]
}
