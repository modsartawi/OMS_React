/**
 * Spec 4457 story 25 (ticket 4561; server 4555): the Command Center for a reader restricted to the stores they reach.
 * The home comes without the brief (its prose cannot be cut to them) and with the region table counted over their
 * stores; their band stands under the title; another pharmacy's scorecard or profile says "not one of your stores" in
 * the page language. Every word is the server's.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import '@/core/i18n'
import { ApiError } from '@/core/api'
import { STORE_PROFILE_PATTERN } from '@/core/command-center-routes'
import { PERMISSIONS_KEY, type PermissionsAnswer } from '@/core/permissions'
import type { CcLang, CommandCenterHome } from '@/core/models/command-center'
import CommandCenterPage from './CommandCenterPage'
import StoreProfilePage from './StoreProfilePage'
import { CC_KEYS } from './api'
import { SCORECARD_KEYS } from './scorecard-api'
import { storeProfileQuery } from './store-profile-api'
import { homeFixture } from './__fixtures__/home'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const permissions: PermissionsAnswer = {
  screens: ['Analytics:03'],
  extras: { fileServerReady: false, notificationCenterOn: false, commandCenterOn: true, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
  version: 'v',
}

// The server's own words (`AnalyticsReachWords`, `CommandCenterReach.StoreNotYours`, BackOffice).
const BAND = { en: 'Showing your 2 stores (Patch 7)', ar: 'عرض فروعك (2) - المنطقة 7' }
const NOT_YOURS = { en: 'That store is not one of yours.', ar: 'هذا الفرع ليس من فروعك.' }

/** A restricted reader's home: no brief, hidden on purpose, their band; the map and regions as sent (theirs). */
const restrictedHome = (lang: CcLang): CommandCenterHome => ({ ...homeFixture(lang), brief: null, briefHidden: true, band: BAND })

const refused = (code: string, data: unknown) => new ApiError('business', NOT_YOURS.en, 400, [{ errorCode: code, internalErrorCode: '', errorMessage: NOT_YOURS.en }], data)

function client(seed: (c: QueryClient) => void): QueryClient {
  // A refused read stays refused on mount (as after its one try), rather than asking again.
  const c = new QueryClient({ defaultOptions: { queries: { retryOnMount: false } } })
  c.setQueryData(PERMISSIONS_KEY, permissions)
  seed(c)
  return c
}

/** Seeds a query as failed with `error`, as a refused read leaves it. */
function failed(c: QueryClient, queryKey: readonly unknown[], error: Error) {
  c.getQueryCache().build(c, { queryKey }).setState({ status: 'error', error, errorUpdatedAt: 1, fetchStatus: 'idle' })
}

const draw = (c: QueryClient, url: string, el = createElement(CommandCenterPage)) =>
  renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client: c },
      createElement(
        MemoryRouter,
        { initialEntries: [url] },
        createElement(Routes, null, createElement(Route, { path: '/analytics/command-center', element: el }), createElement(Route, { path: STORE_PROFILE_PATTERN, element: createElement(StoreProfilePage) })),
      ),
    ),
  )

afterEach(() => api.get.mockReset())

describe('the Command Center for a reader restricted to their stores', () => {
  it('command center home without the brief for a restricted reader', () => {
    const en = draw(client((c) => c.setQueryData(CC_KEYS.home('en'), restrictedHome('en'))), '/analytics/command-center')
    // No brief at all: not an empty brief, not "no brief yet", not a folded section.
    expect(en).not.toContain('data-cc-brief')
    expect(en).not.toContain('data-cc-section=')
    expect(en).not.toContain('More in today&#x27;s brief')
    // The band under the title, the map and the region table (counted over their stores by the server) still render.
    expect(en).toContain('data-cc-band')
    expect(en).toContain(BAND.en)
    expect(en).toContain('data-cc-map=')

    const ar = draw(client((c) => c.setQueryData(CC_KEYS.home('ar'), restrictedHome('ar'))), '/analytics/command-center?lang=ar')
    expect(ar).toContain(BAND.ar)
    expect(ar).not.toContain(BAND.en)
    expect(ar).not.toContain('data-cc-brief')
  })

  it('head office: the brief as before and no band', () => {
    const html = draw(client((c) => c.setQueryData(CC_KEYS.home('en'), { ...homeFixture('en'), briefHidden: false, band: null })), '/analytics/command-center')
    expect(html).toContain('data-cc-brief')
    expect(html).not.toContain('data-cc-band')
  })

  it("another pharmacy's scorecard says it is not one of yours, in the page language", () => {
    const seed = (lang: CcLang) => (c: QueryClient) => {
      c.setQueryData(CC_KEYS.home(lang), restrictedHome(lang))
      failed(c, SCORECARD_KEYS.scorecard('P900', lang), refused('ANALYTICS-440', { message: NOT_YOURS }))
    }
    const en = draw(client(seed('en')), '/analytics/command-center?store=P900')
    expect(en).toContain('data-cc-scorecard="P900"')
    expect(en).toContain(NOT_YOURS.en)
    const ar = draw(client(seed('ar')), '/analytics/command-center?store=P900&lang=ar')
    expect(ar).toContain(NOT_YOURS.ar)
    expect(ar).not.toContain(NOT_YOURS.en)
  })

  it("another pharmacy's store profile says it is not one of yours", () => {
    const ar = draw(
      client((c) => failed(c, storeProfileQuery({ storeCode: 'P900', period: 'rolling4', lang: 'ar' }).queryKey, refused('ANALYTICS-440', { message: NOT_YOURS }))),
      '/analytics/command-center/store/P900?lang=ar',
    )
    expect(ar).toContain(NOT_YOURS.ar)
  })
})
