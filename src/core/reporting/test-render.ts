/**
 * Test-only: draw a report-rail component (the viewer, My reports & exports) to static markup — no DOM, no effects —
 * inside a router, a query cache and an i18next instance holding the `report-viewer` and `my-reports` namespaces (and
 * `inquiry-export`, for an export's screen name) in both languages. Not imported by app code.
 */
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import i18next from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router'
import viewerEn from '@/locales/en/report-viewer.json'
import viewerAr from '@/locales/ar/report-viewer.json'
import runsEn from '@/locales/en/my-reports.json'
import runsAr from '@/locales/ar/my-reports.json'
import exportEn from '@/locales/en/inquiry-export.json'
import exportAr from '@/locales/ar/inquiry-export.json'

export function drawRail(element: ReactElement, lng: 'en' | 'ar' = 'en', client = new QueryClient()): string {
  const i18n = i18next.createInstance()
  void i18n.init({
    lng,
    fallbackLng: 'en',
    ns: ['report-viewer', 'my-reports', 'inquiry-export'],
    defaultNS: 'report-viewer',
    resources: {
      en: { 'report-viewer': viewerEn, 'my-reports': runsEn, 'inquiry-export': exportEn },
      ar: { 'report-viewer': viewerAr, 'my-reports': runsAr, 'inquiry-export': exportAr },
    },
    interpolation: { escapeValue: false },
    initAsync: false,
  })
  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client },
      createElement(I18nextProvider, { i18n }, createElement(MemoryRouter, null, element)),
    ),
  )
}

/** A query cache already holding `data` under each key, as the screen would after its first read. */
export function seeded(entries: [readonly unknown[], unknown][]): QueryClient {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  for (const [key, data] of entries) client.setQueryData(key, data)
  return client
}
