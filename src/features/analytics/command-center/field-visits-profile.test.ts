/**
 * oms 1062 (BackOffice spec 4966 / 4972): the store profile's `field-visits` card — the last visit, its score and the open
 * points. 🚩 The card is the server's section: while field visits are switched off the profile does not carry it, and the
 * page draws no card. With it, the open points and the last visit open the pharmacy's field visits page for a reader of
 * field visits (`FieldVisits:03`); for anyone else they stand alone.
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

// The section exactly as BackOffice 4972 `CommandCenterStoreProfileService.FieldVisitsAsync` sends it.
const section = (): CcProfileSection =>
  ({
    key: 'field-visits',
    title: { en: 'Field visits', ar: 'الزيارات الميدانية' },
    sheet: 'Field visits',
    note: { en: "The pharmacy's last field visit and its score…", ar: 'آخر زيارة ميدانية للصيدلية ونتيجتها…' },
    notAvailable: false,
    state: 'available',
    lastGood: '',
    columns: [
      { key: 'lastVisitDay', label: { en: 'Last visit', ar: 'آخر زيارة' }, unit: 'text' },
      { key: 'lastScore', label: { en: 'Its score', ar: 'نتيجتها' }, unit: 'share' },
      { key: 'lastClosedBySystem', label: { en: 'Closed at midnight by the system', ar: 'أغلقها النظام عند منتصف الليل' }, unit: 'flag' },
      { key: 'lastVisitorLevel', label: { en: "Visitor's level", ar: 'مستوى الزائر' }, unit: 'text' },
      { key: 'openPoints', label: { en: 'Open points', ar: 'الملاحظات المفتوحة' }, unit: 'count' },
      { key: 'oldestOpenPointDays', label: { en: 'Oldest open point, days', ar: 'أقدم ملاحظة مفتوحة بالأيام' }, unit: 'count' },
    ],
    rows: [{ store: 'P166', lastVisitDay: '2026-12-07', lastScore: 0.8235, lastClosedBySystem: false, lastVisitorLevel: 'SUPERVISOR', openPoints: 3, oldestOpenPointDays: 41 }],
  }) as unknown as CcProfileSection

const enT = i18n.getFixedT('en', 'command-center')

function page(profile: CcStoreProfile, screens: string[]) {
  const client = new QueryClient()
  const answer: PermissionsAnswer = {
    screens,
    extras: { fileServerReady: false, notificationCenterOn: false, commandCenterOn: true, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
    version: 'v',
  }
  client.setQueryData(PERMISSIONS_KEY, answer)
  client.setQueryData(storeProfileQuery({ storeCode: 'P166', period: 'rolling4', lang: 'en' }).queryKey, profile)
  return renderToStaticMarkup(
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
}

describe('the store profile’s field visits card', () => {
  it('🚩 absent when the route does not return it (field visits switched off)', () => {
    const html = page({ ...storeFixture(), sections: storeFixture().sections.filter((s) => s.key !== 'field-visits') }, ['Analytics:03', 'FieldVisits:03'])
    expect(html).not.toContain('Field visits')
    expect(html).not.toContain('/field-visits/')
  })

  it('drawn when the route returns it: the last visit, its score and the open points, linked for a field visits reader', () => {
    const html = page({ ...storeFixture(), sections: [section()] }, ['Analytics:03', 'FieldVisits:03'])
    expect(html).toContain('Field visits')
    expect(html).toContain('2026-12-07')
    expect(html).toContain('href="/field-visits/store/P166"')
  })

  it('the open points and the last visit link to the store’s page, in the page language; no link without the grant', () => {
    const view = storeSectionView(section(), 'ar', i18n.getFixedT('ar', 'command-center'), undefined, { fieldVisits: true })
    expect(view.rows[0].targets).toEqual({
      openPoints: { kind: 'link', href: '/field-visits/store/P166?lang=ar' },
      lastVisitDay: { kind: 'link', href: '/field-visits/store/P166?lang=ar' },
    })
    expect(storeSectionView(section(), 'en', enT, undefined, { fieldVisits: false }).rows[0].targets).toBeUndefined()
    expect(storeSectionView(section(), 'en', enT).rows[0].targets).toBeUndefined()
  })
})
