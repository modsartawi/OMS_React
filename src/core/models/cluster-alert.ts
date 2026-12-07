/**
 * The cluster alerts' wire shapes, one module for the list (oms 1042) and the page behind a row (oms 1043); BackOffice spec
 * 4756 (tickets 4757-4763) as fixed on spec4756 a1c044051 (`Modules/CommandCenter/CommandCenterClusterAlert*.cs`,
 * `Endpoints/CommandCenter/CommandCenterClusterAlert*Endpoints.cs`). camelCase, raw numbers, `{ en, ar }` where the server
 * writes both languages. A figure the server does not know is `null`, never 0.
 *
 * Every route is behind `ClusterAlerts:03` (a decision behind `:06`) and is mapped only while `CommandCenter:Home`,
 * `:ClusterFit` and `:ClusterAlerts` are all `X` — otherwise absent (a bare 404).
 *
 * Two kinds of alert (`CcClusterKinds`): a STORE alert proposes one store's move (a `CcClusterAlertRow`); a STEP alert is a
 * category's broken step (a `CcClusterAlertStepRow`), never a store row.
 */
import type { AnalyticsLabel } from './analytics'

/** The two kinds of alert (`CcClusterKinds`). */
export type CcClusterAlertKind = 'store' | 'step'

/** A move's direction. */
export type CcClusterDirection = 'up' | 'down'

/** An alert's states (`CcClusterAlertStatuses`). */
export const CLUSTER_ALERT_STATUSES = ['open', 'accepted', 'applied', 'dismissed', 'closed'] as const
export type CcClusterAlertStatus = (typeof CLUSTER_ALERT_STATUSES)[number]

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

/** An accept's optional note: the server keeps at most this much (BO 4925, the same event column as a dismissal's). */
export const CLUSTER_ACCEPT_NOTE_MAX = 500

/** `POST .../{alertId}/Accept`'s optional body (BO 4925): `{}` when there is no note. */
export interface CcClusterAlertAcceptBody {
  note?: string
}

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
  /** A broken step is not accepted (only dismissed). */
  stepNotAccepted: 'CCALERT-424',
} as const

/**
 * A row's effect on supply in short (`CommandCenterClusterAlertEffectSummary`): the items joining (up) or leaving (down),
 * the first order at cost (up only) and the store's stock of the leaving items at cost (down only). Every figure is an
 * estimate; a figure not sent is null — "not known", never 0.
 */
export interface CcClusterAlertEffectSummary {
  night: string
  direction: string
  items: number
  firstOrderSar: number | null
  storeStockSar: number | null
}

/** One store alert as every list shows it (`CommandCenterClusterAlertRow`). */
export interface CcClusterAlertRow {
  alertId: string
  status: string
  store: string
  storeName: string
  region: string
  /** `up` | `down`. */
  direction: string
  mark: string
  clusterFrom: number
  clusterTo: number
  nightsOff: number
  nightsCounted: number
  /** The weeks off its cluster (nights off / 7, whole). */
  weeks: number
  worthSarPerYear: number
  moveWorthSar: number
  /** The store's walk-in sales of the category, beside the typical store of its own cluster and of the proposed one. */
  salesSar: number
  ownMedianSar: number
  proposedMedianSar: number
  openedNight: string
  lastNight: string
  /** The reason in one sentence. */
  reason: AnalyticsLabel
  appliedNight: string
  resolvedReason: string
  clusterBecame: number
  outcome: AnalyticsLabel | null
  /** Null while the night has computed none (never zeros). */
  effect: CcClusterAlertEffectSummary | null
}

/** A category's broken step (`CommandCenterClusterAlertStepRow`, 4761). */
export interface CcClusterAlertStepRow {
  alertId: string
  status: string
  stepFrom: number
  stepTo: number
  lowerMedianSar: number
  upperMedianSar: number
  upperClusterStores: number
  nightsBroken: number
  nightsCounted: number
  openedNight: string
  lastNight: string
  reason: AnalyticsLabel
}

/** `GET CommandCenter/ClusterAlerts?category=` — the open store alerts by category, with each category's broken steps. */
export interface CcClusterAlertList {
  categories: {
    category: string
    categoryName: string
    division: string
    alerts: CcClusterAlertRow[]
    brokenSteps: CcClusterAlertStepRow[]
  }[]
}

/** One category of `GET .../Mine` and `.../Unowned` (`CommandCenterClusterAlertOwnedCategory`, 4759). */
export interface CcClusterAlertOwnedCategory {
  category: string
  categoryName: string
  division: string
  /** "" = no category manager. */
  ownerUserId: string
  canDecide: boolean
  /** Store alerts only. */
  alerts: CcClusterAlertRow[]
  /** The category's broken steps (step alerts). */
  brokenSteps: CcClusterAlertStepRow[]
}

/** `GET CommandCenter/ClusterAlerts/Mine?scope=mine|all` and `GET .../Unowned`. */
export interface CcClusterAlertOwnedList {
  /** `mine`, `all` (only with DecideAll) or `unowned`. */
  scope: string
  /** The reader holds `ClusterAlerts:02`: the page offers the mine | all switch. */
  canDecideAll: boolean
  categories: CcClusterAlertOwnedCategory[]
}

/** One accepted move not yet in the matrix (`CommandCenterClusterAlertAcceptedMove`, 4760). */
export interface CcClusterAlertAcceptedMove {
  alertId: string
  store: string
  storeName: string
  region: string
  category: string
  categoryName: string
  direction: string
  clusterFrom: number
  clusterTo: number
  /** The user id who accepted, and when (`yyyy-MM-dd HH:mm`, local). */
  acceptedBy: string
  acceptedAt: string
  daysWaiting: number
  /** The server's judgement against `CommandCenter:ClusterAlerts:OverdueDays`. */
  overdue: boolean
}

/** `GET CommandCenter/ClusterAlerts/Accepted` (its workbook: `.../Accepted/Export`). */
export interface CcClusterAlertAcceptedList {
  asOf: string
  overdueDays: number
  moves: CcClusterAlertAcceptedMove[]
}

/** One dismissed alert (`CommandCenterClusterAlertDismissedRow`): a store alert (`alert`) or a broken step (`step`). */
export interface CcClusterAlertDismissedRow {
  alertId: string
  kind: CcClusterAlertKind
  category: string
  categoryName: string
  division: string
  alert: CcClusterAlertRow | null
  step: CcClusterAlertStepRow | null
  /** The reason's code (`CcClusterDismissReasons`) and its words. */
  reason: string
  reasonText: AnalyticsLabel
  note: string
  quietMonths: number
  /** `yyyy-MM-dd`, the first night that may open again; "" when none was kept. */
  quietUntil: string
  dismissedBy: string
  /** Null when the user id names no one. */
  dismissedByName: string | null
  /** Local, `yyyy-MM-ddTHH:mm:ss`. */
  dismissedAt: string
}

/** `GET CommandCenter/ClusterAlerts/Dismissed`: newest dismissal first, cut to the reader's reach. */
export interface CcClusterAlertDismissedList {
  alerts: CcClusterAlertDismissedRow[]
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
  /** The person's name; null when unknown (the night's actor included). */
  eventByName: string | null
  /** The night that wrote it, `yyyy-MM-dd`; empty for a person's decision. */
  night: string
  reason: string
  note: string
}

/** A measure's state (`CcClusterAlertMeasureStatuses`). */
export type CcClusterMeasureStatus = (typeof CLUSTER_MEASURE_STATUSES)[number]

/**
 * An applied move's measure (`CommandCenterClusterAlertMeasureView`, 4762) — one shape on the measured list and on one
 * alert's page. A figure not known is null, never 0.
 */
export interface CcClusterAlertMeasure {
  alertId: string
  store: string
  storeName: string
  region: string
  category: string
  categoryName: string
  direction: string
  clusterFrom: number
  clusterTo: number
  appliedNight: string
  dueNight: string
  /** "" while waiting. */
  measuredNight: string
  status: string
  notMeasurableReason: string | null
  /** The not-measurable sentence; null unless not measurable. */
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

/** `GET CommandCenter/ClusterAlerts/Measured`. */
export interface CcClusterAlertMeasuredList {
  measures: CcClusterAlertMeasure[]
}

/** `GET CommandCenter/ClusterAlerts/{alertId}` (`CommandCenterClusterAlertDetail`). */
export interface CcClusterAlertDetail {
  /** Which of `alert` and `step` is set. */
  kind: CcClusterAlertKind
  category: string
  categoryName: string
  /** This reader may accept or dismiss it now: open, `ClusterAlerts:06`, and the category's manager or `:02`. */
  canDecide: boolean
  /** A store alert; null for a broken step. */
  alert: CcClusterAlertRow | null
  /** A broken step; null for a store alert. */
  step: CcClusterAlertStepRow | null
  /** Null while the night has not computed one. */
  effect: CcClusterAlertEffect | null
  events: CcClusterAlertEvent[]
  /** Null when the move was never applied. */
  measure: CcClusterAlertMeasure | null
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
  kind: CcClusterAlertKind
  /** The alert as it stands now: a store alert, or (`step`) a broken step. */
  alert: CcClusterAlertRow | null
  step: CcClusterAlertStepRow | null
}

/** A refusal's `data` (`CommandCenterClusterAlertNotOpen`): `CCALERT-409` names who decided and when. */
export interface CcClusterAlertNotOpen {
  status: string
  statusBy: string
  /** The person's name; null when unknown. */
  statusByName: string | null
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
  alert: CcClusterAlertRow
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
  steps: { alertId: string; category: string; categoryName: string; division: string; step: CcClusterAlertStepRow }[]
}
