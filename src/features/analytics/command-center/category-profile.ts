/**
 * The category profile's pure half (oms 949, BackOffice spec 4165 "The category profile"; BO 4178 as shipped — 1017): the
 * URL ⇄ the request, and the server query the read and the export share. The route names the depth and the top-level
 * category (`CATEGORY_PROFILE_PATTERN`); the query string names the second level (`classB`), the narrowing, the period
 * and the language, written and read back by `@/core/command-center-routes`, so every link into the page and every
 * filter change land on the same request.
 */
import { langOf, periodOf, scopeOf, type CcPeriodOption } from '@/core/command-center-routes'
import type { CcCategoryLevel, CcLang, CcScope } from '@/core/models/command-center'
import { serverPeriodOf } from './store-profile'

/** What the page asks the server for. No period named: the server's default (the four weeks ending yesterday). */
export type CategoryProfileRequest = {
  level: CcCategoryLevel
  /** The top-level category (the warehouse's name). */
  code: string
  /** At the second level: its name (the warehouse's ClassB). */
  classB?: string
  scope: CcScope
  lang: CcLang
} & CcPeriodOption

/** The request a URL names: the route's depth and category, the query's second level, narrowing, period and language. */
export function categoryRequestOf(route: { level?: string; code?: string }, params: URLSearchParams): CategoryProfileRequest {
  const second = route.level === 'second' && !!params.get('classB')
  return {
    level: second ? 'second' : 'top',
    code: route.code ?? '',
    ...(second ? { classB: params.get('classB') ?? '' } : {}),
    scope: scopeOf(params),
    ...periodOf(params),
    lang: langOf(params.get('lang')),
  }
}

/**
 * The server's query (BO 4178 `GET CommandCenter/Category`): `level`, `category`, `classB` at the second level, `region`
 * or `store` for a narrowing (the chain names neither), `period` in the server's words. The answer has no words: no
 * language is asked.
 */
export function categoryProfileParams(request: CategoryProfileRequest): Record<string, string> {
  const { level, code, classB, scope } = request
  const period = serverPeriodOf(request)
  return {
    level,
    category: code,
    ...(level === 'second' && classB ? { classB } : {}),
    ...(scope.kind === 'region' ? { region: scope.region } : {}),
    ...(scope.kind === 'store' ? { store: scope.storeCode } : {}),
    ...(period ? { period } : {}),
  }
}
