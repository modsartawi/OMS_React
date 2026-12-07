/**
 * The Decisions page's wire types (oms 1057, BackOffice spec 4922, tickets 4932-4934): the reading over every kind of
 * decision (`GET BusinessDecisions/Decisions/Own|Team`, BO `DecisionReading`), the monthly counts
 * (`GET BusinessDecisions/Decisions/Counts`, BO `DecisionCounts`, no names) and how each role uses the system
 * (`GET BusinessDecisions/Usage`, BO `UsageReport`, by role only). Only the fields the page reads.
 */

/** BO `DecisionKinds`: the five kinds of decision the reading covers. */
export const DECISION_KINDS = ['price-alert', 'cluster-alert', 'protected-entry', 'offer', 'promotion-verdict'] as const
export type DecisionKind = (typeof DECISION_KINDS)[number]

/** BO `DecisionActions`: what a person did. */
export const DECISION_ACTIONS = [
  'accepted',
  'dismissed',
  'protected',
  'renewed',
  'changed',
  'ended',
  'confirmed',
  'declined',
  'keep',
  'drop',
  'review',
] as const

/** BO `DecisionFamilies`: the four families every reason belongs to ('' on an accept). */
export const DECISION_FAMILIES = ['FIGURES_WRONG', 'BUSINESS_KNOWS_BETTER', 'TIMING', 'OTHER'] as const
export type DecisionFamily = (typeof DECISION_FAMILIES)[number]

/** BO `DecisionOutcomeStates`: the price (or cluster) proposed against the one applied. */
export const OUTCOME_STATES = ['waiting', 'applied', 'not-changed', 'not-applied'] as const

/** BO `DecisionResultStates`: the measured result of an accept. */
export const RESULT_STATES = ['waiting', 'measured', 'not-measurable'] as const

/**
 * Why a result could not be measured: the price measure's (BO `PriceWatchMeasureReasons`) and the cluster measure's
 * (BO `CcClusterAlertMeasureReasons`). An unknown code is shown as its code under a generic label.
 */
export const NOT_MEASURABLE_REASONS = ['CHANGED_AGAIN', 'PROMOTION', 'TOO_FEW_UNITS', 'EMPTY_GROUP', 'moved-again', 'no-sales-before', 'no-peers'] as const

/** BO `DecisionOutcome`. */
export interface DecisionOutcome {
  proposed: number | null
  applied: number | null
  changed: boolean | null
  state: string
}

/** BO `DecisionResult`. */
export interface DecisionResult {
  state: string
  reason: string
  due: string | null
  changePct: number | null
  comparedChangePct: number | null
  expected: number | null
  measured: number | null
}

/** BO `DecisionRow`: one decision, with the figures at that moment. `by`/`byName` are the reader's own on Mine. */
export interface DecisionRow {
  kind: string
  sourceId: string
  eventId: string
  subject: string
  subjectName: string
  subjectDetail: string
  category: string
  categoryName: string
  by: string
  byName: string
  at: string
  action: string
  reason: string
  reasonEn: string
  reasonAr: string
  family: string
  note: string
  /** camelCase keys (price: ourEffectivePrice, theirPrice, gapPercent, recommendedPrice; cluster: clusterFrom …). */
  figures: Record<string, number>
  outcome: DecisionOutcome | null
  result: DecisionResult | null
}

/** BO `DecisionReading`: newest first, at most 2000 rows. No total per person, no order by person. */
export interface DecisionReading {
  reading: 'own' | 'team'
  from: string
  to: string
  kinds: string[]
  rows: DecisionRow[]
  truncated: boolean
}

/** The reading's filters, as the query string (`yyyy-MM-dd` days, inclusive). `person` is the team reading's only. */
export interface DecisionReadingQuery {
  kind?: string
  category?: string
  family?: string
  reason?: string
  person?: string
  from?: string
  to?: string
}

/** BO `DecisionCountsResult`: the results that fell due in the month. Expected and measured are over MEASURED only. */
export interface DecisionCountsResult {
  due: number
  measured: number
  waiting: number
  notMeasurable: number
  notMeasurableByReason: Record<string, number>
  expected: number | null
  measuredValue: number | null
  changePct: number | null
  comparedChangePct: number | null
}

/** BO `DecisionCountsRow`: one kind and category in the month. No by, name, note or user id. */
export interface DecisionCountsRow {
  kind: string
  category: string
  categoryName: string
  proposed: number | null
  decided: number
  actions: Record<string, number>
  accepted: number
  changed: number
  acceptedNotChanged: number
  refused: Record<string, number>
  refusedTotal: number
  result: DecisionCountsResult
}

/** BO `DecisionCounts`: rows by kind then category, and one total per kind (category ''). No total across kinds. */
export interface DecisionCounts {
  month: string
  from: string
  to: string
  kinds: string[]
  rows: DecisionCountsRow[]
  totals: DecisionCountsRow[]
}

/** BO `UsageLine`: one page or tool of a role. */
export interface UsageLine {
  key: string
  nameEn: string
  nameAr: string
  people: number
  uses: number
}

/** BO `UsageRole`: a role (the level of the person's seat, or OTHER), with its pages and tools, most used first. */
export interface UsageRole {
  role: string
  nameEn: string
  nameAr: string
  people: number
  pages: UsageLine[]
  tools: UsageLine[]
}

/** BO `UsageSubject`: a page or tool nobody used. */
export interface UsageSubject {
  key: string
  nameEn: string
  nameAr: string
}

/** BO `UsageAssistantPart`: the assistant's record keeps a limited number of days. */
export interface UsageAssistantPart {
  from: string
  to: string
  limitDays: number
  limited: boolean
  noteEn: string
  noteAr: string
}

/** BO `UsageReportAnswer`: by role only, never by person. */
export interface UsageReport {
  from: string
  to: string
  minPeople: number
  /** Null when the server sends no assistant part. */
  assistant: UsageAssistantPart | null
  roles: UsageRole[]
  unused: { pages: UsageSubject[]; tools: UsageSubject[] }
}
