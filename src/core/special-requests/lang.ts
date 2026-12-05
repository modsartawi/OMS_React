/**
 * Special requests' page language (BackOffice spec 4780 "Arabic and English, right to left"), as the command center does
 * it (oms 946): page-only, in the URL (`?lang=en|ar`) so a link and Back keep it; the page's words come from a translator
 * fixed to it and the page root carries `dir`. The app's chrome stays English. 1048's lists read the same hook.
 */
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { dirOf } from '@/core/command-center-routes'
import { srLangOf, type SrLang } from './routes'

export function useSrLang(ns: string) {
  const [params, setParams] = useSearchParams()
  const lang = srLangOf(params.get('lang'))
  const { t } = useTranslation(ns, { lng: lang })
  const setLang = (option: SrLang) => {
    if (option === lang) return
    const next = new URLSearchParams(params)
    next.set('lang', option)
    setParams(next, { replace: true })
  }
  return { lang, dir: dirOf(lang), t, setLang }
}

/** A server's reason (refusal lists) in the page language: its Arabic on an Arabic page when sent, else its English (review S3). */
export const labelOf = (reason: { label: string; labelArabic?: string | null }, lang: SrLang): string =>
  lang === 'ar' ? reason.labelArabic || reason.label : reason.label
