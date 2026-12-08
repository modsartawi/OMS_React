/**
 * Field visits' addresses (BackOffice spec 4966): `/field-visits/*` is the area's URL prefix and nav group. The phone's
 * visit (oms 1061) lives at `/field-visits/visit`; 1062 adds the desktop pages beside it. The page language rides in
 * `?lang=en|ar` (Arabic is right to left), kept on every link.
 */
import { langOf } from '@/core/command-center-routes'

export const FV_AREA_PATH = '/field-visits'
/** 'Start a visit' (web 1061). */
export const FV_VISIT_PATH = `${FV_AREA_PATH}/visit`
/** One visit on the phone: `/field-visits/visit/:visitId`. */
export const FV_VISIT_PATTERN = `${FV_VISIT_PATH}/:visitId`

export type FvLang = 'en' | 'ar'
export const fvLangOf = (value: string | null | undefined): FvLang => langOf(value)

const withLang = (path: string, lang: FvLang) => (lang === 'ar' ? `${path}?lang=ar` : path)

export const fvStartHref = (lang: FvLang = 'en') => withLang(FV_VISIT_PATH, lang)
export const fvVisitHref = (visitId: string, lang: FvLang = 'en') => withLang(`${FV_VISIT_PATH}/${encodeURIComponent(visitId)}`, lang)
