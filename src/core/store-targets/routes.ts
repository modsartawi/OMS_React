/**
 * Store targets' addresses (BackOffice spec 4974): `/store-targets/*` is the area's URL prefix and nav group. Web 1064 holds
 * the change requests; web 1063 (the target owner's pages) adds its own leaves here. The page language rides in
 * `?lang=en|ar` (Arabic is right to left), kept on every link.
 */
import { langOf } from '@/core/command-center-routes'

export const ST_AREA_PATH = '/store-targets'
/** The requests the reader reads: their stores', or every store's (web 1064). */
export const ST_REQUESTS_PATH = `${ST_AREA_PATH}/requests`
/** Ask for a change (web 1064). */
export const ST_ASK_PATH = `${ST_AREA_PATH}/requests/new`
/** One request: `/store-targets/requests/:requestId`. */
export const ST_REQUEST_PATTERN = `${ST_AREA_PATH}/requests/:requestId`
/** The steps waiting for the reader: the supervisor's and the area manager's list (web 1064). */
export const ST_APPROVALS_PATH = `${ST_AREA_PATH}/approvals`
/** The target owner's list: requests every step approved, to answer (web 1064). */
export const ST_ANSWERS_PATH = `${ST_AREA_PATH}/answers`
/** The reasons a store may give, with "needs a file" (web 1064, the target owner's). */
export const ST_REASONS_PATH = `${ST_AREA_PATH}/reasons`

/**
 * 🔌 THE HOOK FOR WEB 1063. "Answer with a correction" opens the target owner's correction of the store's month, carrying the
 * request, so 4977's correction door links its answer (`requestId` in its body, BackOffice 4978's `IStoreTargetRequestCorrections`).
 * The page does not exist yet: while `ST_CORRECTION_PAGE_BUILT` is false the answers page says so instead of linking. 1063
 * mounts its correction page at `ST_CORRECTION_PATH` reading `?store=&month=&request=` (or changes this one builder), then
 * flips the flag.
 */
export const ST_CORRECTION_PATH = `${ST_AREA_PATH}/correct`
export const ST_CORRECTION_PAGE_BUILT = false

export type StLang = 'en' | 'ar'

export const stLangOf = (value: string | null | undefined): StLang => langOf(value)

const withLang = (path: string, lang: StLang) => (lang === 'ar' ? `${path}?lang=ar` : path)

export const stRequestsHref = (lang: StLang = 'en') => withLang(ST_REQUESTS_PATH, lang)
export const stAskHref = (lang: StLang = 'en') => withLang(ST_ASK_PATH, lang)
export const stRequestHref = (requestId: string, lang: StLang = 'en') => withLang(`${ST_REQUESTS_PATH}/${encodeURIComponent(requestId)}`, lang)
export const stApprovalsHref = (lang: StLang = 'en') => withLang(ST_APPROVALS_PATH, lang)
export const stAnswersHref = (lang: StLang = 'en') => withLang(ST_ANSWERS_PATH, lang)
export const stReasonsHref = (lang: StLang = 'en') => withLang(ST_REASONS_PATH, lang)

/** The correction of a request's store and month, answering it (web 1063's page; see the hook above). */
export function stCorrectionHref(r: { store: string; month: string; requestId: string }, lang: StLang = 'en'): string {
  const q = new URLSearchParams({ store: r.store, month: r.month, request: r.requestId })
  if (lang === 'ar') q.set('lang', 'ar')
  return `${ST_CORRECTION_PATH}?${q.toString()}`
}
