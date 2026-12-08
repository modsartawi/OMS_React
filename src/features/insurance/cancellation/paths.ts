/**
 * Insurance invoice cancellation's addresses (oms 1060, BackOffice spec 4960), under the Insurance area's `/insurance/*`.
 * The page language rides in `?lang=ar` (Arabic, right to left), kept on every link; English is the default and left out.
 */
import type { IcLang } from './rules'

export const IC_PATH = '/insurance/cancellation'
/** A new request (the store's). */
export const IC_NEW_PATH = `${IC_PATH}/new`
/** The insurance team's list. */
export const IC_TEAM_PATH = `${IC_PATH}/team`
export const IC_FIGURES_PATH = `${IC_PATH}/figures`
export const IC_REASONS_PATH = `${IC_PATH}/reasons`
/** One request: `/insurance/cancellation/requests/:requestId`. */
export const IC_REQUESTS_PATH = `${IC_PATH}/requests`

const withLang = (path: string, lang: IcLang) => (lang === 'ar' ? `${path}?lang=ar` : path)

export const icStoreHref = (lang: IcLang = 'en') => withLang(IC_PATH, lang)
export const icNewHref = (lang: IcLang = 'en') => withLang(IC_NEW_PATH, lang)
export const icTeamHref = (lang: IcLang = 'en') => withLang(IC_TEAM_PATH, lang)
export const icFiguresHref = (lang: IcLang = 'en') => withLang(IC_FIGURES_PATH, lang)
export const icReasonsHref = (lang: IcLang = 'en') => withLang(IC_REASONS_PATH, lang)
export const icRequestHref = (requestId: string, lang: IcLang = 'en') => withLang(`${IC_REQUESTS_PATH}/${encodeURIComponent(requestId)}`, lang)
