/**
 * The Wasfaty+ order console (BackOffice spec 5048, ticket 5049's wire contract `WpOrderConsoleModels.cs`; oms 1071),
 * read field by field.
 *
 * Doors (cookie session, `BackOfficeScreen[WasfatyPlusOrders, 03]`), both POST so nothing personal rides in a URL:
 * - `POST WasfatyWeb/WpOrders/Search` body `{term}` — exact matches on the order no, order id, erx reference or national
 *   id, newest first, capped (`isTruncated`), with the kinds of number searched (`searchedBy`).
 * - `POST WasfatyWeb/WpOrders/Detail` body `{orderId}` — the header with every lifecycle stamp, the lines and their
 *   trade drugs. Refusal 400 `WPO-00001` (no such order).
 *
 * 🚩 Privacy (D5): the national id is read ONLY as `maskedNationalId`. Even an answer that (wrongly) carried a full
 * `nationalId`, a date of birth or an address keeps none of them: those are the reveal's (oms 1073).
 */

import { readWpTimeline, type WpTimelineEvent } from './wasfaty-plus-order-activity'

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Obj) : {})
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const str = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '')
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const bool = (v: unknown): boolean => v === true
/** A stamp the order never reached is `null` on the wire (the column's `0001-01-01`). */
const stamp = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)

/**
 * A day the order carries as a STRING column (`WpOrder.DeliveryDate`, `WpOrder.DateOfBirth`) as its calendar day: the
 * leading `yyyy-MM-dd` of a day or a date-time, never moved by a time zone. Unset reads blank: empty, the .NET default
 * (`0001-01-01`, the core `isBlankDate` rule), or the `0` the new-order mapper writes for a patient with no date of
 * birth. Anything else is shown as the order carries it.
 */
export function wpCalendarDay(value: string): string {
  const v = value.trim()
  if (v === '' || v === '0') return ''
  const day = /^(\d{4})-\d{2}-\d{2}/.exec(v)
  if (!day) return v
  return Number(day[1]) <= 1 ? '' : day[0]
}

/** The refusals (400, `errors[0].errorCode`). */
export const WP_ORDER_CONSOLE_ERRORS = {
  /** No Wasfaty+ order has that order id. */
  orderNotFound: 'WPO-00001',
} as const

/** The kinds of number one search box matches (`WpOrderSearchKinds`), in the server's order. */
export const WP_ORDER_SEARCH_KINDS = ['OrderNo', 'OrderId', 'ErxReference', 'NationalId'] as const
export type WpOrderSearchKind = (typeof WP_ORDER_SEARCH_KINDS)[number]
const isKind = (v: unknown): v is WpOrderSearchKind => (WP_ORDER_SEARCH_KINDS as readonly unknown[]).includes(v)
const kinds = (v: unknown): WpOrderSearchKind[] => arr(v).filter(isKind)

export interface WpOrderSearchRow {
  orderId: string
  orderNo: string
  createdTime: string
  storeCode: string
  orderStatus: string
  patientName: string
  maskedNationalId: string
  /** Which kinds of number the term matched on this order. */
  matchedBy: WpOrderSearchKind[]
}

export interface WpOrderSearchResult {
  searchedBy: WpOrderSearchKind[]
  orders: WpOrderSearchRow[]
  /** More orders matched than the server lists; only the newest are here. */
  isTruncated: boolean
}

export function readWpOrderSearchRow(v: unknown): WpOrderSearchRow {
  const o = obj(v)
  return {
    orderId: str(o.orderId),
    orderNo: str(o.orderNo),
    createdTime: str(o.createdTime),
    storeCode: str(o.storeCode),
    orderStatus: str(o.orderStatus),
    patientName: str(o.patientName),
    maskedNationalId: str(o.maskedNationalId),
    matchedBy: kinds(o.matchedBy),
  }
}

export function readWpOrderSearchResult(v: unknown): WpOrderSearchResult {
  const o = obj(v)
  const searchedBy = kinds(o.searchedBy)
  return {
    searchedBy: searchedBy.length > 0 ? searchedBy : [...WP_ORDER_SEARCH_KINDS],
    orders: arr(o.orders).map(readWpOrderSearchRow),
    isTruncated: bool(o.isTruncated),
  }
}

/** One trade drug offered for a line (`WpOrderTradeDrug`). */
export interface WpOrderTradeDrug {
  code: string
  name: string
  quantity: number
  stockQty: number
  materialNumber: string
  wasfatyCode: string
  wasfatyPrice: number
  materialStatus: string
  /** The line's selected drug (its `selectedDrugCode` is this drug's `code`). */
  isSelected: boolean
}

/** One order line (`WpOrderActivity`): a prescribed generic and the trade drugs offered for it. */
export interface WpOrderLine {
  activityId: string
  genericCode: string
  instructions: string
  arabicInstructions: string
  duration: string
  refills: number
  selectedDrugCode: string
  selectedMaterialNumber: string
  selectedQuantity: number
  wasfatyPrice: number
  materialStatus: string
  activityStatus: string
  rejectionReason: string
  tradeDrugs: WpOrderTradeDrug[]
}

/** The lifecycle stamps, in the order the header shows them. `createdTime` is always set. */
export const WP_ORDER_STAMPS = [
  'createdTime',
  'allocatedTime',
  'processTime',
  'statusUpdateTime',
  'responseTime',
  'submissionTime',
  'pickupConfirmationTime',
  'cancellationTime',
  'authResponseReceivedTime',
] as const
export type WpOrderStamp = (typeof WP_ORDER_STAMPS)[number]

/** The order's flags, in the order the header shows them. */
export const WP_ORDER_FLAGS = ['isAllocated', 'isActiveInStore', 'isSubmitted', 'isPickedConfirmed', 'isCancelled', 'isStoreClosed', 'isAuthResponseReceived'] as const
export type WpOrderFlag = (typeof WP_ORDER_FLAGS)[number]

export interface WpOrderDetail {
  orderId: string
  orderNo: string
  vendorId: string
  branchLicense: string
  branchDivision: string
  storeCode: string
  erxReference: string
  patientName: string
  maskedNationalId: string
  isPickup: boolean
  deliveryDate: string
  deliveryTimeSlotId: string
  deliveryTimeSlotStartTime: string
  deliveryTimeSlotEndTime: string
  orderStatus: string
  materialStatus: string
  responseType: string
  userId: string
  flags: Record<WpOrderFlag, boolean>
  /** Each stamp, `null` when the order never reached it. */
  stamps: Record<WpOrderStamp, string | null>
  lines: WpOrderLine[]
  /** Everything that happened to the order, in the server's time order (oms 1072, BackOffice 5050). */
  timeline: WpTimelineEvent[]
}

export function readWpOrderTradeDrug(v: unknown): WpOrderTradeDrug {
  const o = obj(v)
  return {
    code: str(o.code),
    name: str(o.name),
    quantity: num(o.quantity),
    stockQty: num(o.stockQty),
    materialNumber: str(o.materialNumber),
    wasfatyCode: str(o.wasfatyCode),
    wasfatyPrice: num(o.wasfatyPrice),
    materialStatus: str(o.materialStatus),
    isSelected: bool(o.isSelected),
  }
}

export function readWpOrderLine(v: unknown): WpOrderLine {
  const o = obj(v)
  return {
    activityId: str(o.activityId),
    genericCode: str(o.genericCode),
    instructions: str(o.instructions),
    arabicInstructions: str(o.arabicInstructions),
    duration: str(o.duration),
    refills: num(o.refills),
    selectedDrugCode: str(o.selectedDrugCode),
    selectedMaterialNumber: str(o.selectedMaterialNumber),
    selectedQuantity: num(o.selectedQuantity),
    wasfatyPrice: num(o.wasfatyPrice),
    materialStatus: str(o.materialStatus),
    activityStatus: str(o.activityStatus),
    rejectionReason: str(o.rejectionReason),
    tradeDrugs: arr(o.tradeDrugs).map(readWpOrderTradeDrug),
  }
}

export function readWpOrderDetail(v: unknown): WpOrderDetail {
  const o = obj(v)
  return {
    orderId: str(o.orderId),
    orderNo: str(o.orderNo),
    vendorId: str(o.vendorId),
    branchLicense: str(o.branchLicense),
    branchDivision: str(o.branchDivision),
    storeCode: str(o.storeCode),
    erxReference: str(o.erxReference),
    patientName: str(o.patientName),
    maskedNationalId: str(o.maskedNationalId),
    isPickup: bool(o.isPickup),
    deliveryDate: str(o.deliveryDate),
    deliveryTimeSlotId: str(o.deliveryTimeSlotId),
    deliveryTimeSlotStartTime: str(o.deliveryTimeSlotStartTime),
    deliveryTimeSlotEndTime: str(o.deliveryTimeSlotEndTime),
    orderStatus: str(o.orderStatus),
    materialStatus: str(o.materialStatus),
    responseType: str(o.responseType),
    userId: str(o.userId),
    flags: Object.fromEntries(WP_ORDER_FLAGS.map((f) => [f, bool(o[f])])) as Record<WpOrderFlag, boolean>,
    stamps: Object.fromEntries(WP_ORDER_STAMPS.map((s) => [s, stamp(o[s])])) as Record<WpOrderStamp, string | null>,
    lines: arr(o.lines).map(readWpOrderLine),
    timeline: readWpTimeline(o.timeline),
  }
}

// ── Oms 1073: the patient reveal (BackOffice 5052) and the store list (BackOffice 5053) ──────────────────────────────

/** The reveal's refusals (400, `errors[0].errorCode`), beside `WP_ORDER_CONSOLE_ERRORS.orderNotFound`. */
export const WP_ORDER_REVEAL_ERRORS = {
  /** No user on the session: a reveal nobody can be named for is not made. */
  noUser: 'WPO-05201',
  /** The log row could not be written, so nothing is shown. Try again. */
  notLogged: 'WPO-05202',
} as const

/**
 * `POST WasfatyWeb/WpOrders/Reveal` body `{orderId}` — the patient in full (`WpOrderPatientDetails`), answered only after
 * the reveal's log row (who, when, which order) is committed. 🚩 Held in the view's own state while the order is open,
 * never in a query cache (spec 5048 D5).
 */
export interface WpPatientDetails {
  orderId: string
  orderNo: string
  patientName: string
  nationalId: string
  dateOfBirth: string
  bloodGroup: string
  addressLine1: string
  addressLine2: string
  area: string
  city: string
  /** `0, 0` when the order carries no location. */
  latitude: number
  longitude: number
  /** The logged time of this reveal (local). */
  revealedAt: string
}

export function readWpPatientDetails(v: unknown): WpPatientDetails {
  const o = obj(v)
  return {
    orderId: str(o.orderId),
    orderNo: str(o.orderNo),
    patientName: str(o.patientName),
    nationalId: str(o.nationalId),
    dateOfBirth: str(o.dateOfBirth),
    bloodGroup: str(o.bloodGroup),
    addressLine1: str(o.addressLine1),
    addressLine2: str(o.addressLine2),
    area: str(o.area),
    city: str(o.city),
    latitude: num(o.latitude),
    longitude: num(o.longitude),
    revealedAt: str(o.revealedAt),
  }
}

/** The patient's map link, or `null` when the order carries no location (`0, 0`). */
export function wpPatientMapUrl(latitude: number, longitude: number): string | null {
  if (latitude === 0 && longitude === 0) return null
  return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`
}

/** The list's status filters (`WpOrderListStatuses`), as the door spells them; `''` lists every status. The first five
 *  are the order's lifecycle stage; `active` (still on the store's till list) cuts across them. */
export const WP_ORDER_LIST_STATUSES = ['new', 'allocated', 'submitted', 'pickedUp', 'cancelled', 'active'] as const
export type WpOrderListStatus = (typeof WP_ORDER_LIST_STATUSES)[number]

/** The list's refusals (400, `errors[0].errorCode`). */
export const WP_ORDER_LIST_ERRORS = {
  /** The range ends before it starts, or spans more than 31 days. */
  rangeInvalid: 'WPO-05301',
  storeRequired: 'WPO-05302',
  unknownStatus: 'WPO-05303',
} as const

/** The longest range the list takes, both ends counted (`WpOrderListService.MaxRangeDays`). */
export const WP_ORDER_LIST_MAX_DAYS = 31
/** Rows a page the console asks for (the door's default; its most is 100). */
export const WP_ORDER_LIST_PAGE_SIZE = 50

/** `POST WasfatyWeb/WpOrders/List`'s body (`WpOrderListRequest`): dates are whole days, `yyyy-MM-dd`; page is 1-based. */
export interface WpOrderListRequest {
  storeCode: string
  fromDate: string
  toDate: string
  status: WpOrderListStatus | ''
  page: number
  pageSize: number
}

/** One page of a store's orders (`WpOrderListResult`), newest first, in the search's row shape (the id masked). */
export interface WpOrderListResult {
  orders: WpOrderSearchRow[]
  page: number
  pageSize: number
  /** Every order the filter matches, across all pages. */
  totalCount: number
  hasMore: boolean
}

/** One page off the wire. A page or page size that is missing or not positive is the one asked for (`asked`), so the
 *  pager never divides by zero or sits on page 0. */
export function readWpOrderListResult(v: unknown, asked: { page: number; pageSize: number }): WpOrderListResult {
  const o = obj(v)
  const positive = (x: unknown, fallback: number) => (num(x) > 0 ? num(x) : fallback)
  return {
    orders: arr(o.orders).map(readWpOrderSearchRow),
    page: positive(o.page, asked.page),
    pageSize: positive(o.pageSize, asked.pageSize > 0 ? asked.pageSize : WP_ORDER_LIST_PAGE_SIZE),
    totalCount: num(o.totalCount),
    hasMore: bool(o.hasMore),
  }
}
