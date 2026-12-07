/**
 * oms 934 (BackOffice spec 4127, decision 8) — the Alerts tab: Mine is the default and the list is ranked by value at risk;
 * a price alert whose cost floor is NOT_SET recommends nothing ("awaiting cost") and never gives a profitability verdict;
 * Dismiss refuses to send without a reason, and OTHER without a note; Accept / Dismiss need the Manage grant.
 * Components are rendered as static markup through a real i18next instance (en and ar); the network is stubbed at the
 * `@/core/api` boundary.
 */
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import i18next from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/core/api'
import type { PriceAlertView } from '@/core/models/price-watch'
import { PERMISSIONS_KEY } from '@/core/permissions'
import en from '@/locales/en/price-command-center.json'
import ar from '@/locales/ar/price-command-center.json'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const { priceAlertsApi } = await import('./api')
const al = await import('./alerts')
const { default: AlertsTab, AlertFilters, AlertsTable } = await import('./AlertsTab')
const { DismissDialogView } = await import('./DismissDialog')
const { AcceptDialogView } = await import('./AcceptDialog')

const NS = 'price-command-center'
const draw = (element: ReactElement, lng: 'en' | 'ar' = 'en') => {
  const i18n = i18next.createInstance()
  i18n.init({ lng, resources: { [lng]: { [NS]: lng === 'en' ? en : ar } }, ns: [NS], defaultNS: NS, initAsync: false, interpolation: { escapeValue: false } })
  // 936: the material cell is a router link (it opens the drill-down by `?material=`), so the rows render in a router.
  return renderToStaticMarkup(createElement(MemoryRouter, null, createElement(I18nextProvider, { i18n }, element)))
}

const alert = (over: Partial<PriceAlertView> = {}): PriceAlertView => ({
  alertId: 'A-1',
  materialNumber: '100012345',
  competitorCode: 'NAHDI',
  matchId: 'M-1',
  listingId: 'L-1',
  status: 'OPEN',
  isLive: true,
  categoryCode: 'A004',
  thresholdPercent: 5,
  currency: 'SAR',
  ourBasicPrice: 25,
  ourEffectivePrice: 22.5,
  ourPriceDay: '2026-11-21',
  theirRegularPrice: 21,
  theirOfferPrice: 19.95,
  theirPrice: 19.95,
  sellerName: 'Nahdi Online',
  observedAt: '2026-11-21T08:15:00',
  previousObservedAt: null,
  gapAmount: 2.55,
  gapPercent: 11.33,
  thirtyDayUnits: 400,
  unitsSource: 'SALES',
  valueAtRisk: 1020,
  recommendedPrice: 19.95,
  recommendedFrom: 'NAHDI',
  floorStatus: 'NOT_SET',
  floorText: 'floor not set',
  openedAt: '2026-11-21T08:20:00',
  updatedAt: '2026-11-21T08:20:00',
  resolvedAt: null,
  resolvedReason: '',
  dismissedAtGapPercent: 0,
  categoryManager: 'CM01',
  ownerUserId: 'msartawi',
  ...over,
})

beforeEach(() => {
  api.get.mockReset().mockResolvedValue([])
  api.post.mockReset().mockResolvedValue(alert())
})

describe('Mine is the default and the list is ranked by value at risk', () => {
  it('the default filter reads the caller’s own price alerts, live', async () => {
    expect(al.DEFAULT_ALERT_FILTER.scope).toBe('mine')
    const { scope, query } = al.alertsRequest(al.DEFAULT_ALERT_FILTER)
    await priceAlertsApi.list(scope, query)
    expect(api.get).toHaveBeenCalledWith('PriceWatch/Alerts/Mine', { status: 'live' })
  })

  it('All reads every price alert, with the A-level and competitor filters the wire supports', async () => {
    const { scope, query } = al.alertsRequest({ scope: 'all', state: 'resolved', category: ' A004 ', competitor: 'NAHDI' })
    await priceAlertsApi.list(scope, query)
    expect(api.get).toHaveBeenCalledWith('PriceWatch/Alerts', { status: 'resolved', category: 'A004', competitor: 'NAHDI' })
  })

  it('a live state narrows client-side: open, accepted and dismissed read the live list', () => {
    expect(al.alertsRequest({ ...al.DEFAULT_ALERT_FILTER, state: 'dismissed' }).query.status).toBe('live')
    const rows = [alert({ alertId: 'o' }), alert({ alertId: 'a', status: 'ACCEPTED' }), alert({ alertId: 'd', status: 'DISMISSED' })]
    expect(al.shownAlerts(rows, 'accepted').map((r) => r.alertId)).toEqual(['a'])
    expect(al.shownAlerts(rows, 'live').map((r) => r.alertId)).toEqual(['a', 'd', 'o']) // equal value at risk and gap: by id
  })

  it('ranks by value at risk, then gap, then id — whatever order the rows arrive in', () => {
    const rows = [
      alert({ alertId: 'small', valueAtRisk: 50 }),
      alert({ alertId: 'big', valueAtRisk: 5000 }),
      alert({ alertId: 'tie-b', valueAtRisk: 900, gapPercent: 8 }),
      alert({ alertId: 'tie-a', valueAtRisk: 900, gapPercent: 12 }),
    ]
    expect(al.shownAlerts(rows, 'all').map((r) => r.alertId)).toEqual(['big', 'tie-a', 'tie-b', 'small'])
  })

  it('draws the rows in that order, with Mine marked as the open scope', () => {
    const rows = [alert({ alertId: 'small', valueAtRisk: 50 }), alert({ alertId: 'big', valueAtRisk: 5000 })]
    const html = draw(createElement(AlertsTable, { rows: al.shownAlerts(rows, 'live'), canManage: false, onAccept: () => {}, onDismiss: () => {}, busyId: null }))
    expect(html.indexOf('data-alert-row="big"')).toBeLessThan(html.indexOf('data-alert-row="small"'))
    const filters = draw(createElement(AlertFilters, { filter: al.DEFAULT_ALERT_FILTER, competitors: [], onChange: () => {} }))
    expect(filters).toMatch(/data-alert-scope="mine"[^>]*aria-pressed="true"|aria-pressed="true"[^>]*data-alert-scope="mine"/)
  })
})

describe('a price alert whose cost floor is not set', () => {
  it('recommends nothing: awaiting cost, with the lowest competitor price as a fact', () => {
    expect(al.recommendedView(alert())).toEqual({ kind: 'awaitingCost', lowestPrice: 19.95, lowestFrom: 'NAHDI' })
  })

  it('shows "awaiting cost" and never a profitability verdict, nor the server’s English floor text', () => {
    for (const lng of ['en', 'ar'] as const) {
      const html = draw(createElement(AlertsTable, { rows: [alert()], canManage: true, onAccept: () => {}, onDismiss: () => {}, busyId: null }), lng)
      expect(html).toContain('data-alert-recommended="awaiting-cost"')
      expect(html).toContain(lng === 'en' ? 'Awaiting cost' : 'بانتظار التكلفة')
      expect(html).not.toMatch(/profitab|can.t match|floor not set/i)
    }
    // No sentence of the namespace can give the verdict, so no state of the screen can draw it.
    expect(JSON.stringify(en)).not.toMatch(/profitab|can.t match/i)
  })
})

/** 1054: the reasons as `GET PriceWatch/Reasons?kind=ALERT_DISMISSAL` answers them — STRATEGIC is retired and absent. */
const REASONS = [
  { reasonCode: 'WRONG_MATCH', family: 'FIGURES_WRONG', nameEn: 'Wrong product match', nameAr: 'مطابقة منتج خاطئة' },
  { reasonCode: 'FLASH_SALE', family: 'TIMING', nameEn: 'Flash sale', nameAr: 'تخفيض خاطف' },
  { reasonCode: 'SUPPLIER_AGREEMENT', family: 'BUSINESS_KNOWS_BETTER', nameEn: 'Supplier agreement', nameAr: 'اتفاقية مع المورد' },
  { reasonCode: 'OTHER', family: 'OTHER', nameEn: 'Other', nameAr: 'أخرى' },
]
const OFFERED = REASONS.map((r) => r.reasonCode)

describe('dismiss refuses to send without a reason, and OTHER without a note', () => {
  it.each([
    ['', '', 'reasonRequired'],
    ['', 'a note alone is no reason', 'reasonRequired'],
    ['OTHER', '', 'noteRequired'],
    ['OTHER', '   ', 'noteRequired'],
    ['OTHER', 'x'.repeat(501), 'noteTooLong'],
    ['FLASH_SALE', 'x'.repeat(501), 'noteTooLong'],
    ['OTHER', 'Supplier promo ends Friday', null],
    ['FLASH_SALE', '', null],
    ['WRONG_MATCH', '', null],
    ['SUPPLIER_AGREEMENT', '', null],
    // 1054 (BO 4925): a retired reason is not offered, so it cannot be sent.
    ['STRATEGIC', '', 'reasonRequired'],
  ] as const)('reason %j, note %j → %s', (reason, note, problem) => {
    expect(al.dismissProblem(reason, note, OFFERED)).toBe(problem)
  })

  it('refuses every reason while the server has offered none', () => {
    expect(al.dismissProblem('FLASH_SALE', '', [])).toBe('reasonRequired')
  })

  it('sends the note trimmed', () => {
    expect(al.dismissBody('OTHER', '  Supplier promo  ')).toEqual({ reason: 'OTHER', note: 'Supplier promo' })
  })

  it('reads the reasons the server offers for a dismissal', async () => {
    api.get.mockResolvedValueOnce(REASONS)
    expect(await priceAlertsApi.reasons()).toEqual(REASONS)
    expect(api.get).toHaveBeenCalledWith('PriceWatch/Reasons', { kind: 'ALERT_DISMISSAL' })
  })

  const dialog = (reason: string, note: string, lng: 'en' | 'ar' = 'en', reasons = REASONS) =>
    draw(
      createElement(DismissDialogView, {
        alert: alert(),
        reasons,
        reasonsState: 'ready',
        reason,
        note,
        busy: false,
        error: null,
        onReason: () => {},
        onNote: () => {},
        onConfirm: () => {},
        onClose: () => {},
      }),
      lng,
    )
  const confirm = (html: string) => html.match(/<button[^>]*data-dismiss-confirm=""[^>]*>/)?.[0] ?? ''

  it('lists the reasons the server returns, in the reader’s language — and no retired one', () => {
    const html = dialog('', '')
    expect(html).toContain('Supplier agreement')
    expect(html).toContain('value="SUPPLIER_AGREEMENT"')
    expect(html).not.toContain('STRATEGIC')
    expect(html).not.toContain('Strategic')
    const arabic = dialog('', '', 'ar')
    expect(arabic).toContain('اتفاقية مع المورد')
    expect(arabic).not.toContain('Supplier agreement')
  })

  it('isolates each server reason name in its native option (an option takes only a string)', () => {
    expect(dialog('', '')).toContain('>⁨Supplier agreement⁩</option>')
    expect(dialog('', '', 'ar')).toContain('>⁨اتفاقية مع المورد⁩</option>')
  })

  it('says so when the reasons could not be read, and cannot be sent', () => {
    const html = draw(
      createElement(DismissDialogView, {
        alert: alert(),
        reasons: [],
        reasonsState: 'failed',
        reason: '',
        note: '',
        busy: false,
        error: null,
        onReason: () => {},
        onNote: () => {},
        onConfirm: () => {},
        onClose: () => {},
      }),
    )
    expect(html).toContain('data-dismiss-reasons="failed"')
    expect(confirm(html)).toContain(' disabled=""')
  })

  it('keeps Dismiss disabled with no reason, and says why', () => {
    const html = dialog('', '')
    expect(confirm(html)).toContain(' disabled=""')
    expect(html).toContain('Pick a reason.')
  })

  it('keeps Dismiss disabled on OTHER with no note, and says why', () => {
    const html = dialog('OTHER', '')
    expect(confirm(html)).toContain(' disabled=""')
    expect(html).toContain('Other needs a note.')
    expect(dialog('OTHER', '', 'ar')).toContain('خيار أخرى يحتاج إلى ملاحظة.')
  })

  it('enables Dismiss once the reason holds, and warns that a wrong product match is broken too', () => {
    expect(confirm(dialog('FLASH_SALE', ''))).not.toContain(' disabled=""')
    expect(confirm(dialog('OTHER', 'Supplier promo'))).not.toContain(' disabled=""')
    expect(dialog('WRONG_MATCH', '')).toContain('Also breaks the product match')
  })

  it('shows the server’s refusal with its code', () => {
    const msg = 'A note is required when the reason is OTHER.'
    const html = draw(
      createElement(DismissDialogView, {
        alert: alert(),
        reasons: REASONS,
        reasonsState: 'ready',
        reason: 'OTHER',
        note: 'x',
        busy: false,
        error: new ApiError('business', msg, 400, [{ errorMessage: msg, errorCode: 'PWT-00037', internalErrorCode: '' }]),
        onReason: () => {},
        onNote: () => {},
        onConfirm: () => {},
        onClose: () => {},
      }),
    )
    expect(html).toContain(msg)
    expect(html).toContain('data-dismiss-refusal="PWT-00037"')
  })
})

describe('accept offers an optional note (1054, BO 4925)', () => {
  it('saves with an empty note', async () => {
    expect(al.acceptProblem('')).toBeNull()
    expect(al.acceptProblem('   ')).toBeNull()
    await priceAlertsApi.accept('A-1', al.acceptBody(''))
    expect(api.post).toHaveBeenCalledWith('PriceWatch/Alerts/A-1/Accept', { note: '' })
  })

  it('sends a note trimmed, and refuses one past the column', async () => {
    expect(al.acceptProblem('x'.repeat(501))).toBe('noteTooLong')
    await priceAlertsApi.accept('A-1', al.acceptBody('  matched Friday  '))
    expect(api.post).toHaveBeenCalledWith('PriceWatch/Alerts/A-1/Accept', { note: 'matched Friday' })
  })

  const acceptDialog = (note: string, lng: 'en' | 'ar' = 'en') =>
    draw(createElement(AcceptDialogView, { alert: alert(), note, busy: false, error: null, onNote: () => {}, onConfirm: () => {}, onClose: () => {} }), lng)
  const acceptButton = (html: string) => html.match(/<button[^>]*data-accept-confirm=""[^>]*>/)?.[0] ?? ''

  it('enables Accept with no note, and says the note is optional', () => {
    const html = acceptDialog('')
    expect(acceptButton(html)).not.toContain(' disabled=""')
    expect(html).toContain('data-accept-dialog="A-1"')
    expect(html).toContain('Optional')
    expect(acceptDialog('', 'ar')).toContain('dir="auto"')
  })

  it('disables Accept on a note past the column', () => {
    expect(acceptButton(acceptDialog('x'.repeat(501)))).toContain(' disabled=""')
  })
})

describe('accept and dismiss need the Manage grant', () => {
  const open = alert({ alertId: 'open', valueAtRisk: 900 })
  const taken = alert({ alertId: 'taken', status: 'ACCEPTED', valueAtRisk: 50 })
  /** The whole tab, its permissions answer and its Mine list seeded in the query cache. */
  const tab = (screens: string[]) => {
    const client = new QueryClient()
    client.setQueryData(PERMISSIONS_KEY, { screens, extras: {}, version: 'v' })
    client.setQueryData(['price-watch', 'alerts', 'mine', { status: 'live' }], [taken, open])
    client.setQueryData(['price-watch', 'coverage'], [])
    return draw(createElement(QueryClientProvider, { client }, createElement(AlertsTab)))
  }

  it('hides Accept and Dismiss without the Manage grant — the price alerts still show', () => {
    const html = tab(['PriceWatch:03'])
    expect(html).toContain('data-alert-row="open"')
    expect(html).not.toContain('data-alert-accept')
    expect(html).not.toContain('data-alert-dismiss')
  })

  it('offers Accept and Dismiss with the Manage grant, on an open price alert only', () => {
    const html = tab(['PriceWatch:03', 'PriceWatch:06'])
    expect(html).toContain('data-alert-accept="open"')
    expect(html).toContain('data-alert-dismiss="open"')
    expect(html).not.toContain('data-alert-accept="taken"')
    expect(html).not.toContain('data-alert-dismiss="taken"')
  })
})

describe('a decision refused on a stale list reloads it (review fix)', () => {
  it('reloads on PWT-00040 (changed), PWT-00035 (no longer open) and PWT-00034 (unknown)', () => {
    expect(al.refusalReloadsAlerts('PWT-00040')).toBe(true)
    expect(al.refusalReloadsAlerts('PWT-00035')).toBe(true)
    expect(al.refusalReloadsAlerts('PWT-00034')).toBe(true)
  })

  it('does not reload on a refusal about the request itself', () => {
    expect(al.refusalReloadsAlerts('PWT-00036')).toBe(false)
    expect(al.refusalReloadsAlerts('PWT-00037')).toBe(false)
    expect(al.refusalReloadsAlerts(null)).toBe(false)
  })

  it('a dismissal refused for its reason (PWT-00036: retired since the list was read) reads the reasons again', () => {
    expect(al.refusalReloadsReasons('PWT-00036')).toBe(true)
    expect(al.refusalReloadsReasons('PWT-00037')).toBe(false)
    expect(al.refusalReloadsReasons('PWT-00040')).toBe(false)
    expect(al.refusalReloadsReasons(null)).toBe(false)
  })
})

describe('the own-open-alerts question reads as far as the server allows (review fix)', () => {
  it('asks Mine, live, at the server’s largest take (500)', () => {
    expect(al.ownOpenAlertsRequest()).toEqual({ scope: 'mine', query: { status: 'live', take: 500 } })
  })
})

describe('a link may open the list narrowed (oms 1046: the command center’s category manager page counts open alerts)', () => {
  it('reads whose, state and A-level off the URL; anything unknown keeps the default', () => {
    expect(al.alertFilterOf(new URLSearchParams('tab=alerts&scope=all&state=open&category=A001'))).toEqual({ scope: 'all', state: 'open', category: 'A001', competitor: '' })
    expect(al.alertFilterOf(new URLSearchParams('tab=alerts'))).toEqual(al.DEFAULT_ALERT_FILTER)
    expect(al.alertFilterOf(new URLSearchParams('scope=everyone&state=closed&category=%20'))).toEqual(al.DEFAULT_ALERT_FILTER)
    // What the list then asks the server: everyone's live alerts of that A-level, narrowed to the open ones on the page.
    expect(al.alertsRequest(al.alertFilterOf(new URLSearchParams('scope=all&state=open&category=A001')))).toEqual({ scope: 'all', query: { status: 'live', category: 'A001' } })
  })
})
