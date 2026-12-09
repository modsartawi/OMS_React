/**
 * Test-only: draw a Wasfaty page or panel to static markup (no DOM, no effects) inside a router, a query cache and an
 * i18next instance holding the given namespaces in both languages. Not imported by app code. (The shape of
 * `@/core/reporting/test-render`.)
 */
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import i18next from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router'
import { PERMISSIONS_KEY } from '@/core/permissions'

export type Bundles = Record<string, { en: object; ar: object }>

export function drawWasfaty(
  element: ReactElement,
  bundles: Bundles,
  { lng = 'en', client = new QueryClient(), url = '/' }: { lng?: 'en' | 'ar'; client?: QueryClient; url?: string } = {},
): string {
  const names = Object.keys(bundles)
  const i18n = i18next.createInstance()
  void i18n.init({
    lng,
    fallbackLng: 'en',
    ns: names,
    defaultNS: names[0],
    resources: {
      en: Object.fromEntries(names.map((n) => [n, bundles[n].en])),
      ar: Object.fromEntries(names.map((n) => [n, bundles[n].ar])),
    },
    interpolation: { escapeValue: false },
    initAsync: false,
  })
  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client },
      createElement(I18nextProvider, { i18n }, createElement(MemoryRouter, { initialEntries: [url] }, element)),
    ),
  )
}

/** A query cache holding the permissions answer (`screens`) and each `[key, data]`, as the page would after its reads. */
export function seededWasfaty(screens: string[], entries: [readonly unknown[], unknown][] = []): QueryClient {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  client.setQueryData(PERMISSIONS_KEY, { screens, extras: {}, version: '' })
  for (const [key, data] of entries) client.setQueryData(key, data)
  return client
}
