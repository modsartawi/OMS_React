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

export type SrLang = 'en' | 'ar'

export const srLangOf = (value: string | null | undefined): SrLang => langOf(value)

const withLang = (path: string, lang: SrLang) => (lang === 'ar' ? `${path}?lang=ar` : path)

export const srStoreHref = (lang: SrLang = 'en') => withLang(SR_STORE_PATH, lang)
export const srNewHref = (lang: SrLang = 'en') => withLang(SR_NEW_PATH, lang)
export const srRequestHref = (requestId: string, lang: SrLang = 'en') =>
  withLang(`${SR_AREA_PATH}/requests/${encodeURIComponent(requestId)}`, lang)
