/**
 * The Retail Command Center's wire shapes (oms 946-950, BackOffice spec 4165; routes BO 4176-4179; cluster fit BO 4680).
 *
 * In `@/core/` because two features read them: the command center pages (`features/analytics/command-center`) and the
 * copilot (950), which draws a brief finding through the shared card in `@/core/findings` — and a feature may not
 * import another (`.claude/rules/feature-structure.md`).
 *
 * 🚩 The server computes every figure, colour and order; these types carry them as the server sent them. The page lays
 * them out, labels and formats them, and computes nothing (spec 4165 "The routes return stored findings as stored").
 *
 * 1017: every answer below is the SHIPPED server's (BackOffice `Modules/CommandCenter/` + `Brief/`,
 * `Endpoints/CommandCenter/CommandCenterWebEndpoints.cs`): exact JSON names (System.Text.Json web defaults: camelCase
 * properties, dictionary keys as written), raw numbers, `{ en, ar }` labels where the server writes both languages.
 * 946-949 were first built against this client's proposals; 1017 replaced them. The page's own view shapes (a brief
 * line in parts, a link's target) are marked as such.
 */
import type { AnalyticsLabel } from './analytics'
import type { CcClusterAlertSummary } from './cluster-alert'

// ── The shared vocabulary ─────────────────────────────────────────────────────────────────────────────────────────

/** The page's language (`?lang=`). The home is asked for its brief in it (`language`); the profiles answer both. */
export const CC_LANGS = ['en', 'ar'] as const
export type CcLang = (typeof CC_LANGS)[number]

/** A stored colour. The page maps it to a tone token; it never decides one. */
export type CcColour = 'green' | 'amber' | 'red'

/** The map filter (spec 4165): all issues, sales (measures 1-3), stock (measure 4), delivery (measure 6). */
export const CC_FILTERS = ['all', 'sales', 'stock', 'delivery'] as const
export type CcFilter = (typeof CC_FILTERS)[number]

/** A KSA region as the store dimension spells it (`Center`, `East`, `North`, `South`, `West`), or `Bahrain`. */
export type CcRegionKey = string

/** What "Ask" sends the copilot: the server's written question and its finding's id (950). */
export interface CcAsk {
  question: string
  findingId: string
}

/** Where a profile narrows to (949). */
export type CcScope = { kind: 'chain' } | { kind: 'region'; region: CcRegionKey } | { kind: 'store'; storeCode: string }

export const CC_CATEGORY_LEVELS = ['top', 'second'] as const
export type CcCategoryLevel = (typeof CC_CATEGORY_LEVELS)[number]

/**
 * Where a link goes — page view, not wire. The client builds the href (`@/core/command-center-routes`). A category is
 * the warehouse's top-level category name (`code`) and, one level down, its second-level name (`classB`).
 */
export type CcTarget =
  | { kind: 'store'; storeCode: string }
  | { kind: 'category'; level: CcCategoryLevel; code: string; classB?: string; scope?: CcScope }
  /** oms 1043: one cluster alert's page (a profile's alert row). */
  | { kind: 'cluster-alert'; alertId: string }

/** A sentence in parts, so a pharmacy code or a category name can be a link — page view, not wire. */
export interface CcPart {
  text: string
  target?: CcTarget
}

/**
 * One brief line as the shared finding card draws it — page view, not wire (the brief and the copilot, 950). Built from
 * the server's line (`CcHomeLine`) by `lineView` in the command center feature.
 */
export interface CcLine {
  findingId: string
  parts: CcPart[]
  /** The SAR figure as text ("SAR 1,240,000"). */
  money: string
  /** A stored colour, drawn as a dot. The brief's lines carry none. */
  tone?: CcColour
  ask?: CcAsk
}

/** The period kinds the page offers (the URL's `period`): the rolling 4 weeks, year-to-date, or two dates. */
export const CC_PERIOD_KINDS = ['rolling4', 'ytd', 'dates'] as const
export type CcPeriodKind = (typeof CC_PERIOD_KINDS)[number]

// ── 946/947: the home (`GET CommandCenter/Home?language=en|ar`, BO 4166/4176/4555) ────────────────────────────────

/** The overnight agents (`CommandCenterAgents`), one run each per night. */
export const CC_RUN_AGENTS = ['brief', 'cluster-fit', 'early-warnings', 'explainer', 'product-health', 'scorecard'] as const

/** A run's status (`CommandCenterRunStatuses`). */
export const CC_RUN_STATES = ['waiting', 'running', 'done', 'failed', 'missed'] as const
export type CcRunState = (typeof CC_RUN_STATES)[number]

/** One run on the status line (`CommandCenterRunLine`). */
export interface CcRun {
  agent: string
  status: CcRunState | string
  /** Local stamps without a zone; null while not started / not finished. */
  startedTime: string | null
  finishedTime: string | null
  dataAsOf: string
}

/** The brief's eight sections, in their order (`CommandCenterBriefSections`). */
export const CC_SECTION_KEYS = [
  'headline',
  'what-changed',
  'top-risks',
  'top-opportunities',
  'slipped-and-improved',
  'products-and-stock',
  'categories',
  'omni-channel',
] as const
export type CcSectionKey = (typeof CC_SECTION_KEYS)[number]

/** What a brief line links to: a pharmacy (its scorecard) or a top-level category (its profile). */
export interface CcHomeLink {
  type: 'pharmacy' | 'category' | string
  key: string
}

/** One brief line (`CommandCenterHomeLine`): one sentence, its SAR figure, its link and the server's written question. */
export interface CcHomeLine {
  findingId: string
  kind: string
  subjectType: string
  subjectKey: string
  moneySar: number
  text: string
  link: CcHomeLink | null
  question: string
}

/** One brief section (`CommandCenterHomeSection`), in the brief's language. */
export interface CcSection {
  key: CcSectionKey | string
  title: string
  /** The first four are open; the other four fold under "More in today's brief". */
  open: boolean
  /** `ok`, or `not-available` (ticket 4174): no line, no note, the summary says why. */
  state: 'ok' | 'not-available' | string
  /** Not available: the last earlier night the section published ok; null otherwise. */
  lastGoodNight: string | null
  dataAsOf: string
  /** The headline's fixed sentence, a folded section's one-line summary, or (not available) why. */
  summary: string
  lines: CcHomeLine[]
  /** Sentences that are not lines (counts, standing notes; 4680's cluster-fit sentence in products-and-stock). */
  notes: string[]
}

/** The latest published brief in one language (`CommandCenterHomeBrief`). */
export interface CcBrief {
  night: string
  /** Tonight's is not published yet: this is an earlier night's, marked with its day (`night`). */
  isEarlierNight: boolean
  language: CcLang | string
  /** The model's paragraph when `modelWordsKept`, else the fixed sentence. */
  headline: string
  modelWordsKept: boolean
  dataAsOf: string
  publishedTime: string
  sections: CcSection[]
}

/** A region's counts under one filter (`CommandCenterRegionCount`); `share` a fraction, four decimals. */
export interface CcRegionCount {
  scored: number
  flagged: number
  share: number
}

/** One row of the region table (`CommandCenterRegionRow`): a KSA region, then Bahrain. */
export interface CcRegionRow {
  region: CcRegionKey
  filters: Partial<Record<CcFilter, CcRegionCount>>
}

/** One pharmacy on the map (`CommandCenterPharmacyPoint`): code, region, coordinates, stored colours — nothing else. */
export interface CcPharmacyPoint {
  store: string
  region: CcRegionKey
  /** Null when the store dimension holds none: counted under the map, never drawn. */
  latitude: number | null
  longitude: number | null
  /** All issues: green, amber or red (flagged). */
  colour: CcColour | string
  /** sales | stock | delivery → measure → its stored colour; a measure not scored is left out. */
  colours: Partial<Record<CcFilter, Record<string, CcColour | string>>>
}

/** `GET CommandCenter/Home?language=` (`CommandCenterHome`). */
export interface CommandCenterHome {
  /** The latest night any run is held for; null before the first. */
  night: string | null
  /** The status line's data-as-of day. */
  dataAsOf: string
  runs: CcRun[]
  /** Null before the first brief, and for a reader restricted to their stores (`briefHidden`). */
  brief: CcBrief | null
  /** Spec 4457 (4555): the brief is hidden from a reader restricted to their stores. */
  briefHidden: boolean
  /** 4555: "Showing your 2 stores (Patch 7)", EN and AR; null for head office. */
  band: AnalyticsLabel | null
  /** The map's night; null before the first. */
  mapNight: string | null
  pharmacies: CcPharmacyPoint[]
  regions: CcRegionRow[]
}

/** The analytics model's `maps` part (`GET Analytics/Model`, ADR 0139): the browser key the map draws with. */
export interface CcMapsAccess {
  key: string
  mapId?: string
}

// ── 947: the scorecard (`GET CommandCenter/Scorecard/{store}`, BO 4167) ─────────────────────────────────────────────

/** The six measures, in the scorecard's order (`CommandCenterMeasures.Six`). */
export const CC_MEASURE_KEYS = ['sales-growth', 'receipts-growth', 'basket', 'dead-stock-share', 'loyalty-capture', 'delivery'] as const
/** The delivery measure's two parts and the context figures the card stores beside the measures. */
export const CC_MEASURE_PARTS = ['delivery-delivered-share', 'delivery-minutes'] as const
export const CC_CONTEXT_KEYS = ['insurance-share', 'online-sales-share', 'delivery-sales-share', 'orders-by-channel', 'days-of-cover'] as const

/** One stored measure (`CommandCenterMeasureLine`): colour (empty = not scored; `new`), own figure, peer median. */
export interface CcMeasureLine {
  measure: string
  colour: CcColour | 'new' | ''
  value: number
  peerValue: number
  /** The figures behind it, as the stored JSON text. */
  evidence: string
  /** Delivery's two parts; empty otherwise. */
  parts: CcMeasureLine[]
}

/** `GET CommandCenter/Scorecard/{store}` (`CommandCenterScorecard`); the route answers `data: null` for a pharmacy not
 *  scored that night. */
export interface CcScorecard {
  night: string
  store: string
  peerGroup: string
  region: string
  mapColour: CcColour | string
  redCount: number
  /** Three or more red measures. */
  isFlagged: boolean
  /** No comparable 4 weeks last year: the growth measures read `new`. */
  isNew: boolean
  dataAsOf: string
  moneyBasis: string
  measures: CcMeasureLine[]
  context: CcMeasureLine[]
  /** 1016 (BO 4680): null while no cluster-fit night is held. */
  clusterFit?: CcClusterFitBlock | null
}

// ── 948: the store profile (`GET CommandCenter/StoreProfile/{store}?period=`, `/Export`, BO 4177) ───────────────────

/** A column's unit (`CommandCenterStoreProfileUnits`): it picks the format. */
export const CC_UNITS = ['text', 'count', 'number', 'sar', 'sar-ex-vat', 'share', 'flag'] as const
export type CcUnit = (typeof CC_UNITS)[number]

export interface CcProfileColumn {
  key: string
  label: AnalyticsLabel
  unit: CcUnit | string
}

/** A raw cell: a number, a text, a flag, or null for no figure. */
export type CcCellValue = number | string | boolean | null

/** A store-profile section's reading, as the server names it. */
export const CC_PROFILE_SECTION_STATES = ['available', 'not-available', 'not-yet'] as const
export type CcProfileSectionState = (typeof CC_PROFILE_SECTION_STATES)[number]

/** One store-profile section (`CommandCenterStoreProfileSection`). */
export interface CcProfileSection {
  key: string
  title: AnalyticsLabel
  /** The workbook's sheet name (English). */
  sheet: string
  /** What the section is read on, or why it is not available; null when there is nothing to say. */
  note: AnalyticsLabel | null
  /** The whole section is not available (`note` says why); it then has no rows. True for both kinds of `state` below. */
  notAvailable: boolean
  /**
   * Review of 1016/1017 (BO spec 4672 R9): the section's reading, from the server — `available`; `not-available` = "not
   * available this morning" (a stale copy or a run that did not finish; `lastGood` names its last good day, `note` carries
   * the server's sentence); `not-yet` = "not available yet" (a section the warehouse cannot fill yet).
   */
  state: CcProfileSectionState
  /** `not-available`: the last good day; `''` when there is none. */
  lastGood: string
  columns: CcProfileColumn[]
  rows: Record<string, CcCellValue>[]
}

/** The period kinds the server names (`CommandCenterStoreProfilePeriods`). */
export type CcStorePeriodKind = 'rolling-4-weeks' | 'year-to-date' | 'dates'

/** `GET CommandCenter/StoreProfile/{store}` (`CommandCenterStoreProfile`). No staff section, no person's name or id. */
export interface CcStoreProfile {
  store: string
  peerGroup: string
  peers: number
  periodKind: CcStorePeriodKind | string
  from: string
  to: string
  lastYearFrom: string
  lastYearTo: string
  /** The stored night whose colours and observations are shown; null before the first. */
  night: string | null
  moneyBasis: string
  /** Spec 4457 (4555): a restricted reader's band; null for head office. */
  band: AnalyticsLabel | null
  sections: CcProfileSection[]
}

// ── 949: the category profile (`GET CommandCenter/Category`, `/Category/Export`, BO 4178) ─────────────────────────────

/** The sections the server names, in its order (`CommandCenterCategoryProfileSections`). */
export const CC_CATEGORY_SECTIONS = [
  'sales',
  'second-level',
  'product-health',
  'promotion',
  'selling',
  'cluster-fit',
  'availability',
  'not-available',
] as const

/** A category beside the profiled one, or one of its second-level categories (`CommandCenterCategoryLine`). */
export interface CcCategoryLine {
  category: string
  classB: string
  isThis: boolean
  salesValue: number
  units: number
  share: number | null
  growth: number | null
}

export interface CcCategorySales {
  salesValue: number
  units: number
  share: number | null
  growth: number | null
  sales90: number
  salesPrevious90: number
  growthFrom: string
  growthTo: string
  growthPreviousFrom: string
  growthPreviousTo: string
  beside: CcCategoryLine[]
}

export interface CcCategoryClassLine {
  class: 'star' | 'stale' | 'dead' | string
  pharmacyProducts: number
  stockValue: number
}

export interface CcCategoryProductHealth {
  available: boolean
  /** Why not, in English (the server writes no Arabic here). */
  reason: string
  snapshot: string
  classes: CcCategoryClassLine[]
  storedDeadStockValue: number | null
}

export interface CcCategoryPromotion {
  promotedSalesValue: number
  promotedShare: number | null
  discountValue: number
  promotionDiscountValue: number
}

/** A pharmacy's (or a region's) share in the category against its peers' median (`CommandCenterSellingLine`). */
export interface CcSellingLine {
  key: string
  peerGroup: string
  region: string
  categorySales: number
  totalSales: number
  share: number
  peerMedian: number
  difference: number
  direction: 'over' | 'under' | 'level' | string
  rank: number
}

export interface CcNotAvailable {
  section: string
  /** In English (the server writes no Arabic here). */
  reason: string
}

/** `GET CommandCenter/Category?level=&category=&classB=&region=&store=&period=` (`CommandCenterCategoryProfile`). */
export interface CcCategoryProfile {
  level: CcCategoryLevel
  category: string
  /** Empty on a top-level profile. */
  classB: string
  isUnclassified: boolean
  filter: 'chain' | 'region' | 'pharmacy'
  filterKey: string
  from: string
  to: string
  moneyBasis: string
  /** The sections to show, in order. */
  sections: string[]
  sales: CcCategorySales
  secondLevel: CcCategoryLine[]
  productHealth: CcCategoryProductHealth
  promotion: CcCategoryPromotion
  selling: { pharmacies: CcSellingLine[]; regions: CcSellingLine[] }
  /** 1016 (BO 4680): null while no cluster-fit night is held. */
  clusterFit?: CcCategoryClusterFit | null
  /** 1016 (BO 4680): null while no cluster-fit night is held; the "not available yet" line then stands. */
  availability?: CcCategoryAvailability | null
  notAvailable: CcNotAvailable[]
}

// ── 1016: cluster fit and availability (BackOffice spec 4672, ticket 4680 — built; shapes from its `## Comments`) ───────
//
// BO 4680's JSON names (`Modules/CommandCenter/CommandCenterClusterFit.cs`, branch `t4680`), checked against the code
// again by 1017. Figures arrive as raw numbers; the page formats them and computes
// nothing. Every block is `null` while no cluster-fit night is held (switch `CommandCenter:ClusterFit` off), and the
// pages then render as before.

/** A cluster-fit section's state: the latest night stored it, "not available this morning", or no night held. */
export const CC_RANGE_STATES = ['available', 'not-available', 'none'] as const
export type CcRangeStateKey = (typeof CC_RANGE_STATES)[number]

/** What a section reading the cluster-fit night says about itself. */
export interface CcRangeState {
  state: CcRangeStateKey
  /** The cluster-fit night read (`yyyy-MM-dd`); empty when none. */
  night: string
  /** The figures' own day (the cluster-fit window's last day; the supply chain's day for availability). */
  dataAsOf: string
  /** Not available: the last good copy's day or the last good night; empty when there is none. */
  lastGood: string
  /** Not available: why, in the run's own words (not shown; `message` is the sentence). */
  reason: string
  /** Not available: the server's "not available this morning" sentence (or, for a restricted reader, why chain-wide
   *  figures are withheld), in both languages. Null when available. */
  message: AnalyticsLabel | null
}

/** A subject's stored cluster-fit counts. `moveUpWorthSar`: walk-in sales incl. VAT, 13 weeks. */
export interface CcClusterFitCounts {
  places: number
  judged: number
  fit: number
  under: number
  over: number
  tooFewDays: number
  moveUpWorthSar: number
}

/** `under` = the cluster is narrower than the sales (worth moving up); `over` = deeper than the sales; `too_few_days` = not
 *  judged (the category profile's `tooFewDays` list); `fit` = the store profile's range rows only. */
export type CcClusterFitMark = 'fit' | 'under' | 'over' | 'too_few_days'

/** One stored cluster-fit place: a pharmacy in a matrix category. */
export interface CcClusterFitLine {
  findingId: string
  rank: number
  store: string
  storeName: string
  region: string
  category: string
  categoryName: string
  division: string
  /** عنقود الفرع: the pharmacy's cluster in this category. */
  cluster: number
  mark: CcClusterFitMark | string
  markLabel: AnalyticsLabel
  moveWorthSar: number
  moveUpWorthSar: number
  salesSar: number
  deepestGradeSalesSar: number
  deepestGradeStockSar: number
  rangedLines: number
  rangedLinesNoStock: number
  /** Stock figures are at cost (the server's column words), not incl. VAT. */
  stockInRangeSar: number
  stockDeeperSar: number
  stockNotRangedSar: number
  /** Pharma rows: the server's "walk-in sales only" sentence in both languages; null otherwise. */
  walkInOnly: AnalyticsLabel | null
}

/**
 * The stock beside the cluster-fit figures (BO spec 4672 R3): the day the stock copy was taken, and whether it is the
 * night's. When it is not (`current: false`), `message` is the server's sentence naming the stock's own day.
 */
export interface CcStockAsOf {
  asOf: string
  current: boolean
  message: AnalyticsLabel | null
}

/** The scorecard's cluster-fit block: information only — `colour` is always `""` and `inFlag` always false. */
export interface CcClusterFitBlock {
  status: CcRangeState
  colour: ''
  inFlag: false
  counts: CcClusterFitCounts | null
  pharma: CcClusterFitCounts | null
  salesBasis: string
  note: AnalyticsLabel
  /** At most 20, largest money first. */
  lines: CcClusterFitLine[]
  /** The stock's own day beside the figures; absent from an older server. */
  stock?: CcStockAsOf | null
}

/** One stored availability figure: available master lines over master lines, and the causes of the rest. */
export interface CcAvailabilityFigure {
  subjectType: string
  key: string
  /** A fraction. */
  share: number
  lines: number
  available: number
  outOfStock: number
  supplierService: number
  neverImplemented: number
  recentlyReceived: number
  replenishmentUnderWay: number
  warehouseOutOfStock: number
  otherCause: number
  dataAsOf: string
}

/** The five causes the availability section names, in the server's order. */
export const CC_AVAILABILITY_CAUSES = ['supplierService', 'neverImplemented', 'recentlyReceived', 'replenishmentUnderWay', 'warehouseOutOfStock'] as const
export type CcAvailabilityCause = (typeof CC_AVAILABILITY_CAUSES)[number]

/** One broken step of a matrix category's ladder (the deeper grade sells less than the one below it). */
export interface CcBrokenStep {
  category: string
  categoryName: string
  stepFrom: number
  stepTo: number
  lowerMedianSar: number
  upperMedianSar: number
  walkInOnly: AnalyticsLabel | null
}

/** A matrix category's stored counts. */
export interface CcMatrixCategoryCounts {
  category: string
  categoryName: string
  counts: CcClusterFitCounts
  walkInOnly: AnalyticsLabel | null
}

/** The category profile's cluster section. `counts` is null for a reader restricted to their stores. */
export interface CcCategoryClusterFit {
  status: CcRangeState
  counts: CcClusterFitCounts | null
  categories: CcMatrixCategoryCounts[]
  brokenSteps: CcBrokenStep[]
  lines: CcClusterFitLine[]
  /** The places that sold the category on too few days to be judged, listed apart (story 8); `mark: "too_few_days"`. */
  tooFewDays: CcClusterFitLine[]
  salesBasis: string
  note: AnalyticsLabel
  /** The stock's own day beside the figures; absent from an older server. */
  stock?: CcStockAsOf | null
  /** oms 1043 (BO 4763): the cluster alerts of the category in view; null (or absent) while the alerts are off. */
  alerts?: CcClusterAlertSummary | null
}

/** The category profile's availability section. `category`/`chain` are null for a restricted reader. */
export interface CcCategoryAvailability {
  status: CcRangeState
  category: CcAvailabilityFigure | null
  chain: CcAvailabilityFigure | null
  region: CcAvailabilityFigure | null
}

// ── Cluster alerts (oms 1042-1043, BackOffice spec 4756) ─────────────────────────────────────────────────────────────
//
// The SHIPPED server's shapes (BackOffice spec4756 34f2fa89a, `Modules/CommandCenter/CommandCenterClusterAlert*.cs`,
// `Endpoints/CommandCenter/CommandCenterClusterAlert*Endpoints.cs`). Every route is behind `ClusterAlerts:03` and is
// mapped only while `CommandCenter:Home`, `:ClusterFit` and `:ClusterAlerts` are all `X` — otherwise absent (a bare 404).

/** A move's direction. */
export type CcClusterDirection = 'up' | 'down'

/** An alert's state (`CcClusterAlertStatuses`). */
export type CcClusterAlertStatus = 'open' | 'accepted' | 'applied' | 'dismissed' | 'closed'

/** One store alert as a list shows it (`CommandCenterClusterAlertRow`). A step alert carries an empty `store`. */
export interface CcClusterAlertRow {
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
  /** The weeks off its cluster (nights off / 7, whole). */
  weeks: number
  worthSarPerYear: number
  moveWorthSar: number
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
}

/** A category's broken step under repair (`CommandCenterClusterAlertStepRow`, 4761). */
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

/** `GET CommandCenter/ClusterAlerts?category=` — the open alerts by category, with each category's broken steps. */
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
  alerts: CcClusterAlertRow[]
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

/** A measure's state (`CcClusterAlertMeasureStatuses`). */
export type CcClusterMeasureStatus = 'waiting' | 'measured' | 'not-measurable'

/** One applied move's measure (`CommandCenterClusterAlertMeasureView`, 4762). A figure not known is null, never 0. */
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
