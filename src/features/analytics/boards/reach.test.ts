import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import i18next from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import boards from '@/locales/en/boards.json'
import boardsAr from '@/locales/ar/boards.json'
import common from '@/locales/en/common.json'
import commonAr from '@/locales/ar/common.json'
import { ApiError } from '@/core/api'
import type { AnalyticsQueryResult } from '@/core/models/analytics'
import { reachState } from './reach'
import Refused from './Refused'
import { analyticsRefusal, refusalWords } from './wire'
import SqlPanel from './SqlPanel'
import { sqlPanelView } from './sql-panel'
import { NothingToShow, ReachBandLine } from './ReachBand'

// Spec 4457 (ticket 4560): what a reader restricted to their stores sees. The words are the server's, in EN and AR,
// never composed in the browser; these literals are the server's own (`AnalyticsReachWords`, BackOffice).

const BAND = { en: 'Showing your 14 stores (patch Khobar 2)', ar: 'عرض فروعك (14) - قطاع الخبر 2' }
const NOTHING = { en: 'You are not responsible for any store today', ar: 'لست مسؤولاً عن أي فرع اليوم' }

const instance = i18next.createInstance()
instance.init({
  lng: 'en',
  resources: { en: { boards, common }, ar: { boards: boardsAr, common: commonAr } },
  ns: ['boards', 'common'],
  defaultNS: 'boards',
  initAsync: false,
})

function draw(el: ReactElement, lang = 'en', seed?: (client: QueryClient) => void): string {
  const client = new QueryClient()
  seed?.(client)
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

const refusal = (code: string, data: unknown) => new ApiError('business', code, 400, [{ errorCode: code, internalErrorCode: '', errorMessage: 'en words' }], data)

describe('the band (stories 3, 19)', () => {
  it('band renders the server text in EN and AR', () => {
    const en = draw(createElement(ReachBandLine, { band: BAND }), 'en')
    const ar = draw(createElement(ReachBandLine, { band: BAND }), 'ar')
    expect(en).toContain('data-analytics-reach-band')
    expect(en).toContain(BAND.en)
    expect(en).not.toContain(BAND.ar)
    expect(ar).toContain(BAND.ar)
    expect(ar).not.toContain(BAND.en)
    // No band on the answer: nothing at all, not an empty strip.
    expect(draw(createElement(ReachBandLine, { band: null }))).toBe('')
  })

  it("the page's band is the newest Cube answer's; a SQL panel's or a failed panel's answer says nothing of the reach", () => {
    const older = { data: answer({ band: { en: 'Showing your 3 stores', ar: 'عرض فروعك (3)' } }), at: 1 }
    const newer = { data: answer({ band: BAND }), at: 2 }
    const sql = { data: answer({ engine: 'sql' }), at: 3 }
    const timedOut = { error: refusal('ANALYTICS-408', null), at: 4 }
    expect(reachState([older, newer, sql, timedOut])).toEqual({ kind: 'band', band: BAND })
    expect(reachState([newer, { data: answer(), at: 5 }])).toEqual({ kind: 'open' })
    expect(reachState([])).toEqual({ kind: 'unknown' })
    expect(reachState([sql])).toEqual({ kind: 'unknown' })
  })
})

describe('nothing to show (story 19)', () => {
  it('nothing-to-show page', () => {
    const state = reachState([{ data: answer({ band: BAND }), at: 1 }, { error: refusal('ANALYTICS-438', { message: NOTHING }), at: 2 }])
    expect(state).toEqual({ kind: 'nothing', words: NOTHING })
    const en = draw(createElement(NothingToShow, { words: NOTHING }), 'en')
    const ar = draw(createElement(NothingToShow, { words: NOTHING }), 'ar')
    expect(en).toContain('data-analytics-state="nothing-to-show"')
    expect(en).toContain(NOTHING.en)
    expect(ar).toContain(NOTHING.ar)
    // An older server sends no words: the screen's own, never a blank page.
    const bare = draw(createElement(NothingToShow, { words: null }), 'en')
    expect(bare).toContain(boards.reach.nothingToShow)
  })
})

const SQL_WORDS = { en: 'SQL is not available to you.', ar: 'استعلامات SQL غير متاحة لك.' }
const sqlPlaceholder = answer({
  engine: 'sql',
  notReached: [],
  sql: {
    itemId: 'SQL1',
    title: { en: 'Till sales by store', ar: 'مبيعات الصندوق حسب الفرع' },
    subtitle: { en: '', ar: '' },
    chart: { type: 'table' },
    filtersApply: false,
    verified: false,
    revision: 3,
    ranAt: null,
    result: null,
    refusal: { code: 'ANALYTICS-441', reason: 'not-available-to-you', line: null, column: null, message: SQL_WORDS.en, words: SQL_WORDS },
  },
} as unknown as Partial<AnalyticsQueryResult>)

describe('a SQL panel for a restricted reader (story 21)', () => {
  it('sql panel shows the placeholder while the board renders', () => {
    const view = sqlPanelView(sqlPlaceholder, [])
    expect(view?.body).toEqual({ kind: 'notAvailable', words: SQL_WORDS })
    const context = { params: [], bindings: [], values: {}, crossFilter: null, item: { id: 'B1', revision: 2 } }
    const seed = (client: QueryClient) => client.setQueryData(['analytics', 'query', { sqlPanel: 'p1', viewId: 'SQL1', owner: 'B1@2' }], sqlPlaceholder)
    const props = { panelId: 'p1', viewId: 'SQL1', context, lang: 'en', onFetching: () => {} } as unknown as Parameters<typeof SqlPanel>[0]
    const en = draw(createElement(SqlPanel, props), 'en', seed)
    const ar = draw(createElement(SqlPanel, { ...props, lang: 'ar' }), 'ar', seed)
    expect(en).toContain('data-sql-panel-state="notAvailable"')
    expect(en).toContain(SQL_WORDS.en)
    expect(ar).toContain(SQL_WORDS.ar)
    // Not "can no longer run": nothing is wrong with the statement, it is the reader it is not for.
    expect(en).not.toContain(boards.sqlPanel.cannotRun)
    // The panel answer is not a word on the reach: the board's band comes from its Cube panels, which still render.
    expect(reachState([{ data: answer({ band: BAND }), at: 1 }, { data: sqlPlaceholder, at: 2 }])).toEqual({ kind: 'band', band: BAND })
  })
})

describe('the reach refusals carry their words in both languages (stories 13, 19)', () => {
  const AREA = { en: 'This question uses Callouts, which is not available to you.', ar: 'هذا السؤال يستخدم البلاغات، وهو غير متاح لك.' }
  const t = (k: string) => k

  it("an area not available to the reader reads in the reader's language; the panel says it, not a generic failure", () => {
    const err = refusal('ANALYTICS-439', { area: 'callouts', view: 'callouts', message: AREA })
    const r = analyticsRefusal(err, 'fallback')
    expect(refusalWords(r, t, 'ar')).toBe(AREA.ar)
    expect(refusalWords(r, t, 'en')).toBe(AREA.en)
    const ar = draw(createElement(Refused, { err, fallbackKey: 'view.queryFailed' }), 'ar')
    expect(ar).toContain(AREA.ar)
    expect(ar).toContain('data-analytics-state="not-available-to-you"')
  })

  it("a panel refused with nothing to show draws the nothing-to-show page, in the reader's language", () => {
    const err = refusal('ANALYTICS-438', { message: NOTHING })
    const ar = draw(createElement(Refused, { err, fallbackKey: 'view.queryFailed' }), 'ar')
    expect(ar).toContain('data-analytics-state="nothing-to-show"')
    expect(ar).toContain(NOTHING.ar)
  })
})
