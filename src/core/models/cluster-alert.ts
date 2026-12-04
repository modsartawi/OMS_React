/**
 * One cluster alert's wire shapes (oms 1043, BackOffice spec 4756; server tickets 4758, 4759, 4762, 4763): the page behind
 * a list row (`GET CommandCenter/ClusterAlerts/{alertId}`, `.../Items`), the decisions (`POST .../Accept`, `.../Dismiss`),
 * and the alerts the profiles carry (the category profile's `clusterFit.alerts`).
 *
 * The SHIPPED server's shapes (BackOffice spec4756 a14ccead4, `Modules/CommandCenter/CommandCenterClusterAlertDetail.cs`,
 * `CommandCenterClusterAlertDecisions.cs`, `CommandCenterClusterAlertSummaries.cs`): camelCase, raw numbers, `{ en, ar }`
 * where the server writes both languages. A figure the server does not know is `null`, never 0.
 *
 * Its own module, beside `./command-center`, so the list (1042) and this page could be built side by side. The list's row,
 * measure and owned-list types (1042, `./command-center`) carry the same server classes: the shapes here are the subset
 * this page reads.
 */
import type { AnalyticsLabel } from './analytics'

/** An alert's states (`CcClusterAlertStatuses`). */
export const CLUSTER_ALERT_STATUSES = ['open', 'accepted', 'applied', 'dismissed', 'closed'] as const

/** What happened to an alert (`CcClusterAlertEvents`, `CcClusterAlertDecisionEvents`, `CcClusterAlertFollowUpEvents`). */
export const CLUSTER_ALERT_EVENTS = ['opened', 'closed', 'accepted', 'dismissed', 'applied'] as const

/** Why the night ended an alert (`CcClusterAlertReasons`, 4761's `step-in-order`). */
export const CLUSTER_ALERT_END_REASONS = ['fits-again', 'changed-otherwise', 'ladder-under-repair', 'step-in-order'] as const

/** A dismissal's reasons, in the server's order (`CcClusterDismissReasons`); `other` needs a note. */
export const CLUSTER_DISMISS_REASONS = ['no-shelf-space', 'temporary-event', 'store-closing-or-moving', 'figures-wrong', 'other'] as const
export type ClusterDismissReason = (typeof CLUSTER_DISMISS_REASONS)[number]

/** A dismissal's quiet period in months (`CcClusterQuietPeriods.Months`). */
export const CLUSTER_QUIET_MONTHS = [3, 6, 12] as const

/** The server keeps at most this much of a note (`CcClusterAlertEvent.Widths.Note`). */
export const CLUSTER_DISMISS_NOTE_MAX = 500

/** A measure's states (`CcClusterAlertMeasureStatuses`). */
export const CLUSTER_MEASURE_STATUSES = ['waiting', 'measured', 'not-measurable'] as const

/** The decision refusals (`CommandCenterClusterAlertErrorCodes`). */
export const CLUSTER_ALERT_CODES = {
  unknown: 'CCALERT-404',
  notYourCategory: 'CCALERT-403',
  notOpen: 'CCALERT-409',
  changed: 'CCALERT-412',
  reason: 'CCALERT-421',
  note: 'CCALERT-422',
  months: 'CCALERT-423',
} as const

/** The alert as the list draws it (`CommandCenterClusterAlertRow`). A step alert carries an empty `store`. */
export interface CcClusterAlertDetailRow {
  alertId: string
  status: string
  store: string
  storeName: string
  region: string
  /** `up` | `down`; empty on a step alert. */
  direction: string
  mark: string
  clusterFrom: number
  clusterTo: number
  nightsOff: number
  nightsCounted: number
  weeks: number
  worthSarPerYear: number
  moveWorthSar: number
  /** The store's walk-in sales of the category, beside the typical store of its own cluster and of the proposed one. */
  salesSar: number
  ownMedianSar: number
  proposedMedianSar: number
  openedNight: string
  lastNight: string
  reason: AnalyticsLabel
  appliedNight: string
  resolvedReason: string
  clusterBecame: number
  outcome: AnalyticsLabel | null
}

/** One of the largest items of the effect (`CommandCenterClusterAlertItemView`). */
export interface CcClusterAlertItem {
  rank: number
  item: string
  itemName: string
  grade: number
  /** Up: its first order at cost. Down: the store's stock of it at cost. */
  valueSar: number
  /** Up: the warehouse's units today; null = not known. */
  warehouseUnits: number | null
}

/** What the move does to supply (`CommandCenterClusterAlertEffectView`). Every figure is an estimate. */
export interface CcClusterAlertEffect {
  night: string
  direction: string
  grade: number
  items: number
  /** Up only; null on a move down. */
  firstOrderSar: number | null
  targetStores: number
  /** Down only; null on a move up. */
  storeStockSar: number | null
  /** Up: the items the warehouse has in stock today; null = not known. */
  warehouseInStock: number | null
  warehouse: string
  isEstimate: boolean
  estimate: AnalyticsLabel
  /** Each figure's label by its field name (`items`, `firstOrderSar` | `storeStockSar`, `warehouseInStock`), each saying "estimate". */
  labels: Record<string, AnalyticsLabel>
  /** The 20 largest; the rest through `GET .../{alertId}/Items`. */
  topItems: CcClusterAlertItem[]
}

/** One event of the alert's history (`CommandCenterClusterAlertEventView`), oldest first. */
export interface CcClusterAlertEvent {
  eventType: string
  /** Local, `yyyy-MM-ddTHH:mm:ss`. */
  eventAt: string
  /** A user id, or the night's actor. */
  eventBy: string
  /** The night that wrote it, `yyyy-MM-dd`; empty for a person's decision. */
  night: string
  reason: string
  note: string
}

/** An applied move's measure (`CommandCenterClusterAlertMeasureView`, 4762). A figure not known is null. */
export interface CcClusterAlertDetailMeasure {
  status: string
  appliedNight: string
  dueNight: string
  measuredNight: string
  notMeasurable: AnalyticsLabel | null
  beforeFrom: string
  beforeTo: string
  afterFrom: string
  afterTo: string
  salesBeforeSar: number | null
  salesAfterSar: number | null
  /** In percent (12.5 = 12.5%). */
  changePct: number | null
  peerMedianChangePct: number | null
  peersMeasured: number | null
  joiningItems: number | null
  joiningWithStock: number | null
  joiningSold: number | null
  leavingItems: number | null
  leavingStockSar: number | null
  stockBeforeSar: number | null
  stockAfterSar: number | null
  stockChangeSar: number | null
  note: AnalyticsLabel
}

/** `GET CommandCenter/ClusterAlerts/{alertId}` (`CommandCenterClusterAlertDetail`). */
export interface CcClusterAlertDetail {
  alert: CcClusterAlertDetailRow
  /** Null while the night has not computed one. */
  effect: CcClusterAlertEffect | null
  events: CcClusterAlertEvent[]
  /** Null when the move was never applied. */
  measure: CcClusterAlertDetailMeasure | null
}

/** `GET CommandCenter/ClusterAlerts/{alertId}/Items` (`CommandCenterClusterAlertItems`). */
export interface CcClusterAlertItems {
  alertId: string
  direction: string
  grade: number
  isEstimate: boolean
  estimate: AnalyticsLabel
  items: CcClusterAlertItem[]
}

/**
 * `GET CommandCenter/ClusterAlerts/Mine?scope=all` (`CommandCenterClusterAlertOwnedList`, 4759): the open alerts by
 * category, each category saying whether the reader decides it. The detail carries neither the category nor `canDecide`,
 * so the page reads them here.
 */
export interface CcClusterAlertDeciders {
  scope: string
  canDecideAll: boolean
  categories: {
    category: string
    categoryName: string
    division: string
    ownerUserId: string
    canDecide: boolean
    alerts: { alertId: string }[]
  }[]
}

/** `POST .../Dismiss`'s body. */
export interface CcClusterAlertDismissBody {
  reason: ClusterDismissReason
  note: string
  quietMonths: number
}

/** A decision taken (`CommandCenterClusterAlertDecided`). */
export interface CcClusterAlertDecided {
  alertId: string
  status: string
  statusBy: string
  statusAt: string
  reason: string
  note: string
  quietMonths: number
  /** The first night that may open again; empty for an accept. */
  quietUntil: string
}

/** A refusal's `data` (`CommandCenterClusterAlertNotOpen`): `CCALERT-409` names who decided and when. */
export interface CcClusterAlertNotOpen {
  status: string
  statusBy: string
  statusAt: string
  message: AnalyticsLabel
}

/** One store alert on a profile (`CommandCenterClusterAlertProfileRow`, 4763). */
export interface CcClusterAlertProfileRow {
  alertId: string
  category: string
  categoryName: string
  division: string
  /** `yyyy-MM-dd HH:mm`; "" while open. */
  acceptedAt: string
  overdue: boolean
  alert: CcClusterAlertDetailRow
}

/** The alerts a profile carries (`CommandCenterClusterAlertSummary`, 4763): counts always, rows only with the view grant. */
export interface CcClusterAlertSummary {
  asOf: string
  canView: boolean
  open: number
  accepted: number
  overdue: number
  brokenSteps: number
  counts: AnalyticsLabel
  categories: { category: string; categoryName: string; division: string }[]
  alerts: CcClusterAlertProfileRow[]
  steps: { alertId: string; category: string; categoryName: string; division: string }[]
}
