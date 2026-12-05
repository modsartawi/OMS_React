/**
 * oms 1048 (BackOffice spec 4780 / 4787): the store profile's `special-requests` section — one row of four counts (waiting
 * for the pharmacy's answer, arrived and not collected, each with its overdue ones). The two counts link to the list that
 * shows the same requests (`@/core/special-requests/lists` `srProfileLinks`): all requests for a view-all reader, the
 * store's page for a store's own reader, the same filter the count reads; no link for anyone else.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import i18n from '@/core/i18n'
import { STORE_PROFILE_PATTERN } from '@/core/command-center-routes'
import type { CcProfileSection, CcStoreProfile } from '@/core/models/command-center'
import { PERMISSIONS_KEY, type PermissionsAnswer } from '@/core/permissions'
import { storeSectionView } from './profile-table'
import StoreProfilePage from './StoreProfilePage'
import { storeProfileQuery } from './store-profile-api'
import { storeFixture } from './__fixtures__/store'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), blob: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

// The section exactly as BackOffice 4787 `CommandCenterStoreProfileService.SpecialRequestsAsync` sends it.
const section = (): CcProfileSection =>
  ({
    key: 'special-requests',
    title: { en: 'Special requests', ar: 'الطلبات الخاصة' },
    sheet: 'Special requests',
    note: { en: 'Customers’ special requests waiting for this pharmacy now…', ar: 'الطلبات الخاصة للعملاء التي تنتظر هذه الصيدلية الآن…' },
    notAvailable: false,
    state: 'available',
    lastGood: '',
    columns: [
      { key: 'waitingForStore', label: { en: "Waiting for the pharmacy's answer", ar: 'بانتظار رد الصيدلية' }, unit: 'count' },
      { key: 'waitingForStoreOverdue', label: { en: 'Of which past the limit', ar: 'منها تجاوزت المهلة' }, unit: 'count' },
      { key: 'arrivedNotCollected', label: { en: 'Arrived, not collected', ar: 'وصلت ولم تُستلم' }, unit: 'count' },
      { key: 'arrivedOverdue', label: { en: 'Of which past the collect days', ar: 'منها تجاوزت أيام الاستلام' }, unit: 'count' },
    ],
    rows: [{ store: 'P166', waitingForStore: 2, waitingForStoreOverdue: 1, arrivedNotCollected: 3, arrivedOverdue: 0 }],
  }) as unknown as CcProfileSection

const enT = i18n.getFixedT('en', 'command-center')

describe('the store profile’s special requests', () => {
  it('🚩 each count links to the list with the same filter — all requests for a view-all reader', () => {
    const view = storeSectionView(section(), 'en', enT, { viewAll: true, raise: false })
    const row = view.rows[0]
    expect(row.cells.waitingForStore).toBe('2')
    expect(row.targets?.waitingForStore).toEqual({ kind: 'link', href: '/special-requests/all?store=P166&state=WaitingForStore' })
    expect(row.targets?.arrivedNotCollected).toEqual({ kind: 'link', href: '/special-requests/all?store=P166&state=arrived' })
    expect(row.targets?.waitingForStoreOverdue).toBeUndefined()
  })

  it('the store’s own reader: the store’s page, in the page language; neither grant: the counts stand alone', () => {
    const ar = storeSectionView(section(), 'ar', i18n.getFixedT('ar', 'command-center'), { viewAll: false, raise: true })
    expect(ar.rows[0].targets?.arrivedNotCollected).toEqual({ kind: 'link', href: '/special-requests/store?store=P166&state=arrived&lang=ar' })
    expect(storeSectionView(section(), 'en', enT, { viewAll: false, raise: false }).rows[0].targets).toBeUndefined()
    expect(storeSectionView(section(), 'en', enT).rows[0].targets).toBeUndefined()
  })

  it('the page draws the links for a reader with the view-all grant', () => {
    const profile: CcStoreProfile = { ...storeFixture(), sections: [section()] }
    const client = new QueryClient()
    const answer: PermissionsAnswer = {
      screens: ['Analytics:03', 'SpecialRequests:03'],
      extras: { fileServerReady: false, notificationCenterOn: false, commandCenterOn: true, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
      version: 'v',
    }
    client.setQueryData(PERMISSIONS_KEY, answer)
    client.setQueryData(storeProfileQuery({ storeCode: 'P166', period: 'rolling4', lang: 'en' }).queryKey, profile)
    const html = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client },
        createElement(
          MemoryRouter,
          { initialEntries: ['/analytics/command-center/store/P166'] },
          createElement(Routes, null, createElement(Route, { path: STORE_PROFILE_PATTERN, element: createElement(StoreProfilePage) })),
        ),
      ),
    )
    expect(html).toContain('href="/special-requests/all?store=P166&amp;state=WaitingForStore"')
    expect(html).toContain('href="/special-requests/all?store=P166&amp;state=arrived"')
  })
})
