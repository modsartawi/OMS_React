/**
 * Test-only (oms 1003): draw a store-duty component to static markup (no DOM, no effects) inside a query cache and an
 * i18next instance holding the `store-duty` namespace in both languages. Not imported by app code.
 * Prior art: `src/features/help/test-render.ts`.
 */
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import i18next from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router'
import storeDuty from '@/locales/en/store-duty.json'
import storeDutyAr from '@/locales/ar/store-duty.json'

function instance(lng: 'en' | 'ar') {
  const i18n = i18next.createInstance()
  void i18n.init({
    lng,
    fallbackLng: 'en',
    ns: ['store-duty'],
    defaultNS: 'store-duty',
    resources: { en: { 'store-duty': storeDuty }, ar: { 'store-duty': storeDutyAr } },
    interpolation: { escapeValue: false },
    initAsync: false,
  })
  return i18n
}

const instances = { en: instance('en'), ar: instance('ar') }

export function drawDuty(element: ReactElement, lng: 'en' | 'ar' = 'en', client = new QueryClient()): string {
  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client },
      createElement(I18nextProvider, { i18n: instances[lng] }, createElement(MemoryRouter, null, element)),
    ),
  )
}
