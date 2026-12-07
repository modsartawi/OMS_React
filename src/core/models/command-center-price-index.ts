/**
 * The command center's price index (oms 1046, BackOffice spec 4773): the category profile's price section (BO 4774,
 * `CommandCenterCategoryPriceIndex` on `GET CommandCenter/Category`) and the category manager's page (BO 4776,
 * `GET CommandCenter/CategoryManager` and `GET CommandCenter/CategoryManagers`). JSON names as the server writes them
 * (camelCase inside the envelope's `data`).
 *
 * Every index is a SHARE (1.10 = an index of 110, we are 100); coverage is a share 0..1. A figure the server does not know
 * is `null`, never 0. Sentences arrive in both languages (`{ en, ar }`): the page shows the one in its language.
 */
import type { AnalyticsLabel } from './analytics'

/** One competitor's index on one category, as the night stored it (BO `CommandCenterPriceIndexLine`). */
export interface CcPriceIndexLine {
  /** The competitor's code. */
  competitor: string
  /** The day's shelf and paid index; null when not matched or too few. */
  shelf: number | null
  paid: number | null
  /** The 7 days ending on the day; null when not matched or too few. */
  shelfWeek: number | null
  paidWeek: number | null
  /** The 7-day indexes of the night a week before; null when that night stored none. */
  shelfLastWeek: number | null
  paidLastWeek: number | null
  /** Products in the day's index. */
  items: number
  /** Indexed walk-in sales over the category's, the same 30 days; null when no product matched. */
  coverage: number | null
  /** Coverage under the limit: no index is shown, `message` says "too few products to read". */
  tooFew: boolean
  /** No product of the category matched with this competitor: "not available", never 0. */
  notAvailable: boolean
  /** The sentence shown instead of the figures; null when they are shown. */
  message: AnalyticsLabel | null
}

/** The category profile's `priceIndex` (absent while `CommandCenter:PriceIndex` is off, and on a second-level profile). */
export interface CcCategoryPriceIndex {
  /** False: no night has read the index yet, or the price room's data could not be read; `message` says which. */
  available: boolean
  /** The night read and its price day (`yyyy-MM-dd`); empty before the first night. */
  night: string
  dataAsOf: string
  message: AnalyticsLabel | null
  /** The coverage limit the night judged with (a share); null before the first night. */
  coverageLimit: number | null
  /** What the index is: one price for the kingdom, we are 100. */
  basis: AnalyticsLabel
  /** One line per competitor, ordered by code. */
  competitors: CcPriceIndexLine[]
  /** The reader holds the price command center's view grant (`PriceWatch:03`): its links are shown (decision P7). */
  canOpenPriceRoom: boolean
}

/** The manager a page belongs to. */
export interface CcCategoryManagerRef {
  userId: string
  /** The user's display name; null when unknown. */
  name: string | null
  /** The item master's manager names mapped to this user. */
  categoryManagers: string[]
}

/** One top-level category on a manager's page. */
export interface CcManagerCategory {
  /** The top-level category's name: opens its profile. */
  category: string
  /** Its A-level code: filters the price room's alert list. */
  categoryCode: string
  competitors: CcPriceIndexLine[]
  /** Open price alerts; null when the price room cannot be reached ("not available", never 0). */
  priceAlerts: { open: number } | null
  /** Open and overdue cluster alerts; ABSENT unless `clusterAlertsShown` (and absent for a category the source does not know). */
  clusterAlerts?: { open: number; overdue: number }
}

/** `GET CommandCenter/CategoryManager?manager=` (BO `CommandCenterCategoryManagerView`). */
export interface CcCategoryManagerView {
  /** Null on the "no category manager" list. */
  manager: CcCategoryManagerRef | null
  isMe: boolean
  /** The categories no manager owns (`manager=none`). */
  unowned: boolean
  /** False: the manager-to-user table could not be read; no category then has a manager. */
  managersAvailable: boolean
  night: string
  dataAsOf: string
  priceIndexAvailable: boolean
  priceIndexMessage: AnalyticsLabel | null
  coverageLimit: number | null
  basis: AnalyticsLabel
  /** False: the price room is unreachable; every `priceAlerts` is null. */
  priceAlertsAvailable: boolean
  /** False while cluster alerts are off: no category carries `clusterAlerts`, and the column is not drawn. */
  clusterAlertsShown: boolean
  canOpenPriceRoom: boolean
  categories: CcManagerCategory[]
}

/** One manager in the picker. */
export interface CcCategoryManagerEntry {
  userId: string
  name: string | null
  categoryManagers: string[]
  /** How many top-level categories they own. */
  categories: number
}

/** `GET CommandCenter/CategoryManagers` (BO `CommandCenterCategoryManagerList`). */
export interface CcCategoryManagerList {
  managersAvailable: boolean
  managers: CcCategoryManagerEntry[]
  unownedCategories: number
}
