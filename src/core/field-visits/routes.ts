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

// ── oms 1062: the desktop pages ─────────────────────────────────────────────────────────────────────────────────────

/** The month plan as a calendar, per visitor (`?month=yyyy-MM&visitor=`). */
export const FV_PLAN_PATH = `${FV_AREA_PATH}/plan`
/** Scores by store, section, area, visitor or month; open points by age; stores not visited (`?by=&area=&from=&to=`). */
export const FV_READS_PATH = `${FV_AREA_PATH}/area`
/** A store's page: its visits, scores over time and open points. */
export const FV_STORE_PATH = `${FV_AREA_PATH}/store`
export const FV_STORE_PATTERN = `${FV_STORE_PATH}/:store`
/** One visit, read on a desktop (any reader of its store; the phone's page is the visitor's). */
export const FV_VISIT_READ_PATH = `${FV_AREA_PATH}/visits`
export const FV_VISIT_READ_PATTERN = `${FV_VISIT_READ_PATH}/:visitId`
/** The checklist master and its versions. */
export const FV_CHECKLIST_PATH = `${FV_AREA_PATH}/checklist`

/** A path with its query and the page language (`lang=ar` only when Arabic); '' and absent params are left out. */
export function fvHref(path: string, params: Record<string, string | undefined> = {}, lang: FvLang = 'en'): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v) q.set(k, v)
  if (lang === 'ar') q.set('lang', 'ar')
  const s = q.toString()
  return s ? `${path}?${s}` : path
}

export const fvStoreHref = (store: string, lang: FvLang = 'en') => fvHref(`${FV_STORE_PATH}/${encodeURIComponent(store)}`, {}, lang)
export const fvVisitReadHref = (visitId: string, lang: FvLang = 'en') => fvHref(`${FV_VISIT_READ_PATH}/${encodeURIComponent(visitId)}`, {}, lang)

/**
 * The command center store profile's `field-visits` card (BackOffice 4972): its open points and its last visit open the
 * pharmacy's field visits page — for a reader of field visits only (`FieldVisits:03`); null for anyone else.
 */
export const fvProfileHref = (store: string, canView: boolean, lang: FvLang): string | null => (canView && store ? fvStoreHref(store, lang) : null)
