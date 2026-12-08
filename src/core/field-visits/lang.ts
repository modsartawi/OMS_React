/**
 * Field visits' page language (BackOffice spec 4966 "Arabic and English, right to left"), as special requests and the
 * command center do it: page-only, in the URL (`?lang=en|ar`) so a link and Back keep it; the page's words come from a
 * translator fixed to it and the page root carries `dir`. The app's chrome stays English.
 */
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { dirOf } from '@/core/command-center-routes'
import { fvLangOf, type FvLang } from './routes'

export function useFvLang(ns: string) {
  const [params, setParams] = useSearchParams()
  const lang = fvLangOf(params.get('lang'))
  const { t } = useTranslation(ns, { lng: lang })
  const setLang = (option: FvLang) => {
    if (option === lang) return
    const next = new URLSearchParams(params)
    next.set('lang', option)
    setParams(next, { replace: true })
  }
  return { lang, dir: dirOf(lang), t, setLang }
}

/** A checklist wording in the page language: its Arabic on an Arabic page when there is one, else its English. */
export const wordingOf = (w: { textEn: string; textAr: string }, lang: FvLang): string => (lang === 'ar' ? w.textAr || w.textEn : w.textEn || w.textAr)

/** A section's name in the page language. */
export const sectionNameOf = (s: { nameEn: string; nameAr: string }, lang: FvLang): string => (lang === 'ar' ? s.nameAr || s.nameEn : s.nameEn || s.nameAr)
