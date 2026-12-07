/**
 * BackOffice spec 4780 review R6 — stock not collected: the lines the night moved to NotCollected (`GET SpecialRequests/NotCollected`,
 * ticket 4786), each with the warehouse it came from, so the store returns or transfers it. A store user reads their stores; a
 * view-all reader every store. Rendered as static markup with the answers seeded in the query cache.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import '@/core/i18n'
import { PERMISSIONS_KEY, type PermissionsAnswer } from '@/core/permissions'
import type { SrAccess, SrNotCollectedLine } from '@/core/models/special-requests'
import { SR_KEYS } from './api'
import NotCollectedPage from './NotCollectedPage'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), upload: vi.fn(), getEnvelope: vi.fn(), blob: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const permissions = (screens: string[]): PermissionsAnswer => ({
  screens,
  extras: { fileServerReady: true, notificationCenterOn: false, commandCenterOn: false, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
  version: 'v',
})

const row = (over: Partial<SrNotCollectedLine> = {}): SrNotCollectedLine => ({
  requestId: 'R1',
  store: 'P101',
  storeName: 'Olaya',
  lineId: 'L1',
  lineNumber: 1,
  item: '100234',
  description: 'Glucose sensor',
  qty: 3,
  approvedQty: 2,
  warehouse: 'DR01',
  storageLocation: 'A003',
  urgentRequestId: 'U1',
  arrivedOn: '2026-11-10T00:00:00',
  notCollectedOn: '2026-11-25T02:00:00',
  ...over,
})
const storeUser: SrAccess = { canRaise: true, canViewAll: false, canListInsurance: false, canAnswerInsurance: false, canListPurchasing: false, canAnswerPurchasing: false, stores: ['P101'] }
const viewAll: SrAccess = { ...storeUser, canRaise: false, canViewAll: true, stores: [] }

const draw = (rows: SrNotCollectedLine[], { url = '/special-requests/not-collected', screens = ['SpecialRequests:01'], access = storeUser } = {}) => {
  const client = new QueryClient({ defaultOptions: { queries: { retryOnMount: false } } })
  client.setQueryData(PERMISSIONS_KEY, permissions(screens))
  client.setQueryData(SR_KEYS.access, access)
  client.setQueryData(SR_KEYS.notCollected('', 0), rows)
  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client },
      createElement(
        MemoryRouter,
        { initialEntries: [url] },
        createElement(Routes, null, createElement(Route, { path: '/special-requests/not-collected', element: createElement(NotCollectedPage) })),
      ),
    ),
  ).replace(/[⁨⁩]/g, '')
}

describe('stock not collected (review R6)', () => {
  it('🚩 each line: the item, the units that came, the warehouse to return it to, the days, and its request', () => {
    const html = draw([row(), row({ requestId: 'R2', lineId: 'L2', item: '', description: 'Freestyle Libre 3', approvedQty: 0, qty: 1, warehouse: '' })])
    expect(html).toContain('data-sr-not-collected="L1"')
    expect(html).toContain('100234 · Glucose sensor')
    expect(html).toContain('Units that came: 2')
    expect(html).toContain('DR01 · A003')
    expect(html).toContain('2026-11-10')
    expect(html).toContain('2026-11-25')
    expect(html).toContain('href="/special-requests/requests/R1"')
    // A line with no approved quantity counts what was asked; with no warehouse recorded it says so.
    expect(html).toContain('Units that came: 1')
    expect(html).toContain('No warehouse recorded')
  })

  it('a store user reads their stores; a view-all reader every store, with the store named', () => {
    expect(draw([row()])).not.toContain('Olaya')
    expect(draw([row()], { screens: ['SpecialRequests:03'], access: viewAll })).toContain('P101 · Olaya')
  })

  it('says when nothing is left to return', () => {
    expect(draw([])).toContain('Nothing to return or transfer')
  })

  it('is behind Raise or view all', () => {
    expect(draw([row()], { screens: ['SpecialRequestsPurchasing:03'] })).not.toContain('data-sr-not-collected=')
  })

  it('in Arabic, right to left', () => {
    const html = draw([row()], { url: '/special-requests/not-collected?lang=ar' })
    expect(html).toContain('dir="rtl"')
    expect(html).toContain('مخزون لم يُستلم')
    expect(html).toContain('href="/special-requests/requests/R1?lang=ar"')
  })

  it('🚩 cards on a small screen: no grid, no sideways scroll', () => {
    const html = draw([row({ description: 'A very long item description '.repeat(6) })])
    for (const re of [/ag-root|ag-theme/, /overflow-x-(auto|scroll)/, /\bw-\[\d/, /whitespace-nowrap/]) expect([re.source, re.test(html)]).toEqual([re.source, false])
    expect(html).toContain('break-words')
  })
})
