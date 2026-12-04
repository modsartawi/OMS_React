/**
 * The store profile's pure half (oms 948, BackOffice spec 4165 "The store profile"; BO 4177 as shipped — 1014): the URL ⇄
 * the request, and the server's query the read and the export share. The route names the pharmacy
 * (`STORE_PROFILE_PATTERN`); the query string names the period and the language, written and read back by
 * `@/core/command-center-routes` (`periodOf`, `withPeriod`), so every link into the page and every period change land on
 * the same request.
 */
import { langOf, periodOf, type CcPeriodChoice, type CcPeriodOption } from '@/core/command-center-routes'
import type { CcLang } from '@/core/models/command-center'

/** What the page asks the server for. */
export type StoreProfileRequest = CcPeriodChoice & { storeCode: string; lang: CcLang }

/** The request a URL names: the route's pharmacy, the query's period (none named: the rolling 4 weeks) and language. */
export function storeRequestOf(route: { storeCode?: string }, params: URLSearchParams): StoreProfileRequest {
  return { storeCode: route.storeCode ?? '', ...(periodOf(params) ?? { period: 'rolling4' }), lang: langOf(params.get('lang')) }
}

/**
 * A period in the server's words (BO 4177 / 4178 `period`): none for the rolling 4 weeks (both routes' default, the 4 weeks
 * ending yesterday), `year-to-date`, or `yyyy-MM-dd..yyyy-MM-dd`.
 */
export const serverPeriodOf = (option: CcPeriodOption | undefined): string | undefined =>
  option?.period === 'ytd' ? 'year-to-date' : option?.period === 'dates' ? `${option.from}..${option.to}` : undefined

/**
 * The server's query (BO 4177), shared by the read and the export. The page language is asked (review of 1013/1014, BO
 * spec 4672 R9): the range section's cells (the mark, the walk-in note) are written in it, for the page and the workbook.
 */
export function storeProfileParams(request: StoreProfileRequest): Record<string, string> {
  const period = serverPeriodOf(request)
  return { ...(period ? { period } : {}), language: request.lang }
}

/** The server's path for the pharmacy: `CommandCenter/StoreProfile/{store}`. */
export const storeProfilePath = (request: StoreProfileRequest): string => `CommandCenter/StoreProfile/${encodeURIComponent(request.storeCode)}`
