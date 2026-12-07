/**
 * oms 1043 (BackOffice spec 4756): one cluster alert — the store beside its cluster, its effect on supply, its history,
 * the decision and, once applied, the measure; and the alerts on the store and category profiles. Static render with the
 * shipped server's answers seeded in the query cache (`__fixtures__/cluster-alert.ts`), as the other command center pages
 * are proved; the decision's refusal is proved through the stubbed `@/core/api`.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import i18n from '@/core/i18n'
import { ApiError } from '@/core/api'
import { CATEGORY_PROFILE_PATTERN, CLUSTER_ALERT_PATTERN, STORE_PROFILE_PATTERN, clusterAlertHref } from '@/core/command-center-routes'
import { PERMISSIONS_KEY, type PermissionsAnswer } from '@/core/permissions'
import {
  CLUSTER_ALERT_END_REASONS,
  CLUSTER_ALERT_EVENTS,
  CLUSTER_ALERT_STATUSES,
  CLUSTER_DISMISS_REASONS,
  type CcClusterAlertDetail,
  type CcClusterAlertSummary,
} from '@/core/models/cluster-alert'
import { hasLocaleKey } from '@/core/test/locale'
import en from '@/locales/en/command-center.json'
import ar from '@/locales/ar/command-center.json'
import type { CcCategoryProfile, CcCellValue, CcLang, CcProfileSection } from '@/core/models/command-center'
import { formatPair } from '@/core/util/bidi'
import ClusterAlertPage, { DecisionCard, settleDecision } from './ClusterAlertPage'
import { clusterAlertApi, clusterAlertQuery } from './cluster-alert-api'
import { acceptBody, dismissProblem, type DecisionRefusal } from './cluster-alert-view'
import CategoryProfilePage from './CategoryProfilePage'
import StoreProfilePage from './StoreProfilePage'
import { categoryProfileQuery } from './category-profile-api'
import { storeSectionView } from './profile-table'
import { storeProfileQuery } from './store-profile-api'
import { ALERT_ID, STEP_ID, detailFixture, effectDown, effectUp, measureFixture, rowFixture, stepDetailFixture, summaryFixture } from './__fixtures__/cluster-alert'
import { categoryFixture } from './__fixtures__/category'
import { categoryClusterFit } from './__fixtures__/cluster-fit'
import { storeFixture } from './__fixtures__/store'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), blob: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const VIEW = ['Analytics:03', 'ClusterAlerts:03']

/** A query client holding the permissions (the alerts' view grant) and whatever `seed` adds. */
const seeded = (seed: (client: QueryClient) => void, screens = VIEW): QueryClient => {
  const client = new QueryClient()
  client.setQueryData(PERMISSIONS_KEY, answer(screens))
  seed(client)
  return client
}
const DECIDE = [...VIEW, 'ClusterAlerts:06']

const answer = (screens: string[]): PermissionsAnswer => ({
  screens,
  extras: { fileServerReady: false, notificationCenterOn: false, commandCenterOn: true, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
  version: 'v',
})

/** The alert's page in `lang`, the reader holding `screens`, the answers seeded. */
const draw = ({
  detail = detailFixture(),
  screens = DECIDE,
  lang = 'en',
  alertId = ALERT_ID,
}: { detail?: CcClusterAlertDetail; screens?: string[]; lang?: CcLang; alertId?: string } = {}) => {
  const client = new QueryClient()
  client.setQueryData(PERMISSIONS_KEY, answer(screens))
  client.setQueryData(clusterAlertQuery(alertId).queryKey, detail)
  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client },
      createElement(
        MemoryRouter,
        { initialEntries: [clusterAlertHref(alertId, { lang })] },
        createElement(Routes, null, createElement(Route, { path: CLUSTER_ALERT_PATTERN, element: createElement(ClusterAlertPage) })),
      ),
    ),
  )
}

describe('the decision', () => {
  it('Accept and Dismiss follow the server’s canDecide for this reader, and only on an open alert', () => {
    const mine = draw()
    expect(mine).toContain('data-cc-alert-accept')
    expect(mine).toContain('data-cc-alert-dismiss')

    for (const html of [
      draw({ detail: detailFixture({ canDecide: false }) }),
      draw({ screens: VIEW, detail: detailFixture({ canDecide: false }) }),
      draw({ detail: detailFixture({ alert: rowFixture({ status: 'accepted' }) }) }),
    ]) {
      expect(html).not.toContain('data-cc-alert-accept')
      expect(html).not.toContain('data-cc-alert-dismiss')
      // The card still says what the alert is waiting for.
      expect(html).toContain('data-cc-alert-decision')
    }
  })

  it('every reader sees the category’s name, from the detail itself', () => {
    for (const html of [draw({ screens: VIEW, detail: detailFixture({ canDecide: false }) }), draw()]) {
      const category = html.slice(html.indexOf('data-cc-alert-category'))
      expect(category).toContain('Sun care')
      expect(category).toContain('C0712')
    }
  })
})

describe('a broken step', () => {
  it('reads as a step: its reason and the medians, no store, and it is dismissed, never accepted', () => {
    const html = draw({ detail: stepDetailFixture(), alertId: STEP_ID })
    expect(html).toContain(`data-cc-alert="${STEP_ID}"`)
    expect(html).toContain('data-cc-alert-step')
    expect(html).toContain('The typical store of cluster 4 sells SAR 36,100')
    const step = blockOf(html, 'data-cc-alert-step')
    expect(step).toContain('SAR 38,900')
    expect(step).toContain('SAR 36,100')
    expect(html).not.toContain('data-cc-alert-beside')
    expect(html).toContain('Sun care')
    // Dismiss only: the server refuses to accept a step (CCALERT-424).
    expect(html).not.toContain('data-cc-alert-accept')
    expect(html).toContain('data-cc-alert-dismiss')
    expect(html).not.toContain('data-cc-alert-after-accept')
  })
})

const enT = i18n.getFixedT('en', 'command-center')

/** The decision card alone, its form's reason and note as given. */
const drawCard = (initial: { reason?: string; note?: string }, refusal: DecisionRefusal | null = null) =>
  renderToStaticMarkup(
    createElement(DecisionCard, {
      detail: detailFixture(),
      canDecide: true,
      busy: false,
      refusal,
      failed: '',
      onAccept: () => {},
      onDismiss: () => {},
      lang: 'en',
      t: enT,
      initial,
    }),
  )

/** The dismiss button's own tag. */
const dismissTag = (html: string): string => {
  const at = html.indexOf('data-cc-alert-dismiss')
  // Only the attribute, not the `disabled:` style variants in its class.
  return html.slice(html.lastIndexOf('<button', at), html.indexOf('>', at) + 1).replace(/class="[^"]*"/, '')
}

/** The text without the isolates that wrap a value inside a sentence (`fsi()`). */
const plain = (html: string): string => html.replace(/[⁨⁩]/g, '')

describe('dismissing', () => {
  it('Dismiss is disabled until a reason is chosen, and “other” asks for a note', () => {
    expect(dismissTag(drawCard({}))).toContain('disabled')
    expect(drawCard({})).toContain('data-cc-alert-problem="reason"')
    expect(dismissTag(drawCard({ reason: 'no-shelf-space' }))).not.toContain('disabled')

    // Other: the note is asked for, and Dismiss waits for it.
    const other = drawCard({ reason: 'other' })
    expect(dismissTag(other)).toContain('disabled')
    expect(other).toContain('data-cc-alert-problem="note"')
    expect(other).toContain('Note (required for other)')
    expect(dismissTag(drawCard({ reason: 'other', note: 'Shelf is being refitted' }))).not.toContain('disabled')

    // The rule itself: the server's -421 and -422 checked before sending; a note past 500 characters is refused too.
    expect(dismissProblem('', '')).toBe('reason')
    expect(dismissProblem('other', '   ')).toBe('note')
    expect(dismissProblem('figures-wrong', '')).toBeNull()
    expect(dismissProblem('figures-wrong', 'x'.repeat(501))).toBe('noteTooLong')
    // Every reason is offered with a quiet period of 3, 6 or 12 months.
    const form = drawCard({})
    for (const r of ['no-shelf-space', 'temporary-event', 'store-closing-or-moving', 'figures-wrong', 'other']) expect(form).toContain(`value="${r}"`)
    for (const m of ['3', '6', '12']) expect(form).toContain(`value="${m}"`)
  })
})

describe('accepting, with an optional note (BO 4925)', () => {
  const acceptNoteTag = (html: string): string => {
    const at = html.indexOf('data-cc-alert-accept-note')
    return html.slice(html.lastIndexOf('<textarea', at), html.indexOf('>', at) + 1)
  }

  it('offers a note beside Accept, optional (Accept is not held for it), at most the server’s 500 characters', () => {
    const html = drawCard({})
    expect(html).toContain('data-cc-alert-accept-note')
    expect(acceptNoteTag(html)).toContain('maxLength="500"')
    expect(html).toContain(en.clusterAlert.decision.acceptNoteLabel)
    const at = html.indexOf('data-cc-alert-accept=')
    const acceptTag = html.slice(html.lastIndexOf('<button', at), html.indexOf('>', at) + 1).replace(/class="[^"]*"/, '')
    expect(acceptTag).not.toContain('disabled')
  })

  it('sends nothing for an empty note, the note trimmed otherwise, clamped to the server width', () => {
    expect(acceptBody('')).toEqual({})
    expect(acceptBody('   ')).toEqual({})
    expect(acceptBody('  Agreed with the matrix  ')).toEqual({ note: 'Agreed with the matrix' })
    expect(acceptBody('x'.repeat(600)).note).toHaveLength(500)
  })

  it('posts the note to the accept route', async () => {
    api.post.mockResolvedValue({})
    await clusterAlertApi.accept(ALERT_ID, { note: 'Agreed' })
    expect(api.post).toHaveBeenLastCalledWith(`CommandCenter/ClusterAlerts/${ALERT_ID}/Accept`, { note: 'Agreed' })
  })

  it('says it in Arabic too', () => {
    expect(ar.clusterAlert.decision.acceptNoteLabel).toMatch(/[؀-ۿ]/)
  })
})

describe('a decision someone else took first', () => {
  it('names who decided and when, and reads the page again', async () => {
    const lost = new ApiError('business', 'That alert is already accepted', 409, [{ errorCode: 'CCALERT-409', internalErrorCode: '', errorMessage: 'x' }], {
      status: 'accepted',
      statusBy: 'cm.sun',
      statusByName: 'Sara Qahtani',
      statusAt: '2026-12-05T09:14:22',
      message: { en: 'That alert is already accepted (by cm.sun at 2026-12-05 09:14).', ar: 'هذا التنبيه لم يعد مفتوحًا.' },
    })
    const client = new QueryClient()
    client.setQueryData(clusterAlertQuery(ALERT_ID).queryKey, detailFixture())
    const refusal = settleDecision(client, lost)
    expect(refusal).toEqual(expect.objectContaining({ kind: 'taken', by: 'Sara Qahtani', at: '2026-12-05 09:14', status: 'accepted' }))
    // The alert is read again: its cached answer is stale.
    expect(client.getQueryState(clusterAlertQuery(ALERT_ID).queryKey)?.isInvalidated).toBe(true)

    const html = drawCard({}, refusal)
    const taken = html.slice(html.indexOf('data-cc-alert-taken="taken"'))
    expect(taken).toContain('Sara Qahtani')
    expect(taken).toContain('2026-12-05 09:14')
    // No name known: the user id stands in.
    const noName = new ApiError('business', 'x', 409, [{ errorCode: 'CCALERT-409', internalErrorCode: '', errorMessage: 'x' }], {
      status: 'accepted',
      statusBy: 'cm.sun',
      statusByName: null,
      statusAt: '2026-12-05T09:14:22',
    })
    expect(settleDecision(new QueryClient(), noName)).toEqual(expect.objectContaining({ by: 'cm.sun' }))
    expect(taken).toContain('Accepted, waiting for the matrix')

    // The night changed it (-412): read again, decide again. Any other refusal is shown as it came, and reads nothing.
    const fresh = new QueryClient()
    fresh.setQueryData(clusterAlertQuery(ALERT_ID).queryKey, detailFixture())
    expect(settleDecision(fresh, new ApiError('business', 'changed', 409, [{ errorCode: 'CCALERT-412', internalErrorCode: '', errorMessage: 'x' }]))).toEqual({ kind: 'changed' })
    expect(fresh.getQueryState(clusterAlertQuery(ALERT_ID).queryKey)?.isInvalidated).toBe(true)
    const other = new QueryClient()
    other.setQueryData(clusterAlertQuery(ALERT_ID).queryKey, detailFixture())
    expect(settleDecision(other, new ApiError('business', 'no', 400, [{ errorCode: 'CCALERT-403', internalErrorCode: '', errorMessage: 'x' }]))).toBeNull()
    expect(other.getQueryState(clusterAlertQuery(ALERT_ID).queryKey)?.isInvalidated).toBe(false)

    // The accepted alert, read again, says who accepted it and when; the buttons are gone.
    const accepted = draw({
      detail: detailFixture({
        alert: rowFixture({ status: 'accepted' }),
        events: [
          ...detailFixture().events,
          { eventType: 'accepted', eventAt: '2026-12-05T09:14:22', eventBy: 'cm.sun', eventByName: 'Sara Qahtani', night: '', reason: '', note: '' },
        ],
      }),
    })
    expect(accepted).not.toContain('data-cc-alert-accept')
    expect(plain(accepted)).toContain('Accepted by Sara Qahtani on 2026-12-05 09:14')
    const history = blockOf(accepted, 'data-cc-alert-history')
    expect(plain(history)).toContain('by Sara Qahtani')
    expect(history).not.toContain('cm.sun')
    // An event whose name is not known: the user id.
    const unnamed = draw({
      detail: detailFixture({
        alert: rowFixture({ status: 'accepted' }),
        events: [{ eventType: 'accepted', eventAt: '2026-12-05T09:14:22', eventBy: 'u.4410', eventByName: null, night: '', reason: '', note: '' }],
      }),
    })
    expect(plain(blockOf(unnamed, 'data-cc-alert-history'))).toContain('by u.4410')
  })

  it('an alert the night ended first is not "decided by CMDCENTER_AGENT": the card says the night ended it', () => {
    // The night closes an open alert (fits again, changed otherwise, a ladder under repair) under its own actor; a decision
    // that loses to it is refused CCALERT-409 with `statusBy` = the actor and no name.
    const night = new ApiError('business', 'x', 409, [{ errorCode: 'CCALERT-409', internalErrorCode: '', errorMessage: 'x' }], {
      status: 'closed',
      statusBy: 'CMDCENTER_AGENT',
      statusByName: null,
      statusAt: '2026-12-05T03:10:00',
      message: { en: 'That alert is already closed.', ar: 'هذا التنبيه لم يعد مفتوحًا.' },
    })
    const refusal = settleDecision(new QueryClient(), night)
    expect(refusal).toEqual(expect.objectContaining({ kind: 'taken', byNight: true, by: '', at: '2026-12-05 03:10', status: 'closed' }))
    const taken = blockOf(drawCard({}, refusal), 'data-cc-alert-taken', 'p')
    expect(taken).not.toContain('CMDCENTER_AGENT')
    expect(plain(taken)).toContain('The night already ended this alert (Closed')
    expect(plain(taken)).toContain('2026-12-05 03:10')
    // A person is still named.
    const person = settleDecision(new QueryClient(), new ApiError('business', 'x', 409, [{ errorCode: 'CCALERT-409', internalErrorCode: '', errorMessage: 'x' }], {
      status: 'accepted', statusBy: 'cm.sun', statusByName: 'Sara Qahtani', statusAt: '2026-12-05T09:14:22',
    }))
    expect(person).toEqual(expect.objectContaining({ byNight: false, by: 'Sara Qahtani' }))
    expect(hasLocaleKey(en, 'clusterAlert.decision.takenByNight')).toBe(true)
    expect(hasLocaleKey(ar, 'clusterAlert.decision.takenByNight')).toBe(true)
  })

  it('the decisions go to the server’s routes', async () => {
    api.post.mockResolvedValue({})
    await clusterAlertApi.accept(ALERT_ID)
    expect(api.post).toHaveBeenLastCalledWith(`CommandCenter/ClusterAlerts/${ALERT_ID}/Accept`, {})
    await clusterAlertApi.dismiss(ALERT_ID, { reason: 'other', note: 'Refit', quietMonths: 6 })
    expect(api.post).toHaveBeenLastCalledWith(`CommandCenter/ClusterAlerts/${ALERT_ID}/Dismiss`, { reason: 'other', note: 'Refit', quietMonths: 6 })
    // The page reads one alert and nothing else to decide who may decide it.
    api.get.mockClear()
    api.get.mockResolvedValue(detailFixture())
    await clusterAlertQuery(ALERT_ID).queryFn()
    expect(api.get).toHaveBeenCalledTimes(1)
    expect(api.get).toHaveBeenLastCalledWith(`CommandCenter/ClusterAlerts/${ALERT_ID}`)
  })
})

/** The markup of the element carrying `marker`, up to its `</tag>`. */
const blockOf = (html: string, marker: string, tag = 'section'): string => {
  const at = html.indexOf(marker)
  expect(at, marker).toBeGreaterThan(-1)
  return html.slice(html.lastIndexOf(`<${tag}`, at), html.indexOf(`</${tag}>`, at))
}

describe('the effect on supply', () => {
  it('warehouse stock reads “not known” when the route says so, never 0', () => {
    const known = blockOf(draw(), 'data-cc-alert-effect="up"')
    expect(blockOf(known, 'data-cc-alert-fact="warehouseInStock"', 'div')).toContain('>29<')
    // The second item's warehouse units are not known.
    expect(blockOf(known, 'data-cc-alert-item="100871"', 'tr')).toContain('not known')
    expect(blockOf(known, 'data-cc-alert-item="100234"', 'tr')).toContain('>380<')

    const unknown = blockOf(draw({ detail: detailFixture({ effect: effectUp({ warehouseInStock: null }) }) }), 'data-cc-alert-effect="up"')
    const figure = blockOf(unknown, 'data-cc-alert-fact="warehouseInStock"', 'div')
    expect(figure).toContain('data-cc-not-known')
    expect(figure).toContain('not known')
    expect(figure).not.toMatch(/>0</)
  })

  it('every estimate carries the word estimate, in both languages', () => {
    for (const [effect, lang, word] of [
      [effectUp(), 'en', 'estimate'],
      [effectDown(), 'en', 'estimate'],
      [effectUp(), 'ar', 'تقدير'],
      [effectDown(), 'ar', 'تقدير'],
    ] as const) {
      const section = blockOf(draw({ detail: detailFixture({ effect }), lang }), `data-cc-alert-effect="${effect.direction}"`)
      const facts = section.match(/data-cc-alert-fact="[^"]+"/g) ?? []
      expect(facts.length, `${effect.direction} ${lang}`).toBeGreaterThan(1)
      for (const fact of facts) expect(blockOf(section, fact, 'div'), `${fact} ${lang}`).toContain(word)
      // The item table's money column says it too, and the server's estimate sentence stands above the figures.
      const head = section.slice(section.indexOf('<thead'), section.indexOf('</thead>'))
      expect(head).toContain(word)
      expect(blockOf(section, 'data-cc-alert-estimate', 'p')).toContain(word === 'estimate' ? 'An estimate' : 'تقدير')
    }
    // The page's own fallback labels say it too, should a label be missing.
    for (const lang of ['en', 'ar'] as const) {
      const t = i18n.getFixedT(lang, 'command-center')
      for (const key of ['items', 'firstOrderSar', 'storeStockSar', 'warehouseInStock'])
        expect(t(`clusterAlert.effect.label.${key}`)).toContain(lang === 'en' ? 'estimate' : 'تقدير')
    }
  })

  it('a move down shows the store’s stock, and the largest items link to all of them', () => {
    const down = blockOf(draw({ detail: detailFixture({ effect: effectDown() }) }), 'data-cc-alert-effect="down"')
    expect(blockOf(down, 'data-cc-alert-fact="storeStockSar"', 'div')).toContain('SAR 4,300')
    expect(down).not.toContain('data-cc-alert-fact="warehouseInStock"')
    expect(down).toContain('data-cc-alert-all-items')
    expect(plain(down)).toContain('All 12 items')
    // No effect yet: the page says so.
    expect(draw({ detail: detailFixture({ effect: null }) })).toContain('data-cc-alert-effect="none"')
  })
})

describe('the store beside its cluster, the history and the measure', () => {
  it('draws the server’s figures', () => {
    const html = draw()
    const beside = blockOf(html, 'data-cc-alert-beside')
    expect(beside).toContain('SAR 61,250')
    expect(beside).toContain('The typical store of cluster')
    expect(beside).toContain('SAR 38,900')
    expect(beside).toContain('SAR 58,300')
    expect(html).toContain('P166 sells C0712 Sun care like a cluster 4 store')
    expect(blockOf(html, 'data-cc-alert-history')).toContain('by the night')
    expect(html).toContain('data-cc-alert-after-accept')
    expect(html).toContain('>C0712 Sun care<'.replace('C0712 Sun care', formatPair('C0712', 'Sun care')))
    expect(html).not.toContain('data-cc-alert-measure')

    const measured = blockOf(draw({ detail: detailFixture({ alert: rowFixture({ status: 'applied' }), measure: measureFixture() }) }), 'data-cc-alert-measure="measured"')
    expect(measured).toContain('+15.0%')
    expect(measured).toContain('+2.5%')
    expect(measured).toContain('Beside the stores that stayed')
    const notMeasurable = blockOf(
      draw({
        detail: detailFixture({
          alert: rowFixture({ status: 'applied' }),
          measure: measureFixture({ status: 'not-measurable', notMeasurable: { en: 'Not measurable: the store moved again.', ar: 'غير قابل للقياس: انتقل الفرع مرة أخرى.' }, salesBeforeSar: null, salesAfterSar: null, changePct: null }),
        }),
      }),
      'data-cc-alert-measure="not-measurable"',
    )
    expect(notMeasurable).toContain('Not measurable: the store moved again.')
    expect(notMeasurable).not.toContain('%')
  })
})

describe('Arabic, right to left', () => {
  it('the page is Arabic and right to left under ?lang=ar', () => {
    const html = draw({ lang: 'ar' })
    expect(html).toContain('dir="rtl"')
    expect(html).toContain('lang="ar"')
    expect(html).toContain('تنبيه العنقود')
    expect(html).toContain('الأثر على التوريد')
    expect(html).toContain('قبول النقل')
    expect(html).toContain('تبيع P166 فئة C0712')
    expect(html).not.toContain('Effect on supply')
    expect(draw()).toContain('dir="ltr"')
  })

  it('is hidden without the view grant', () => {
    const html = draw({ screens: ['Analytics:03'] })
    expect(html).not.toContain('data-cc-alert=')
    expect(html).not.toContain('Effect on supply')
  })
})

/** The store profile's `cluster-alerts` section as BO 4763 writes it (`ClusterAlertsSection`), in English. */
const storeAlertsSection = (rows: Record<string, CcCellValue>[]): CcProfileSection => ({
  key: 'cluster-alerts',
  title: { en: 'Cluster alerts', ar: 'تنبيهات العناقيد' },
  sheet: 'Cluster alerts',
  note: summaryFixture().counts,
  notAvailable: false,
  state: 'available',
  lastGood: '',
  columns: [
    { key: 'category', label: { en: 'Matrix category', ar: 'فئة المصفوفة' }, unit: 'text' },
    { key: 'clusterFrom', label: { en: 'Cluster now', ar: 'العنقود الحالي' }, unit: 'count' },
    { key: 'clusterTo', label: { en: 'Proposed cluster', ar: 'العنقود المقترح' }, unit: 'count' },
    { key: 'status', label: { en: 'Status', ar: 'الحالة' }, unit: 'text' },
    { key: 'overdue', label: { en: 'Overdue', ar: 'متأخر' }, unit: 'text' },
    { key: 'worthSarPerYear', label: { en: 'Worth of the move a year (SAR, walk-in, incl. VAT)', ar: 'قيمة النقل في السنة' }, unit: 'sar' },
    { key: 'weeks', label: { en: 'Weeks off its cluster', ar: 'أسابيع خارج عنقوده' }, unit: 'count' },
    { key: 'reason', label: { en: 'Reason', ar: 'السبب' }, unit: 'text' },
  ],
  rows,
})

const storeRow = (alertId: string, overdue: boolean): Record<string, CcCellValue> => ({
  alertId,
  category: 'C0712 Sun care',
  clusterFrom: 3,
  clusterTo: 4,
  status: overdue ? 'Accepted, waiting for the matrix' : 'Open',
  statusCode: overdue ? 'accepted' : 'open',
  direction: 'up',
  overdue,
  acceptedAt: overdue ? '2026-11-10 09:30' : '',
  worthSarPerYear: 96400,
  weeks: 7,
  reason: 'P166 sells C0712 Sun care like a cluster 4 store.',
})

describe('the alerts on the profiles', () => {
  it('the store profile’s range alerts each link to their page', () => {
    const store = storeFixture()
    const html = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: seeded((client) => client.setQueryData(storeProfileQuery({ storeCode: 'P166', period: 'rolling4', lang: 'en' }).queryKey, { ...store, sections: [...store.sections, storeAlertsSection([storeRow('A1', false), storeRow('A2', true)])] })) },
        createElement(
          MemoryRouter,
          { initialEntries: ['/analytics/command-center/store/P166?lang=en'] },
          createElement(Routes, null, createElement(Route, { path: STORE_PROFILE_PATTERN, element: createElement(StoreProfilePage) })),
        ),
      ),
    )
    const section = blockOf(html, 'data-cc-profile-section="cluster-alerts"')
    expect(section).toContain('href="/analytics/command-center/cluster-alerts/A1?lang=en"')
    expect(section).toContain('href="/analytics/command-center/cluster-alerts/A2?lang=en"')
    expect(section).toContain('Cluster alerts: 1 open, 1 accepted (1 overdue).')
    // A reader without the alerts' grant gets the counts alone: no rows, no links.
    const counts = storeSectionView(storeAlertsSection([]), 'en', enT)
    expect(counts.rows).toHaveLength(0)
    expect(counts.note).toContain('1 open')
  })

  it('the category profile’s cluster section lists its alerts with a link to each', () => {
    const profile = (alerts: CcClusterAlertSummary | null) => {
      const base = categoryFixture()
      const at = base.sections.indexOf('not-available')
      return {
        ...base,
        clusterFit: { ...categoryClusterFit(), alerts },
        sections: [...base.sections.slice(0, at), 'cluster-fit', ...base.sections.slice(at)],
      } as CcCategoryProfile
    }
    const drawCategory = (alerts: CcClusterAlertSummary | null, lang: CcLang = 'en') =>
      renderToStaticMarkup(
        createElement(
          QueryClientProvider,
          { client: seeded((client) => client.setQueryData(categoryProfileQuery({ level: 'top', code: 'C07', scope: { kind: 'chain' }, lang }).queryKey, profile(alerts))) },
          createElement(
            MemoryRouter,
            { initialEntries: [`/analytics/command-center/category/top/C07?lang=${lang}`] },
            createElement(Routes, null, createElement(Route, { path: CATEGORY_PROFILE_PATTERN, element: createElement(CategoryProfilePage) })),
          ),
        ),
      )
    const html = blockOf(drawCategory(summaryFixture()), 'data-cc-cluster-alerts', 'div')
    expect(html).toContain(`href="/analytics/command-center/cluster-alerts/${ALERT_ID}?lang=en"`)
    expect(html).toContain('href="/analytics/command-center/cluster-alerts/01JDCLUSTERALERT000000P402?lang=en"')
    expect(html).toContain('Cluster alerts: 1 open, 1 accepted (1 overdue).')
    expect(blockOf(html, 'data-cc-cluster-alert="01JDCLUSTERALERT000000P402"', 'li')).toContain('Overdue')
    expect(blockOf(html, `data-cc-cluster-alert="${ALERT_ID}"`, 'li')).not.toContain('Overdue')
    // Without the view grant: the counts alone.
    const countsOnly = blockOf(drawCategory(summaryFixture({ canView: false, alerts: [] })), 'data-cc-cluster-alerts', 'div')
    expect(countsOnly).toContain('1 open')
    expect(countsOnly).not.toContain('href="/analytics/command-center/cluster-alerts/')
    // The alerts off (`null`): nothing.
    expect(drawCategory(null)).not.toContain('data-cc-cluster-alerts')
    // In Arabic.
    const ar = blockOf(drawCategory(summaryFixture(), 'ar'), 'data-cc-cluster-alerts', 'div')
    expect(ar).toContain('تنبيهات العناقيد')
    expect(ar).toContain('?lang=ar')
  })
})

describe('the words', () => {
  it.each([
    ['en', en],
    ['ar', ar],
  ] as const)('%s carries every label the page builds from data', (_, locale) => {
    const keys = [
      ...CLUSTER_ALERT_STATUSES.map((s) => `clusterAlert.status.${s}`),
      ...CLUSTER_ALERT_EVENTS.map((e) => `clusterAlert.event.${e}`),
      ...CLUSTER_ALERT_END_REASONS.map((r) => `clusterAlert.endReason.${r}`),
      ...CLUSTER_DISMISS_REASONS.map((r) => `clusterAlert.dismiss.reason.${r}`),
      ...['reason', 'note', 'noteTooLong'].map((p) => `clusterAlert.dismiss.problem.${p}`),
      ...['up', 'down'].map((d) => `clusterAlert.move.${d}`),
      ...['items', 'firstOrderSar', 'storeStockSar', 'warehouseInStock'].map((k) => `clusterAlert.effect.label.${k}`),
      ...['firstOrder', 'storeStock', 'warehouse'].map((k) => `clusterAlert.items.${k}`),
      ...['noteLabel', 'noteRequired'].map((k) => `clusterAlert.dismiss.${k}`),
      'clusterAlert.title',
      'clusterAlert.subtitle',
    ]
    for (const key of keys) expect([key, hasLocaleKey(locale, key)]).toEqual([key, true])
  })

  it('the Arabic is Arabic', () => {
    const leaves = (node: unknown): string[] => (typeof node === 'string' ? [node] : Object.values(node as object).flatMap(leaves))
    for (const text of leaves(ar.clusterAlert)) if (text !== '#') expect(text).toMatch(/[؀-ۿ]/)
  })
})

describe('the cluster alerts switched off', () => {
  it('one alert’s page says the alerts are off (the bare 404 of an absent route), not "could not be loaded"', () => {
    const render = (error: Error) => {
      const client = new QueryClient({ defaultOptions: { queries: { retryOnMount: false } } })
      client.setQueryData(PERMISSIONS_KEY, answer(VIEW))
      client.getQueryCache().build(client, { queryKey: clusterAlertQuery(ALERT_ID).queryKey }).setState({ status: 'error', error, errorUpdatedAt: 1, fetchStatus: 'idle' })
      return renderToStaticMarkup(
        createElement(
          QueryClientProvider,
          { client },
          createElement(
            MemoryRouter,
            { initialEntries: [clusterAlertHref(ALERT_ID, { lang: 'en' })] },
            createElement(Routes, null, createElement(Route, { path: CLUSTER_ALERT_PATTERN, element: createElement(ClusterAlertPage) })),
          ),
        ),
      )
    }
    const off = render(new ApiError('unknown', 'Unexpected API error (HTTP 404)', 404))
    expect(off).toContain('data-cc-alerts-off')
    expect(off).toContain(en.clusterAlerts.off)
    expect(off).not.toContain('HTTP 404')
    // An unknown alert (CCALERT-404, a refusal with a code) is not "switched off": its own words stand.
    const unknown = render(
      new ApiError('business', 'No such alert.', 404, [{ errorCode: 'CCALERT-404', internalErrorCode: '', errorMessage: 'No such alert.' }], {
        message: { en: 'No such alert.', ar: 'لا يوجد هذا التنبيه.' },
      }),
    )
    expect(unknown).not.toContain('data-cc-alerts-off')
    expect(unknown).toContain('No such alert.')
  })
})
