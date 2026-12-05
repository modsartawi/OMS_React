/**
 * Test-only: draw a reporting-console component to static markup (no DOM, no effects) inside a router, a query cache
 * and an i18next instance holding the `reporting-console` and `report-viewer` (the in-place result, 4832) namespaces in both languages. Not imported by app code.
 * (The shape of `@/core/inquiry-export/test-render`.)
 */
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import i18next from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router'
import en from '@/locales/en/reporting-console.json'
import ar from '@/locales/ar/reporting-console.json'
import viewerEn from '@/locales/en/report-viewer.json'
import viewerAr from '@/locales/ar/report-viewer.json'

export function drawConsole(element: ReactElement, lng: 'en' | 'ar' = 'en', client = new QueryClient(), url = '/'): string {
  const i18n = i18next.createInstance()
  void i18n.init({
    lng,
    fallbackLng: 'en',
    ns: ['reporting-console', 'report-viewer'],
    defaultNS: 'reporting-console',
    resources: {
      en: { 'reporting-console': en, 'report-viewer': viewerEn },
      ar: { 'reporting-console': ar, 'report-viewer': viewerAr },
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

/** A query cache already holding `data` under `key`, as the screen would after its first read. */
export function seeded(entries: [readonly unknown[], unknown][]): QueryClient {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  for (const [key, data] of entries) client.setQueryData(key, data)
  return client
}
