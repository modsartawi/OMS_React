/**
 * oms 1055 (BackOffice spec 4922) — the Protected tab drawn from seeded reads: an entry past its date listed as in force,
 * the Manage actions only with the grant, the offers with the decisions they rest on, a switched-off server said once,
 * and the whole tab in Arabic.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it } from 'vitest'
import i18n from '@/core/i18n'
import { ApiError } from '@/core/api'
import type { ProtectedEntryView, ProtectedList, ProtectedReason, ProtectionOfferView } from '@/core/models/price-watch-protected'
import { PERMISSIONS_KEY, type PermissionsAnswer } from '@/core/permissions'
import en from '@/locales/en/price-command-center.json'
import ar from '@/locales/ar/price-command-center.json'
import PriceCommandCenterPage from './PriceCommandCenterPage'
import { ProtectDialog } from './ProtectedDialogs'

const VIEW = ['PriceWatch:03']
const MANAGE = ['PriceWatch:03', 'PriceWatch:06']

const answer = (screens: string[]): PermissionsAnswer => ({
  screens,
  extras: { fileServerReady: false, notificationCenterOn: false, commandCenterOn: false, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
  version: 'v',
})

const entry = (over: Partial<ProtectedEntryView> = {}): ProtectedEntryView => ({
  entryId: 'E1',
  scopeKind: 'PRODUCT',
  scopeValue: '100012345',
  reasonCode: 'SUPPLIER_AGREEMENT',
  reasonFamily: 'BUSINESS_KNOWS_BETTER',
  reasonNameEn: 'Supplier agreement',
  reasonNameAr: 'اتفاقية مع المورد',
  note: 'Agreed with the supplier until the end of Q2',
  reviewDate: '2027-06-08T00:00:00',
  isDueForReview: false,
  isLive: true,
  addedBy: 'cm1',
  addedAt: '2026-12-08T10:00:00',
  endedBy: '',
  endedAt: null,
  ownerUserId: 'cm1',
  productCount: 1,
  ...over,
})

const list = (entries: ProtectedEntryView[]): ProtectedList => ({
  defaultReviewDate: '2027-06-08T00:00:00',
  maxReviewDate: '2027-12-08T00:00:00',
  dueForReview: entries.filter((e) => e.isDueForReview).length,
  entries,
})

const reasons: ProtectedReason[] = [{ reasonCode: 'SUPPLIER_AGREEMENT', family: 'BUSINESS_KNOWS_BETTER', nameEn: 'Supplier agreement', nameAr: 'اتفاقية مع المورد' }]

const offer: ProtectionOfferView = {
  offerId: 'O1',
  scopeKind: 'BRAND',
  scopeValue: 'VOORTMAN',
  reasonCode: 'SUPPLIER_AGREEMENT',
  reasonFamily: 'BUSINESS_KNOWS_BETTER',
  reasonNameEn: 'Supplier agreement',
  reasonNameAr: 'اتفاقية مع المورد',
  ownerUserId: 'cm1',
  status: 'OFFERED',
  offeredAt: '2026-12-08T02:00:00',
  answeredBy: '',
  answeredAt: null,
  entryId: '',
  decisionCount: 3,
  firstDecisionAt: '2026-11-01T09:00:00',
  lastDecisionAt: '2026-12-07T09:00:00',
  defaultReviewDate: '2027-06-08T00:00:00',
  maxReviewDate: '2027-12-08T00:00:00',
  decisions: [
    {
      eventId: 'V1',
      alertId: 'A1',
      materialNumber: '100055501',
      competitorCode: 'NAHDI',
      decidedAt: '2026-12-07T09:00:00',
      decidedBy: 'cm1',
      reasonCode: 'SUPPLIER_AGREEMENT',
      gapPercent: 7.5,
      note: '',
    },
  ],
}

type Seed = (client: QueryClient) => void

const draw = (url: string, screens: string[], seed: Seed) => {
  // A seeded refusal stays a refusal when the tab mounts (it would otherwise be retried, i.e. read as loading).
  const client = new QueryClient({ defaultOptions: { queries: { retryOnMount: false } } })
  client.setQueryData(PERMISSIONS_KEY, answer(screens))
  seed(client)
  return renderToStaticMarkup(
    createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [url] }, createElement(PriceCommandCenterPage))),
  )
}

const LIST_KEY = ['price-watch', 'protected', 'list']
const seedList =
  (l: ProtectedList, state: object = { state: 'live' }, withReasons = true): Seed =>
  (client) => {
    client.setQueryData([...LIST_KEY, state], l)
    if (withReasons) client.setQueryData(['price-watch', 'protected', 'reasons'], reasons)
  }

function fail(client: QueryClient, queryKey: readonly unknown[], error: unknown) {
  const query = client.getQueryCache().build(client, { queryKey })
  query.setState({ status: 'error', error: error as Error, fetchStatus: 'idle', errorUpdatedAt: Date.now(), errorUpdateCount: 1 })
}

const rowOf = (html: string, id: string) => html.split(`data-protected-row="${id}"`)[1]?.split('</tr>')[0] ?? ''

const URL = '/analytics/price-command-center?tab=protected'

afterEach(async () => {
  await i18n.changeLanguage('en')
})

describe('the Protected tab', () => {
  it('lists an entry past its review date as in force — due for review, never ended by the date', () => {
    const due = entry({ entryId: 'E2', scopeKind: 'BRAND', scopeValue: 'VOORTMAN', productCount: 14, reviewDate: '2026-06-01T00:00:00', isDueForReview: true })
    const html = draw(URL, VIEW, seedList(list([due, entry()])))
    expect(html).toContain('data-protected-standing="dueForReview"')
    expect(rowOf(html, 'E2')).toContain(en.protectedList.standing.dueForReview)
    expect(rowOf(html, 'E2')).toContain('2026-06-01')
    expect(rowOf(html, 'E2')).not.toContain(en.protectedList.standing.ended)
    expect(rowOf(html, 'E1')).toContain(en.protectedList.standing.inForce)
    // Scope, reason and note, who and when.
    expect(rowOf(html, 'E2')).toContain(en.protectedList.scope.BRAND)
    expect(rowOf(html, 'E1')).toContain('Supplier agreement')
    expect(rowOf(html, 'E1')).toContain('Agreed with the supplier until the end of Q2')
    expect(rowOf(html, 'E1')).toContain('cm1')
  })

  it('offers Protect, Renew, Change and End only with the Manage grant, and only on a live entry', () => {
    const ended = entry({ entryId: 'E3', isLive: false, endedAt: '2026-12-08T11:00:00', endedBy: 'cm1' })
    const manage = draw(`${URL}&view=all`, MANAGE, seedList(list([entry(), ended]), { state: 'all' }))
    expect(manage).toContain('data-protected-add=""')
    expect(rowOf(manage, 'E1')).toContain('data-protected-renew="E1"')
    expect(rowOf(manage, 'E1')).toContain('data-protected-end="E1"')
    expect(rowOf(manage, 'E3')).not.toContain('data-protected-renew')
    expect(rowOf(manage, 'E3')).toContain(en.protectedList.standing.ended)
    const view = draw(URL, VIEW, seedList(list([entry()])))
    expect(view).not.toContain('data-protected-add')
    expect(view).not.toContain('data-protected-renew')
  })

  it('reads "to review" as the caller\'s own entries past their date', () => {
    const html = draw(`${URL}&view=review`, VIEW, seedList(list([]), { state: 'due', mine: true }))
    expect(html).toContain(en.protectedList.empty.review)
  })

  it('shows each offer with its scope, reason and the decisions it rests on; confirm, change and decline with Manage', () => {
    const html = draw(`${URL}&view=offers`, MANAGE, (client) => {
      client.setQueryData(['price-watch', 'protected', 'offers'], [offer, { ...offer, offerId: 'O9', status: 'DECLINED' }])
      client.setQueryData(['price-watch', 'protected', 'reasons'], reasons)
    })
    expect(html).toContain('data-protected-offer="O1"')
    expect(html).not.toContain('data-protected-offer="O9"') // answered: not an open offer
    expect(html).toContain('VOORTMAN')
    expect(html).toContain('Supplier agreement')
    expect(html).toContain('data-offer-decisions="O1"')
    expect(html).toContain('100055501')
    for (const a of ['confirm', 'change', 'decline']) expect(html).toContain(`data-offer-${a}="O1"`)
    const view = draw(`${URL}&view=offers`, VIEW, (client) => client.setQueryData(['price-watch', 'protected', 'offers'], [offer]))
    expect(view).not.toContain('data-offer-confirm')
  })

  it('says a switched-off server once, the list and the offers each', () => {
    const off = new ApiError('server', 'Not found', 404)
    const listOff = draw(URL, VIEW, (client) => fail(client, [...LIST_KEY, { state: 'live' }], off))
    expect(listOff.split(en.protectedList.switchedOff.list)).toHaveLength(2)
    const offersOff = draw(`${URL}&view=offers`, VIEW, (client) => fail(client, ['price-watch', 'protected', 'offers'], off))
    expect(offersOff).toContain(en.protectedList.switchedOff.offers)
  })

  it('offers Renew and End with Manage before the reasons are read; only Change and Protect wait for them', () => {
    const html = draw(URL, MANAGE, seedList(list([entry()]), { state: 'live' }, false))
    expect(rowOf(html, 'E1')).toContain('data-protected-renew="E1"')
    expect(rowOf(html, 'E1')).toContain('data-protected-end="E1"')
    expect(rowOf(html, 'E1')).not.toContain('data-protected-change')
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*data-protected-add=""/)
  })

  it("says the share is not read yet today (the server's note), not an empty table", () => {
    const html = draw(`${URL}&view=share`, VIEW, (client) =>
      client.setQueryData(['price-watch', 'protected', 'share'], {
        from: '2026-11-08T00:00:00',
        to: '2026-12-07T00:00:00',
        categories: [],
        isRead: false,
        noteEn: 'Not yet read today.',
        noteAr: 'لم تُقرأ اليوم بعد.',
      }),
    )
    expect(html).toContain('data-protected-share-unread=""')
    expect(html).toContain('Not yet read today.')
    expect(html).not.toContain(en.protectedList.empty.share)
    expect(html).not.toContain('data-protected-share=""')
  })

  it('protect form: says a review date is needed when it is empty, and isolates each reason name in its option', () => {
    const html = renderToStaticMarkup(
      createElement(ProtectDialog, {
        title: 'Protect',
        confirmLabel: 'Protect',
        initial: { scopeKind: 'PRODUCT', scopeValue: '100012345', reason: 'SUPPLIER_AGREEMENT', note: '', reviewDate: '' },
        reasons,
        maxReviewDate: '2027-12-08T00:00:00',
        busy: false,
        error: null,
        onEdit: () => {},
        onConfirm: () => {},
        onClose: () => {},
      }),
    )
    expect(html).toContain(en.protectedList.problem.required)
    expect(html).toContain('>⁨Supplier agreement⁩</option>')
  })

  it('reads in Arabic, with no English sentence and no raw key left', async () => {
    await i18n.changeLanguage('ar')
    const due = entry({ reviewDate: '2026-06-01T00:00:00', isDueForReview: true })
    const html = draw(URL, MANAGE, seedList(list([due])))
    expect(html).toContain(ar.protectedList.standing.dueForReview)
    expect(html).toContain('اتفاقية مع المورد')
    expect(html).toContain(ar.tabs.protected)
    expect(html).not.toMatch(/protectedList\.\w+/)
    for (const sentence of [en.protectedList.standing.dueForReview, en.protectedList.intro, en.protectedList.columns.review, en.tabs.protected])
      expect(html).not.toContain(sentence)
  })
})
