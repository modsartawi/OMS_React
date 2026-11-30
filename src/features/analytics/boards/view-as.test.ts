/**
 * Spec 4457 stories 23-25 and 40 (ticket 4561; server 4558): a curator opens a board, report or the copilot as a named
 * person. Every analytics and copilot call then carries `X-Analytics-View-As` (never a Command Center call), the page
 * offers nothing that writes, the band is the person's, and the cache never hands one of them the other's answer.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { QueryClient, QueryClientProvider, QueryObserver } from '@tanstack/react-query'
import i18next from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import boards from '@/locales/en/boards.json'
import boardsAr from '@/locales/ar/boards.json'
import common from '@/locales/en/common.json'
import commonAr from '@/locales/ar/common.json'
import { PERMISSIONS_KEY } from '@/core/permissions'
import { useSession } from '@/core/session'
import type { AnalyticsQueryResult } from '@/core/models/analytics'
import { VIEW_AS_HEADER, leaveViewAsOnUserChange, useViewAs, viewAsHeaders, viewAsQueryKeyHashFn } from '@/core/view-as'
import ViewAsBar from '@/core/view-as/ViewAsBar'
import { canManageSchedules, itemActions } from './item-actions'
import { useItemActor } from './use-item-save'
import ReachBand, { ReachGate, useReachState } from './ReachBand'
import ReportPrintLink from './ReportPrintLink'

const PERSON = { id: 'u-fatima', name: 'Fatima Al-Harbi', employeeId: '10442' }
const BAND = { en: 'Showing your 3 stores (patch Dammam 4)', ar: 'عرض فروعك (3) - قطاع الدمام 4' }

const instance = i18next.createInstance()
instance.init({
  lng: 'en',
  resources: { en: { boards, common }, ar: { boards: boardsAr, common: commonAr } },
  ns: ['boards', 'common'],
  defaultNS: 'boards',
  initAsync: false,
})

/** The app's own client: the view-as hash is one of its defaults (`app/main.tsx`). */
const appClient = () => new QueryClient({ defaultOptions: { queries: { queryKeyHashFn: viewAsQueryKeyHashFn } } })

function draw(el: ReturnType<typeof createElement>, client: QueryClient, lang = 'en'): string {
  return renderToStaticMarkup(
    createElement(QueryClientProvider, { client }, createElement(I18nextProvider, { i18n: instance.cloneInstance({ lng: lang }) }, createElement(MemoryRouter, null, el))),
  )
}

const answer = (over: Partial<AnalyticsQueryResult> = {}): AnalyticsQueryResult => ({
  columns: [],
  rows: [],
  total: 0,
  truncated: false,
  period: null,
  previous: [],
  fetchedAt: '2026-11-30T10:00:00',
  dataAsOf: '',
  ...over,
})

afterEach(() => {
  useViewAs.getState().leave()
  useSession.getState().clear()
})

describe('view as a named person', () => {
  it('view-as is read-only: save, share, schedule hidden', () => {
    // A curator on a colleague's Shared report: in their own view they save a copy, narrow its audience (the share
    // dialog), hand it on, certify it and run its schedules.
    const client = appClient()
    client.setQueryData(PERMISSIONS_KEY, { screens: ['Analytics:03', 'Analytics:02', 'Analytics:06'], extras: {}, version: 'v' })
    useSession.getState().setSession({ userId: 'u-curator' })
    const report = { owner: 'u-colleague', tier: 'shared' as const }
    const Probe = () => {
      const actor = useItemActor()
      return createElement('pre', null, JSON.stringify({ ...itemActions(report, actor), schedules: canManageSchedules(report, actor) }))
    }
    const read = () => JSON.parse(draw(createElement(Probe), client).replace(/^<pre>|<\/pre>$/g, '').replace(/&quot;/g, '"'))

    const own = read()
    expect(own.save).toBe('copy')
    expect(own.actions).toEqual(expect.arrayContaining(['saveAsCopy', 'narrow', 'reassign', 'certify']))
    expect(own.schedules).toBe(true)

    useViewAs.getState().enter(PERSON)
    const viewing = read()
    // Run and export only: no save of any kind, no share, no certify, no schedule (nor its Send now).
    expect(viewing).toEqual({ save: 'read-only', actions: ['run', 'export'], schedules: false })

    // Leaving view-as returns the previewer's own view.
    useViewAs.getState().leave()
    expect(read()).toEqual(own)
  })

  it('every analytics and copilot call carries the person; a Command Center call never does', () => {
    expect(viewAsHeaders('Analytics/Query', null)).toEqual({})
    expect(viewAsHeaders('Analytics/Query', PERSON)).toEqual({ [VIEW_AS_HEADER]: 'u-fatima' })
    expect(viewAsHeaders('Copilot/Ask', PERSON)).toEqual({ [VIEW_AS_HEADER]: 'u-fatima' })
    // 4558 left the Command Center out of view-as: its doors refuse the header (ANALYTICS-443 read-only).
    expect(viewAsHeaders('CommandCenter/Home', PERSON)).toEqual({})
    expect(viewAsHeaders('Auth/Permissions', PERSON)).toEqual({})
  })

  it('the bar names the person, says read only and offers the way back, in EN and AR', () => {
    const client = appClient()
    expect(draw(createElement(ViewAsBar), client)).toBe('')
    useViewAs.getState().enter(PERSON)
    const en = draw(createElement(ViewAsBar), client)
    expect(en).toContain('data-view-as="u-fatima"')
    expect(en).toContain(PERSON.name)
    expect(en).toContain(common.viewAs.viewing)
    expect(en).toContain(common.viewAs.readOnly)
    expect(en).toContain(common.viewAs.leave)
    const ar = draw(createElement(ViewAsBar), client, 'ar')
    expect(ar).toContain(commonAr.viewAs.viewing)
    expect(ar).toContain(commonAr.viewAs.leave)
  })

  it('TV mode keeps a compact mark: the person and read only, without the way back (4561 review F7)', () => {
    const client = appClient()
    expect(draw(createElement(ViewAsBar, { compact: true }), client)).toBe('')
    useViewAs.getState().enter(PERSON)
    const tv = draw(createElement(ViewAsBar, { compact: true }), client)
    expect(tv).toContain('data-view-as-compact')
    expect(tv).toContain(PERSON.name)
    expect(tv).toContain(common.viewAs.readOnly)
    // A wall screen is not where the curator leaves: no button on it.
    expect(tv).not.toContain('data-view-as-leave')
  })

  it("nothing to show hides the printed report's document, and Print is not offered while viewing as (4561 review F8)", () => {
    const client = appClient()
    const nothing = { kind: 'nothing' as const, words: { en: 'You are not responsible for any store today', ar: 'لست مسؤولا عن أي فرع اليوم' } }
    const paper = draw(createElement(ReachGate, { reach: nothing }, createElement('section', { 'data-report-document': '' })), client)
    expect(paper).toContain('data-analytics-state="nothing-to-show"')
    // The document stays mounted (a later answer is still read) but is not on paper.
    expect(paper).toMatch(/<div class="hidden"><section data-report-document=""><\/section><\/div>/)
    const open = draw(createElement(ReachGate, { reach: { kind: 'open' as const } }, createElement('section', { 'data-report-document': '' })), client)
    expect(open).not.toContain('nothing-to-show')
    expect(open).toMatch(/<div class="contents"><section data-report-document=""><\/section><\/div>/)

    // View-as is memory only: the print tab would print the curator's own figures, so Print is not offered.
    expect(draw(createElement(ReportPrintLink, { href: '/analytics/print/report/R1' }), client)).toContain('data-report-print')
    useViewAs.getState().enter(PERSON)
    expect(draw(createElement(ReportPrintLink, { href: '/analytics/print/report/R1' }), client)).toBe('')
  })

  it("view-as shows the viewed person's band", () => {
    const client = appClient()
    const PANEL = ['analytics', 'query', { itemId: 'B1', revision: 2, panelId: 'p1', values: {} }]
    const page = () => draw(createElement(() => createElement(ReachBand, { state: useReachState() })), client)
    const watch = () => new QueryObserver(client, { queryKey: PANEL, enabled: false }).subscribe(() => {})

    // The curator's own answer: head office, no band.
    client.setQueryData(PANEL, answer({ rows: [{ sales: 90000 }] }))
    let unwatch = watch()
    expect(page()).toBe('')
    unwatch()

    // As Fatima: the same panel is asked again (another entry), and her answer carries her band.
    useViewAs.getState().enter(PERSON)
    expect(client.getQueryData(PANEL)).toBeUndefined()
    client.setQueryData(PANEL, answer({ rows: [{ sales: 1200 }], band: BAND, viewedAs: PERSON.id }))
    unwatch = watch()
    expect(page()).toContain(BAND.en)
    unwatch()

    // Back to the previewer: their own answer, untouched by hers; hers is never shown to them.
    useViewAs.getState().leave()
    expect(client.getQueryData(PANEL)).toEqual(answer({ rows: [{ sales: 90000 }] }))
    unwatch = watch()
    expect(page()).toBe('')
    unwatch()
  })

  it('view-as ends with its user: a sign-out or another user never inherits it', () => {
    const stop = leaveViewAsOnUserChange()
    useSession.getState().setSession({ userId: 'u-curator' })
    useViewAs.getState().enter(PERSON)
    useSession.getState().setSession({ userId: 'u-other' })
    expect(useViewAs.getState().person).toBeNull()
    stop()
  })
})
