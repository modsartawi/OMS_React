/**
 * The Promotion performance page's language (4509, "English and Arabic, right to left"): page-only, in the URL
 * (`?lang=en|ar`), as the command center's (`@/features/analytics/command-center/lang`, decisions §3) — a link and Back
 * keep it, the page's words come from a translator fixed to it, and the page root carries `dir`.
 */
import { useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { langOf } from '@/core/command-center-routes'
import i18n from '@/core/i18n'
import type { CcLang } from '@/core/models/command-center'

export const NS = 'promotion-performance'

/** The page language, its fixed translator and the switch (the pressed language goes nowhere). */
export function usePpLang() {
  const [params, setParams] = useSearchParams()
  const lang = langOf(params.get('lang'))
  const t = useMemo(() => i18n.getFixedT(lang, NS), [lang])
  const setLang = (option: CcLang) => {
    if (option === lang) return
    const next = new URLSearchParams(params)
    next.set('lang', option)
    setParams(next, { replace: true })
  }
  return { lang, t, setLang }
}

export type PpT = ReturnType<typeof usePpLang>['t']
