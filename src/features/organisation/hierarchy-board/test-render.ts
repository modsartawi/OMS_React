/**
 * Test-only: draw a board component to static markup (no DOM, no effects) inside a router, a query cache and an
 * i18next instance holding the `hierarchy-board` namespace in both languages, plus a small Operations fixture.
 * Not imported by app code. Prior art: `src/features/help/test-render.ts`.
 */
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import i18next from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router'
import en from '@/locales/en/hierarchy-board.json'
import ar from '@/locales/ar/hierarchy-board.json'
import type { OrgBoardPosition, OrgBoardStore, OrgPersonView } from '@/core/organisation/board'

export function drawBoard(element: ReactElement, lng: 'en' | 'ar' = 'en'): string {
  const i18n = i18next.createInstance()
  void i18n.init({
    lng,
    fallbackLng: 'en',
    ns: ['hierarchy-board'],
    defaultNS: 'hierarchy-board',
    resources: { en: { 'hierarchy-board': en }, ar: { 'hierarchy-board': ar } },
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

export const person = (id: string, nameEn: string, nameAr: string): OrgPersonView => ({
  personId: id,
  employeeNumber: `E${id}`,
  nameEn,
  nameAr,
  email: '',
})

export const store = (storeCode: string, nameEn: string, extra: Partial<OrgBoardStore> = {}): OrgBoardStore => ({
  storeCode,
  nameEn,
  closed: false,
  plannedMove: null,
  yours: false,
  ...extra,
})

const position = (p: Partial<OrgBoardPosition> & Pick<OrgBoardPosition, 'positionId' | 'levelCode' | 'levelRank' | 'nameEn'>): OrgBoardPosition => ({
  parentPositionId: null,
  nameAr: `${p.nameEn} AR`,
  holder: null,
  vacant: false,
  acting: null,
  storeCount: 0,
  stores: [],
  deputies: [],
  yours: false,
  ...p,
})

const director = person('1', 'Omar Haddad', 'عمر حداد')
const senior = person('2', 'Lina Saleh', 'لينا صالح')
const deputy = person('3', 'Sami Nasser', 'سامي ناصر')

/**
 * Director › District › Senior › two patches. Patch "Olaya" is held with a partial deputy cover and a store moving;
 * patch "Malaz" is vacant, so the senior acts for it.
 */
export const FIXTURE: OrgBoardPosition[] = [
  // Listed child-first on purpose: the tree must not depend on the wire's order.
  position({
    positionId: 'p-olaya',
    parentPositionId: 'p-senior',
    levelCode: 'OPS_SUPERVISOR',
    levelRank: 4,
    nameEn: 'Olaya',
    holder: person('4', 'Huda Karim', 'هدى كريم'),
    storeCount: 2,
    stores: [
      store('P101', 'Olaya Main'),
      store('P102', 'Olaya North', { plannedMove: { effectiveDate: '2026-12-01', toPatchPositionId: 'p-malaz', changeSetId: 'cs1' } }),
    ],
    deputies: [{ coverId: 'c1', deputy, allStores: false, storeCodes: ['P101'], fromDate: '2026-11-20', toDate: '2026-12-10' }],
  }),
  position({
    positionId: 'p-malaz',
    parentPositionId: 'p-senior',
    levelCode: 'OPS_SUPERVISOR',
    levelRank: 4,
    nameEn: 'Malaz',
    vacant: true,
    acting: senior,
    storeCount: 1,
    stores: [store('P201', 'Malaz Gate')],
  }),
  position({ positionId: 'p-senior', parentPositionId: 'p-district', levelCode: 'OPS_SENIOR', levelRank: 3, nameEn: 'Riyadh East', holder: senior, storeCount: 3 }),
  position({ positionId: 'p-district', parentPositionId: 'p-director', levelCode: 'OPS_DISTRICT', levelRank: 2, nameEn: 'Riyadh', holder: director, storeCount: 3 }),
  position({ positionId: 'p-director', levelCode: 'OPS_DIRECTOR', levelRank: 1, nameEn: 'Operations', holder: director, storeCount: 3 }),
]
