/**
 * oms 1050 review fixes (BackOffice spec 4791 ticket 4798): a promotion's proposal on the change request's page, rendered as
 * static markup with the request seeded in the query cache. A negative uplift reads with its own sign (never "+-12.5 %"), and
 * a promotion's `number name` pair is isolated once, as one value (bidi rule).
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import '@/core/i18n'
import type { DpChangeRequest, DpRequestRule } from '@/core/models/demand-planning-changes'
import { PERMISSIONS_KEY, type PermissionsAnswer } from '@/core/permissions'
import ChangePage from './ChangePage'
import { CHANGES_KEY } from './changes-api'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const answer: PermissionsAnswer = {
  screens: ['DemandPlanning:03'],
  extras: { fileServerReady: false, notificationCenterOn: false, commandCenterOn: true, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
  version: 'v',
}

const rule = (value: number): DpRequestRule => ({
  ruleId: '',
  kind: 'Uplift',
  storeScope: 'all',
  storeKey: '',
  itemScope: 'category',
  itemKey: 'Vitamins',
  fromDate: '2026-12-20T00:00:00',
  toDate: '2026-12-31T00:00:00',
  value,
  reason: '',
  origin: 'request',
  createdBy: 'DP-PROPOSER',
  addedTime: '2026-12-04T06:00:00',
  requestId: '01REQ',
})

const request = (uplift: number): DpChangeRequest => ({
  requestId: '01REQ',
  changeKind: 'Uplift',
  action: 'add',
  state: 'waiting',
  reason: 'Planned promotion',
  storesInScope: 300,
  approver: 'lead',
  targetRuleId: '',
  endDate: '0001-01-01T00:00:00',
  createdBy: 'DP-PROPOSER',
  addedTime: '2026-12-04T06:00:00',
  decidedBy: '',
  decidedTime: '0001-01-01T00:00:00',
  refusalReason: '',
  rules: [rule(uplift)],
  target: null,
  source: 'promotion',
  sourceRef: '4400012',
  sourceFigures: {
    factor: 1 + uplift / 100,
    storeItems: 60,
    promotion: {
      number: '4400012',
      name: 'Vitamins 20% off',
      from: '2026-12-20T00:00:00',
      to: '2026-12-31T00:00:00',
      type: 'percent_off',
      category: 'Vitamins',
      items: 12,
      stores: 300,
      allStores: true,
      upliftPercent: uplift,
      past: [{ number: '4400001', name: 'Vitamins summer', from: '2026-06-01T00:00:00', to: '2026-06-14T00:00:00', change: uplift / 100 }],
    },
  },
})

function draw(uplift: number): string {
  const client = new QueryClient({ defaultOptions: { queries: { retryOnMount: false } } })
  client.setQueryData(PERMISSIONS_KEY, answer)
  client.setQueryData([...CHANGES_KEY, 'one', '01REQ'], request(uplift))
  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client },
      createElement(
        MemoryRouter,
        { initialEntries: ['/demand-planning/changes/01REQ'] },
        createElement(Routes, null, createElement(Route, { path: '/demand-planning/changes/:requestId', element: createElement(ChangePage) })),
      ),
    ),
  )
}

describe('a promotion proposal on the change request page', () => {
  it('a negative uplift keeps its own sign, never "+-"; a positive one is signed', () => {
    const down = draw(-12.5)
    expect(down).toContain('data-dp-change="01REQ"')
    expect(down).not.toContain('+-')
    expect(down).toContain('-12.5 %')
    expect(draw(25)).toContain('+25 %')
  })

  it('the promotion and each past one are isolated once, as one `number · name` value', () => {
    const html = draw(-12.5)
    expect(html).toMatch(/data-dp-change-promotion="4400012"><bdi dir="ltr">4400012 · Vitamins 20% off<\/bdi><\/span>/)
    expect(html).toMatch(/data-dp-change-past="4400001"><bdi dir="ltr">4400001 · Vitamins summer<\/bdi>/)
  })
})
