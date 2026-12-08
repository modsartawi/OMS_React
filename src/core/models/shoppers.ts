/**
 * The shopper reading's wire shapes (oms 1059, BackOffice spec 4952 "The shopper reading"), typed off the shipped classes in
 * `Sartawi.Retail.Data/Modules/Analytics/Shoppers` (`ShopperReading.cs`, `ShopperGroups.cs`, `ShopperBuyerReading.cs`):
 *
 * - `GET Analytics/Shoppers/Read` → {@link ShopperReading} (BO 4953, 4954, 4955): the chain's reading;
 * - `GET Analytics/Shoppers/Category?category=&classB=` → {@link ShopperCategoryMix} (BO 4958), which is also the command
 *   center category profile's `shoppers` block;
 * - `GET Analytics/Shoppers/Item?item=` → {@link ShopperItemMix} (BO 4958): counts and shares, never money.
 *
 * Every route is absent (a bare 404) while the server's `Analytics:Shoppers` is not `X`. Counts and money only: nothing
 * names a member. A count under `minMembers` arrives as `null` with `fewerThan` (show "fewer than N" in words); a figure
 * withheld so it cannot be worked back by subtraction arrives as `null` with `withheld` (show nothing). Never compute a
 * hidden figure as a total less the others. Money is SAR after discount and before VAT.
 */

/** What a word of the reading means, in both languages (the server's own sentences). */
export interface ShopperDefinition {
  term: string
  en: string
  ar: string
}

/** A group's figures (`ShopperGroupFigures`). */
export interface ShopperGroupFigures {
  members: number | null
  fewerThan?: number | null
  withheld: boolean
  sales: number | null
  discount: number | null
  /** Discount / (sales + discount); null with no basket. */
  depth: number | null
}

/** One frequency group or one promotion group: its code and its names (`ShopperGroup`). */
export interface ShopperGroup extends ShopperGroupFigures {
  group: string
  en: string
  ar: string
}

/** One frequency group and one promotion group together (`ShopperGroupCell`). */
export interface ShopperGroupCell extends ShopperGroupFigures {
  frequency: string
  promotion: string
}

export interface ShopperTotals {
  members: number | null
  fewerThan?: number | null
  sales: number | null
  discount: number | null
  depth: number | null
  shoppingDays: number | null
  promotionDays: number | null
  receipts: number | null
  promotionReceipts: number | null
  /** Shared or staff numbers: in no total, counted apart. */
  sharedNumbers: number | null
  sharedFewerThan?: number | null
  sharedSales: number | null
  sharedDiscount: number | null
}

export interface ShopperMonthsActive {
  months: number
  members: number | null
  fewerThan?: number | null
  withheld: boolean
  sales: number | null
  discount: number | null
  depth: number | null
  shoppingDays: number | null
  promotionDays: number | null
  receipts: number | null
  promotionReceipts: number | null
}

export interface ShopperCoverage {
  category: string
  sales: number
  discount: number
  salesWithMember: number | null
  discountWithMember: number | null
  share: number | null
  discountShare: number | null
  members: number | null
  fewerThan?: number | null
  withheld: boolean
}

export interface ShopperCoverageTotal {
  /** The categories left out whole, because their members are under the minimum. */
  categoriesLeftOut: number
  sales: number
  discount: number
  salesWithMember: number
  discountWithMember: number
  share: number | null
  discountShare: number | null
  sharedSales: number | null
  sharedDiscount: number | null
}

/** The five bands of the sensitivity score, lowest first (`ShopperSensitivityGroup.Bands`). */
export const SHOPPER_BANDS = ['much_less', 'less', 'same', 'more', 'much_more'] as const

export interface ShopperSensitivityBand {
  band: string
  members: number | null
  fewerThan?: number | null
  withheld: boolean
}

export interface ShopperSensitivityGroup {
  /** A frequency group's code. */
  group: string
  /** The months active it holds: `1`, `2-3`, `4-7`, `8-12`. */
  monthsActive: string
  scored: number | null
  fewerThan?: number | null
  withheld: boolean
  bands: ShopperSensitivityBand[]
}

/** `GET Analytics/Shoppers/Read` (`ShopperReading`). */
export interface ShopperReading {
  /** False until a night has built the record: everything else is then empty. */
  available: boolean
  windowFrom: string
  windowTo: string
  asOf: string
  minMembers: number
  totals: ShopperTotals
  byMonthsActive: ShopperMonthsActive[]
  byFrequencyGroup: ShopperGroup[]
  byPromotionGroup: ShopperGroup[]
  byBothGroups: ShopperGroupCell[]
  coverage: ShopperCoverage[]
  coverageTotal: ShopperCoverageTotal
  sensitivity: ShopperSensitivityGroup[]
  definitions: ShopperDefinition[]
}

/** Why a category's (or an item's) mix is not shown (`ShopperCategoryMix.Reason`); empty when it is. */
export const SHOPPER_MIX_REASONS = ['not-built', 'refused', 'unavailable'] as const

/** The chain's members and its two group lists, as the chain reading shows them (`ShopperChainMix`). */
export interface ShopperChainMix {
  buyers: ShopperGroupFigures
  byFrequencyGroup: ShopperGroup[]
  byPromotionGroup: ShopperGroup[]
}

/** `GET Analytics/Shoppers/Category` and the category profile's `shoppers` block (`ShopperCategoryMix`). */
export interface ShopperCategoryMix {
  available: boolean
  reason: string
  /** False when the category has no member buyers in the window: no figure is shown. */
  found: boolean
  level: 'category' | 'class_b' | string
  category: string
  classB: string
  windowFrom: string
  windowTo: string
  asOf: string
  minMembers: number
  buyers: ShopperGroupFigures
  byFrequencyGroup: ShopperGroup[]
  byPromotionGroup: ShopperGroup[]
  byBothGroups: ShopperGroupCell[]
  chain: ShopperChainMix
  definitions: ShopperDefinition[]
}

/** A group's buyers and its shares of the item's member money (`ShopperShareFigures`). */
export interface ShopperShareFigures {
  members: number | null
  fewerThan?: number | null
  withheld: boolean
  salesShare: number | null
  discountShare: number | null
  depth: number | null
}

export interface ShopperShareGroup extends ShopperShareFigures {
  group: string
  en: string
  ar: string
}

export interface ShopperShareCell extends ShopperShareFigures {
  frequency: string
  promotion: string
}

/** `GET Analytics/Shoppers/Item` (`ShopperItemMix`). */
export interface ShopperItemMix {
  available: boolean
  reason: string
  found: boolean
  item: string
  category: string
  classB: string
  windowFrom: string
  windowTo: string
  asOf: string
  minMembers: number
  buyers: ShopperShareFigures
  byFrequencyGroup: ShopperShareGroup[]
  byPromotionGroup: ShopperShareGroup[]
  byBothGroups: ShopperShareCell[]
  definitions: ShopperDefinition[]
}

/** What a promotion's buyers section says it is (BO `PromotionBuyerStates`); figures only on `read`. */
export const PROMOTION_BUYER_STATES = ['read', 'not_built', 'no_sale', 'not_a_bonus_buy', 'out_of_reach', 'unavailable'] as const

/** What an item's came-back reading says it is (BO `PromotionCameBackStates`); counts only on `measured`. */
export const PROMOTION_CAME_BACK_STATES = ['measured', 'too_early', 'no_regular_period', 'not_built', 'unavailable'] as const

/** The invoices with no loyalty number, counted apart as invoices (`PromotionBuyersWithoutNumber`). */
export interface PromotionBuyersWithoutNumber {
  invoices: number | null
  fewerThan?: number | null
  withheld: boolean
  sales: number | null
  discount: number | null
}

/** A came-back count and its share of the buyers beside it (`PromotionCameBackFigures`); share null when either count is
 * not shown. */
export interface PromotionCameBackFigures {
  members: number | null
  fewerThan?: number | null
  withheld: boolean
  share: number | null
}

export interface PromotionCameBackGroup extends PromotionCameBackFigures {
  group: string
  en: string
  ar: string
}

/** BO ticket 4957 (`PromotionCameBack`): of an item's member buyers, who bought it again at the regular price in the days
 * after the promotion. `buyers` is left out and `byClass` empty unless `state` is `measured`. */
export interface PromotionCameBack {
  state: (typeof PROMOTION_CAME_BACK_STATES)[number] | string
  windowFrom: string
  windowTo: string
  days: number
  promotionDays: number
  buyers?: PromotionCameBackFigures | null
  byClass: PromotionCameBackGroup[]
}

/** The buyers of the whole promotion or of one of its items (`PromotionBuyerPart`). */
export interface PromotionBuyerPart {
  /** The item number; empty for the whole promotion. */
  item: string
  buyers: ShopperGroupFigures
  withoutNumber: PromotionBuyersWithoutNumber
  /** Already buying, lapsed, new to the product, new to the category. */
  byClass: ShopperGroup[]
  byFrequencyGroup: ShopperGroup[]
  byPromotionGroup: ShopperGroup[]
  /** Per item only (left out on the whole promotion). */
  cameBack?: PromotionCameBack | null
}

/** BO spec 4952 tickets 4956/4957 (`PromotionBuyers`): the promotion read's `buyers` section, left out when the server's
 * `Analytics:Shoppers` is off. */
export interface PromotionBuyers {
  state: (typeof PROMOTION_BUYER_STATES)[number] | string
  minMembers: number
  firstDay: string
  lastDay: string
  asOf: string
  historyShort: boolean
  whole?: PromotionBuyerPart | null
  items: PromotionBuyerPart[]
  definitions: ShopperDefinition[]
}
