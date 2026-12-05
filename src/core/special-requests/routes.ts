/**
 * Special requests' addresses (BackOffice spec 4780): `/special-requests/*` is the area's URL prefix and nav group. In core
 * so 1048's lists link to one request's page without importing 1047's feature. The page language rides in `?lang=en|ar`
 * (Arabic is right to left), kept on every link.
 */
import { langOf } from '@/core/command-center-routes'

export const SR_AREA_PATH = '/special-requests'
/** The store's requests (web 1047). */
export const SR_STORE_PATH = `${SR_AREA_PATH}/store`
/** Raise a request (web 1047). */
export const SR_NEW_PATH = `${SR_AREA_PATH}/store/new`
/** One request's page: `/special-requests/requests/:requestId`. */
export const SR_REQUEST_PATTERN = `${SR_AREA_PATH}/requests/:requestId`

/** The insurance team's list (web 1048). */
export const SR_INSURANCE_PATH = `${SR_AREA_PATH}/insurance`
/** Purchasing's list (web 1048). */
export const SR_PURCHASING_PATH = `${SR_AREA_PATH}/purchasing`
/** All requests, every store's (web 1048). */
export const SR_ALL_PATH = `${SR_AREA_PATH}/all`
/** Stock not collected - to return or transfer (BackOffice spec 4780 review R6). */
export const SR_NOT_COLLECTED_PATH = `${SR_AREA_PATH}/not-collected`

export type SrLang = 'en' | 'ar'

export const srLangOf = (value: string | null | undefined): SrLang => langOf(value)

const withLang = (path: string, lang: SrLang) => (lang === 'ar' ? `${path}?lang=ar` : path)

export const srStoreHref = (lang: SrLang = 'en') => withLang(SR_STORE_PATH, lang)
export const srNewHref = (lang: SrLang = 'en') => withLang(SR_NEW_PATH, lang)
export const srRequestHref = (requestId: string, lang: SrLang = 'en') =>
  withLang(`${SR_AREA_PATH}/requests/${encodeURIComponent(requestId)}`, lang)

/** The filter a list reads from its address (`./lists` `srListFilterOf`). */
export interface SrListLink {
  store?: string
  /** A request state, or `arrived` ("arrived, call the customer"). */
  state?: string
  item?: string
  minAgeDays?: number
  overdue?: '' | 'yes' | 'no'
}

/** A list with its filter in the address: the store's page or all requests. Empty parts are left out. */
export function srListHref(list: 'store' | 'all', f: SrListLink, lang: SrLang = 'en'): string {
  const q = new URLSearchParams()
  if (f.store) q.set('store', f.store)
  if (f.state) q.set('state', f.state)
  if (f.item) q.set('item', f.item)
  if (f.minAgeDays) q.set('minAge', String(f.minAgeDays))
  if (f.overdue) q.set('overdue', f.overdue)
  if (lang === 'ar') q.set('lang', 'ar')
  const s = q.toString()
  return (list === 'all' ? SR_ALL_PATH : SR_STORE_PATH) + (s ? `?${s}` : '')
}

export const srInsuranceHref = (lang: SrLang = 'en') => withLang(SR_INSURANCE_PATH, lang)
export const srPurchasingHref = (lang: SrLang = 'en') => withLang(SR_PURCHASING_PATH, lang)
