/**
 * Test-only: draw a store card component to static markup (no DOM, no effects) inside a query cache and an i18next
 * instance holding the `store-card` namespace in both languages. Not imported by app code. Prior art:
 * `src/features/organisation/hierarchy-board/test-render.ts`.
 */
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import i18next from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router'
import en from '@/locales/en/store-card.json'
import ar from '@/locales/ar/store-card.json'
import type { StoreCardView } from './api'

export function drawCard(element: ReactElement, lng: 'en' | 'ar' = 'en'): string {
  const i18n = i18next.createInstance()
  void i18n.init({
    lng,
    fallbackLng: 'en',
    ns: ['store-card'],
    defaultNS: 'store-card',
    resources: { en: { 'store-card': en }, ar: { 'store-card': ar } },
    interpolation: { escapeValue: false },
    initAsync: false,
  })
  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client: new QueryClient() },
      createElement(I18nextProvider, { i18n }, createElement(MemoryRouter, null, element)),
    ),
  )
}

export const card = (extra: Partial<StoreCardView> = {}): StoreCardView => ({
  storeCode: 'S101',
  name: 'Olaya Main',
  closed: false,
  hasCard: true,
  regionAreaName: 'Al-Olaya',
  region: 'Riyadh',
  ksaRegion: 'Center',
  city: 'Riyadh',
  storeAddress: 'Olaya Street',
  country: 'KSA',
  networkID: 'NT0001',
  storeType: 'PH',
  storeSubType: 'Community',
  storeClinicType: 'Community',
  wasfatyRefill: false,
  salesOrganization: '1000',
  documentCurrency: 'SAR',
  bmStore: 'P101',
  address1: 'Olaya Street 12',
  address2: '',
  phone1: '0112345678',
  phone2: '',
  ...extra,
})
