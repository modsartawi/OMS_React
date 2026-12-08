/**
 * The Shoppers page's language (oms 1059, "Arabic and English, right to left"): page-only, in the URL (`?lang=en|ar`), as
 * the command center's and the promotion page's — a link and Back keep it, the page's words come from a translator fixed
 * to it (`shopperT`), and the page root carries `dir`.
 */
import { useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { langOf } from '@/core/command-center-routes'
import type { CcLang } from '@/core/models/command-center'
import { shopperT } from '@/core/shoppers/figures'

export { SHOPPERS_NS as NS } from '@/core/shoppers/figures'

/** The page language, its fixed translator and the switch (the pressed language goes nowhere). */
export function useShoppersLang() {
  const [params, setParams] = useSearchParams()
  const lang = langOf(params.get('lang'))
  const t = useMemo(() => shopperT(lang), [lang])
  const setLang = (option: CcLang) => {
    if (option === lang) return
    const next = new URLSearchParams(params)
    next.set('lang', option)
    setParams(next, { replace: true })
  }
  return { lang, t, setLang }
}
