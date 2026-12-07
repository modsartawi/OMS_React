/**
 * oms 1054 (BackOffice spec 4922; tickets 4923-4929) — what an alert says about the decisions around it: the protected mark
 * (who, when, why — its prices still shown), the earlier dismissal it came back in spite of, the person's decision and its
 * note, the price proposed beside the price set ("accepted, not changed"), the eight-week result as "a reading, not proof"
 * or why it cannot be measured, and the history of this product and of its brand in the sub-category. Each part is absent
 * when the server does not return it. Drawn as static markup through a real i18next instance (en and ar).
 */
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import i18next from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import type { DecisionReasonAdminView, PriceAlertHistory, PriceAlertView, PriceHistoryRow } from '@/core/models/price-watch'
import { ApiError } from '@/core/api'
import { PERMISSIONS_KEY } from '@/core/permissions'
import en from '@/locales/en/price-command-center.json'
import ar from '@/locales/ar/price-command-center.json'
import * as d from './decisions'
import AlertDetails, { historyKey, allReasonsKey } from './AlertDetails'

const NS = 'price-command-center'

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

const ALL_REASONS: DecisionReasonAdminView[] = [
  { decisionKind: 'ALERT_DISMISSAL', reasonCode: 'FLASH_SALE', family: 'TIMING', nameEn: 'Flash sale', nameAr: 'تخفيض خاطف', isActive: true, sortOrder: 20, mayRetire: true, updatedBy: '', updatedAt: '' },
  { decisionKind: 'ALERT_DISMISSAL', reasonCode: 'STRATEGIC', family: 'BUSINESS_KNOWS_BETTER', nameEn: 'Strategic', nameAr: 'قرار استراتيجي', isActive: false, sortOrder: 100, mayRetire: true, updatedBy: '', updatedAt: '' },
]

const row = (over: Partial<PriceHistoryRow> = {}): PriceHistoryRow => ({
  kind: 'ALERT',
  id: 'A-0',
  materialNumber: '100012345',
  competitorCode: 'NAHDI',
  scopeKind: '',
  scopeValue: '',
  day: '2026-09-01T10:00:00',
  decision: 'DISMISSED',
  reason: { reasonCode: 'FLASH_SALE', family: 'TIMING', nameEn: 'Flash sale', nameAr: 'تخفيض خاطف' },
  gapPercent: 8.5,
  recommendedPrice: 19.5,
  priceSet: null,
  changed: null,
  result: null,
  role: 'CATEGORY_MANAGER',
  isOwn: false,
  by: null,
  note: null,
  ...over,
})

const history = (over: Partial<PriceAlertHistory> = {}): PriceAlertHistory => ({
  alertId: 'A-1',
  materialNumber: '100012345',
  brand: 'PANADOL',
  subCategory: 'B0101',
  from: '2024-12-08T00:00:00',
  pageSize: 50,
  product: { rows: [], hasMore: false, emptyReason: 'NO_DECISIONS' },
  group: { rows: [], hasMore: false, emptyReason: 'NO_DECISIONS' },
  ...over,
})

const draw = (element: ReactElement, opts: { lng?: 'en' | 'ar'; history?: PriceAlertHistory | Error; screens?: string[]; alertId?: string } = {}) => {
  const lng = opts.lng ?? 'en'
  const i18n = i18next.createInstance()
  i18n.init({ lng, resources: { [lng]: { [NS]: lng === 'en' ? en : ar } }, ns: [NS], defaultNS: NS, initAsync: false, interpolation: { escapeValue: false } })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  client.setQueryData(PERMISSIONS_KEY, { screens: opts.screens ?? ['PriceWatch:03'], extras: {}, version: 'v' })
  client.setQueryData(allReasonsKey, ALL_REASONS)
  if (opts.history && !(opts.history instanceof Error)) client.setQueryData(historyKey(opts.alertId ?? 'A-1'), opts.history)
  return renderToStaticMarkup(createElement(QueryClientProvider, { client }, createElement(MemoryRouter, null, createElement(I18nextProvider, { i18n }, element))))
}

describe('each part is absent when its route does not return it', () => {
  it('an alert with nothing decided around it shows none of the parts', () => {
    const html = draw(createElement(AlertDetails, { alert: alert() }))
    for (const part of ['data-alert-protected', 'data-alert-earlier', 'data-alert-decision', 'data-alert-price-set', 'data-alert-measure', 'data-alert-history="'])
      expect([part, html.includes(part)]).toEqual([part, false])
  })

  it('an older server (the fields missing, not null) is read the same way', () => {
    const html = draw(createElement(AlertDetails, { alert: alert({ protected: undefined, decision: undefined }) }))
    expect(html).not.toContain('data-alert-protected')
  })

  it('the history is absent when its switch is off (a 404 with no code)', () => {
    expect(d.historyShown(new ApiError('server', 'Not found', 404))).toBe(false)
    expect(d.historyShown(new ApiError('business', 'x', 400, [{ errorCode: 'PWT-00140', internalErrorCode: '', errorMessage: 'x' }]))).toBe(true)
    expect(d.historyShown(null)).toBe(true)
  })
})

describe('a protected product shows a mark with who, when and why, and still shows its prices', () => {
  const mark = {
    entryId: 'E1',
    scopeKind: 'BRAND' as const,
    scopeValue: 'PANADOL',
    reasonCode: 'SUPPLIER_AGREEMENT',
    reasonFamily: 'BUSINESS_KNOWS_BETTER',
    reasonNameEn: 'Supplier agreement',
    reasonNameAr: 'اتفاقية مع المورد',
    note: 'Until Q2',
    reviewDate: '2027-06-08T00:00:00',
    protectedBy: 'cm1',
    protectedAt: '2026-12-01T09:00:00',
  }
  it('names the reason, who, when, the scope and the review date — in words, not colour alone', () => {
    const html = draw(createElement(AlertDetails, { alert: alert({ protected: mark }) }))
    expect(html).toContain('data-alert-protected="E1"')
    expect(html).toContain('Protected')
    expect(html).toContain('Supplier agreement')
    expect(html).toContain('cm1')
    expect(html).toContain('2026-12-01')
    expect(html).toContain('PANADOL')
    expect(html).toContain('2027-06-08')
    expect(html).toContain('Until Q2')
    const arabic = draw(createElement(AlertDetails, { alert: alert({ protected: mark }) }), { lng: 'ar' })
    expect(arabic).toContain('اتفاقية مع المورد')
  })
})

describe('an alert that came back after a dismissal says when and why it was dismissed', () => {
  it('names the reason from the full list — a retired reason too', () => {
    expect(d.reasonNameOf('STRATEGIC', ALL_REASONS, 'en')).toBe('Strategic')
    expect(d.reasonNameOf('STRATEGIC', ALL_REASONS, 'ar')).toBe('قرار استراتيجي')
    expect(d.reasonNameOf('GONE', ALL_REASONS, 'en')).toBe('GONE')
    const html = draw(createElement(AlertDetails, { alert: alert({ earlierDismissal: { dismissedAt: '2026-10-02T11:00:00', reason: 'STRATEGIC', gapPercent: 6.25 } }) }))
    expect(html).toContain('data-alert-earlier=""')
    expect(html).toContain('2026-10-02')
    expect(html).toContain('Strategic')
    expect(html).toContain('6.25%')
  })
})

describe('the decision on an alert', () => {
  it('a retired reason still reads on an old alert (the decision carries its names)', () => {
    const html = draw(
      createElement(AlertDetails, {
        alert: alert({ status: 'DISMISSED', decision: { eventType: 'DISMISSED', by: 'cm1', at: '2026-09-01T10:00:00', reason: { reasonCode: 'STRATEGIC', family: 'BUSINESS_KNOWS_BETTER', nameEn: 'Strategic', nameAr: 'قرار استراتيجي' }, note: 'Price image' } }),
      }),
    )
    expect(html).toContain('data-alert-decision="DISMISSED"')
    expect(html).toContain('Strategic')
    expect(html).toContain('Price image')
  })

  it('an accept shows its note, or none', () => {
    const html = draw(createElement(AlertDetails, { alert: alert({ status: 'ACCEPTED', decision: { eventType: 'ACCEPTED', by: 'cm1', at: '2026-09-01T10:00:00', reason: null, note: '' } }) }))
    expect(html).toContain('data-alert-decision="ACCEPTED"')
    expect(html).toContain('Accepted')
  })
})

describe('an accepted alert shows the price proposed beside the price set', () => {
  const base = { acceptedAt: '2026-09-01T10:00:00', proposedPrice: 19.95, priceSet: null, priceSetDay: null, daysTaken: null, changed: null, acceptedNotChanged: false, gapClosedBy: '' }
  it.each([
    [base, 'awaitingPrice'],
    [{ ...base, acceptedNotChanged: true }, 'notChanged'],
    [{ ...base, priceSet: 19.95, priceSetDay: '2026-09-03T00:00:00', daysTaken: 2, changed: false }, 'setAsProposed'],
    [{ ...base, priceSet: 20.5, priceSetDay: '2026-09-03T00:00:00', daysTaken: 2, changed: true }, 'setOtherwise'],
    [{ ...base, acceptedAt: '0001-01-01T00:00:00', gapClosedBy: 'THEIRS' }, 'gapClosedOnly'],
  ] as const)('%j → %s', (set, kind) => {
    expect(d.priceSetState(set)).toBe(kind)
  })

  it('says "accepted, not changed" in words', () => {
    const html = draw(createElement(AlertDetails, { alert: alert({ status: 'ACCEPTED', priceSet: { ...base, acceptedNotChanged: true } }) }))
    expect(html).toContain('data-alert-price-set="notChanged"')
    expect(html).toContain('Accepted, not changed')
  })

  it('shows both prices once set', () => {
    const html = draw(createElement(AlertDetails, { alert: alert({ status: 'ACCEPTED', priceSet: { ...base, priceSet: 20.5, priceSetDay: '2026-09-03T00:00:00', daysTaken: 2, changed: true } }) }))
    expect(html).toContain('19.95')
    expect(html).toContain('20.50')
    expect(html).toContain('data-alert-price-set="setOtherwise"')
  })

  it('a resolved gap says which side closed it', () => {
    const html = draw(createElement(AlertDetails, { alert: alert({ status: 'RESOLVED', priceSet: { ...base, acceptedAt: '0001-01-01T00:00:00', gapClosedBy: 'THEIRS' } }) }))
    expect(html).toContain('data-alert-gap-closed="THEIRS"')
    expect(html).toContain('the competitor moved their price')
  })
})

describe('a price-set part with nothing to say', () => {
  it('is absent when no accept stands behind it and no side closed the gap', () => {
    const empty = { proposedPrice: 19.95, acceptedAt: '0001-01-01T00:00:00', priceSet: null, priceSetDay: null, daysTaken: null, changed: null, acceptedNotChanged: false, gapClosedBy: '' }
    const html = draw(createElement(AlertDetails, { alert: alert({ status: 'RESOLVED', priceSet: empty as never }) }))
    expect(html).not.toContain('data-alert-price-set')
  })
})

describe('after eight weeks, the result as "a reading, not proof", or the reason it cannot be measured', () => {
  const measure = {
    status: 'WAITING',
    notMeasurableReason: '',
    changeDay: '2026-09-03T00:00:00',
    dueDay: '2026-10-29T00:00:00',
    measuredAt: null,
    priceSet: 20.5,
    expectedGain: 1020,
    product: null,
    group: null,
    groupProducts: null,
    reading: 'A reading, not proof: …',
    marginRead: false,
    marginNote: 'Margin is not yet read…',
  }
  it('waiting says when it is due', () => {
    const html = draw(createElement(AlertDetails, { alert: alert({ status: 'ACCEPTED', measure }) }))
    expect(html).toContain('data-alert-measure="WAITING"')
    expect(html).toContain('2026-10-29')
  })

  it('measured shows the figures with the words "a reading, not proof" (its own words, both languages)', () => {
    const figures = { unitsBefore: 100, unitsAfter: 130, valueBefore: 2000, valueAfter: 2400, unitsChangePercent: 30, valueChangePercent: 20 }
    const m = { ...measure, status: 'MEASURED', measuredAt: '2026-10-29T03:10:00', product: figures, group: { ...figures, unitsChangePercent: 5, valueChangePercent: 4 }, groupProducts: 7 }
    const html = draw(createElement(AlertDetails, { alert: alert({ status: 'RESOLVED', measure: m }) }))
    expect(html).toContain('data-alert-measure="MEASURED"')
    expect(html).toContain(en.decisions.measure.reading)
    expect(html).not.toContain('A reading, not proof: …') // the server's English is never shown
    expect(html).toContain('+30%')
    const arabic = draw(createElement(AlertDetails, { alert: alert({ status: 'RESOLVED', measure: m }) }), { lng: 'ar' })
    expect(arabic).toContain(ar.decisions.measure.reading)
  })

  it('a status it does not know is shown as its code, never as "waiting"', () => {
    const html = draw(createElement(AlertDetails, { alert: alert({ status: 'RESOLVED', measure: { ...measure, status: 'SUSPENDED' } }) }))
    expect(html).toContain('data-alert-measure="SUSPENDED"')
    expect(html).toContain('SUSPENDED</bdi>')
    expect(html).not.toContain('2026-10-29')
  })

  it.each(['CHANGED_AGAIN', 'PROMOTION', 'TOO_FEW_UNITS', 'EMPTY_GROUP'])('not measurable says why: %s', (reason) => {
    const html = draw(createElement(AlertDetails, { alert: alert({ status: 'RESOLVED', measure: { ...measure, status: 'NOT_MEASURABLE', notMeasurableReason: reason } }) }))
    expect(html).toContain(`data-alert-measure-reason="${reason}"`)
    expect(html).toContain((en.decisions.measure.notMeasurable as Record<string, string>)[reason])
  })
})

describe('the history: this product, then its brand in the sub-category', () => {
  it('says in words when there is none', () => {
    const html = draw(createElement(AlertDetails, { alert: alert() }), { history: history() })
    expect(html).toContain('data-alert-history="A-1"')
    expect(html).toContain('data-history-empty="product:NO_DECISIONS"')
    expect(html).toContain(en.decisions.history.empty.NO_DECISIONS)
    const noGroup = draw(createElement(AlertDetails, { alert: alert() }), { history: history({ group: { rows: [], hasMore: false, emptyReason: 'NO_GROUP' } }) })
    expect(noGroup).toContain(en.decisions.history.empty.NO_GROUP)
  })

  it('a row by another person shows no name — the role instead; one’s own row shows the name and note', () => {
    expect(d.historyWho(row())).toEqual({ kind: 'role', role: 'CATEGORY_MANAGER' })
    expect(d.historyWho(row({ isOwn: true, by: 'me' }))).toEqual({ kind: 'name', name: 'me' })
    const html = draw(createElement(AlertDetails, { alert: alert() }), {
      history: history({
        product: { rows: [row(), row({ id: 'A-2', isOwn: true, by: 'msartawi', note: 'my note' })], hasMore: false, emptyReason: '' },
        group: { rows: [row({ id: 'E-9', kind: 'PROTECTED_ENTRY', decision: 'PROTECTED', scopeKind: 'BRAND', scopeValue: 'PANADOL', competitorCode: '', materialNumber: '', gapPercent: null })], hasMore: true, emptyReason: '' },
      }),
    })
    expect(html).toContain('data-history-row="A-0"')
    expect(html).toContain('data-history-who="role"')
    expect(html).toContain('Category manager')
    expect(html).toContain('msartawi')
    expect(html).toContain('my note')
    expect(html).toContain('data-history-part="group"')
    expect(html).toContain('data-history-more="group"')
    expect(html).toContain('PANADOL')
  })

  it('draws in Arabic, right to left, with no raw keys', () => {
    const html = draw(createElement(AlertDetails, { alert: alert() }), { lng: 'ar', history: history({ product: { rows: [row()], hasMore: false, emptyReason: '' } }) })
    expect(html).toContain('مدير الفئة')
    expect(html).not.toMatch(/decisions\.[a-zA-Z]/)
  })
})

describe('the alert row and the comparison carry the marks', () => {
  const mark = {
    entryId: 'E1',
    scopeKind: 'PRODUCT' as const,
    scopeValue: '100012345',
    reasonCode: 'PRICE_IMAGE',
    reasonFamily: 'BUSINESS_KNOWS_BETTER',
    reasonNameEn: 'Price image',
    reasonNameAr: 'صورة السعر',
    note: '',
    reviewDate: '2027-06-08T00:00:00',
    protectedBy: 'cm1',
    protectedAt: '2026-12-01T09:00:00',
  }

  it('a row says "Protected" and "Came back after a dismissal" in words, with its prices still shown', async () => {
    const { AlertsTable } = await import('./AlertsTab')
    const html = draw(
      createElement(AlertsTable, {
        rows: [alert({ protected: mark, earlierDismissal: { dismissedAt: '2026-10-02T11:00:00', reason: 'FLASH_SALE', gapPercent: 6 } })],
        canManage: false,
        busyId: null,
        onAccept: () => {},
        onDismiss: () => {},
      }),
    )
    expect(html).toContain('data-alert-mark="protected"')
    expect(html).toContain('data-alert-mark="came-back"')
    expect(html).toContain('Came back after a dismissal')
    expect(html).toContain('data-alert-details-toggle="A-1"')
    expect(html).toContain('22.50') // our effective price, still shown
    const plain = draw(createElement(AlertsTable, { rows: [alert()], canManage: false, busyId: null, onAccept: () => {}, onDismiss: () => {} }))
    expect(plain).not.toContain('data-alert-mark')
  })

  it('the comparison shows the protected mark, and nothing when unprotected', async () => {
    const { ComparisonProtection } = await import('./MaterialDrillDown')
    const comparison = { material: '100012345', referenceStore: '1001', pricedAt: '', isPriced: true, unpricedReason: '', currency: 'SAR', basicPrice: 25, effectivePrice: 22.5, competitors: [] }
    expect(draw(createElement(ComparisonProtection, { comparison: { ...comparison, protected: mark } }))).toContain('data-alert-protected="E1"')
    expect(draw(createElement(ComparisonProtection, { comparison: { ...comparison, protected: null } }))).toBe('')
    expect(draw(createElement(ComparisonProtection, { comparison }))).toBe('')
  })
})
