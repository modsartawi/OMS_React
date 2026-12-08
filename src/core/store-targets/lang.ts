/**
 * Store targets' page language (BackOffice spec 4974 "Arabic and English, right to left"), as special requests do it: page
 * only, in the URL (`?lang=en|ar`) so a link and Back keep it; the page's words come from a translator fixed to it and the
 * page root carries `dir`. The app's chrome stays English. Web 1063's pages read the same hook.
 */
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { dirOf } from '@/core/command-center-routes'
import { stLangOf, type StLang } from './routes'

export function useStLang(ns: string) {
  const [params, setParams] = useSearchParams()
  const lang = stLangOf(params.get('lang'))
  const { t } = useTranslation(ns, { lng: lang })
  const setLang = (option: StLang) => {
    if (option === lang) return
    const next = new URLSearchParams(params)
    next.set('lang', option)
    setParams(next, { replace: true })
  }
  return { lang, dir: dirOf(lang), t, setLang }
}
