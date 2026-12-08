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
 * 🔌 THE HOOK 1064 LEFT FOR WEB 1063, now connected: "Answer with a correction" opens the target owner's correction of the
 * store's month carrying the request (`?store=&month=&request=`), so 4977's correction door answers it (`requestId` in its
 * body, BackOffice 4978's `IStoreTargetRequestCorrections`, in the same transaction).
 */
export const ST_CORRECTION_PATH = `${ST_AREA_PATH}/correct`

/** The target owner's month (web 1063): load the workbook, its checks, the compare, the publish. `?month=yyyy-MM`. */
export const ST_MONTH_PATH = `${ST_AREA_PATH}/month`
/** A store's month (web 1063): what it holds, its versions, its corrections. `?month=&store=`. */
export const ST_STORE_MONTH_PATH = `${ST_AREA_PATH}/store`
/** A month's corrections by area (web 1063). `?month=&area=`. */
export const ST_CORRECTIONS_PATH = `${ST_AREA_PATH}/corrections`
/** A store user's own target and its parts (web 1063), at a till's width. `?month=&store=`. */
export const ST_MINE_PATH = `${ST_AREA_PATH}/mine`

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

/** `yyyy-MM` of a date (local: the estate's one wall clock). */
export const monthText = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`

/** The month a link names (`yyyy-MM`, years 2000-2999 as the server takes them), else this month. */
export function stMonthOf(value: string | null | undefined, now: Date = new Date()): string {
  const m = /^(2\d{3})-(0[1-9]|1[0-2])$/.exec((value ?? '').trim())
  return m ? `${m[1]}-${m[2]}` : monthText(now)
}

/** The month before `yyyy-MM`. */
export function monthBefore(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return monthText(new Date(y, m - 2, 1))
}

const withQuery = (path: string, pairs: [string, string | undefined][], lang: StLang) => {
  const q = new URLSearchParams()
  for (const [k, v] of pairs) if (v) q.set(k, v)
  if (lang === 'ar') q.set('lang', 'ar')
  const text = q.toString()
  return text ? `${path}?${text}` : path
}

export const stMonthHref = (month: string, lang: StLang = 'en') => withQuery(ST_MONTH_PATH, [['month', month]], lang)
export const stStoreMonthHref = (r: { store: string; month: string }, lang: StLang = 'en') =>
  withQuery(ST_STORE_MONTH_PATH, [['month', r.month], ['store', r.store]], lang)
export const stCorrectionsHref = (r: { month: string; area?: string }, lang: StLang = 'en') =>
  withQuery(ST_CORRECTIONS_PATH, [['month', r.month], ['area', r.area]], lang)
export const stMineHref = (month: string, lang: StLang = 'en') => withQuery(ST_MINE_PATH, [['month', month]], lang)
