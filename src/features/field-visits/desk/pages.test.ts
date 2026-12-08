/**
 * oms 1062 — the desktop pages drawn from stubbed answers (the seam: the page, its query cache seeded with the doors'
 * answers as BackOffice 4968-4972 send them; the network stubbed at `@/core/api`):
 * - 🚩 a plan day shows planned, visited and unplanned in words as well as colour;
 * - 🚩 the checklist page shows which version a change made;
 * - 🚩 the store's page holds a till's screen width (nothing that forces a sideways scroll);
 * - Arabic and English, right to left.
 */
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import '@/core/i18n'
import { FV_REACH_KEY } from '@/core/field-visits/access'
import { localDay } from '@/core/field-visits/visit'
import type { FvAccess, FvChecklistView, FvOpenPoint, FvPlanDone, FvStoreHistory } from '@/core/models/field-visits'
import { PERMISSIONS_KEY, type PermissionsAnswer } from '@/core/permissions'
import { SEVERITY_BADGE } from '@/core/ui/severity'
import { DESK_KEYS } from './api'
import ChecklistPage from './ChecklistPage'
import PlanPage from './PlanPage'
import { PLAN_STATUS_SEV } from './plan'
import StorePage from './StorePage'

const api = vi.hoisted(() => ({ get: vi.fn(() => new Promise(() => {})), post: vi.fn(), put: vi.fn(), del: vi.fn(), upload: vi.fn(), blob: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const ACCESS: FvAccess = { canVisit: true, canView: true, canMaintainChecklist: true, canReadHr: false, level: 'SUPERVISOR', stores: ['P101', 'P205'] }

function render(Page: ComponentType, url: string, pattern: string, seed: (c: QueryClient) => void, screens = ['FieldVisits:01', 'FieldVisits:03', 'FieldVisitsChecklist:02']) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const answer: PermissionsAnswer = {
    screens,
    extras: { fileServerReady: false, notificationCenterOn: false, commandCenterOn: false, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
    version: 'v',
  }
  client.setQueryData(PERMISSIONS_KEY, answer)
  client.setQueryData(FV_REACH_KEY, ACCESS)
  seed(client)
  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client },
      createElement(MemoryRouter, { initialEntries: [url] }, createElement(Routes, null, createElement(Route, { path: pattern, element: createElement(Page) }))),
    ),
  )
}

// ── The plan ──────────────────────────────────────────────────────────────────────────────────────────────────────
const MONTH = localDay(new Date()).slice(0, 7)
const row = (d: string, store: string, planId: string, visitId = '') => ({ day: `${MONTH}-${d}T00:00:00`, store, planId, visitId })
const DONE: FvPlanDone = {
  visitor: 'sup1', month: MONTH, planned: 3,
  done: [row('01', 'P101', 'PL1', 'V1')],
  notVisited: [row('02', 'P205', 'PL2')],
  ahead: [row('28', 'P300', 'PL3')],
  unplanned: [row('02', 'P777', '', 'V9')],
}
const plan = (lang: 'en' | 'ar' = 'en') =>
  render(PlanPage, `/field-visits/plan${lang === 'ar' ? '?lang=ar' : ''}`, '/field-visits/plan', (c) => {
    c.setQueryData(DESK_KEYS.planDone('', MONTH), DONE)
    c.setQueryData(DESK_KEYS.activities('', MONTH), [{ activityId: 'A1', visitor: 'sup1', day: `${MONTH}-01T00:00:00`, typeCode: 'MEETING', hours: 2, note: '' }])
    c.setQueryData(DESK_KEYS.activityTypes, [{ typeCode: 'MEETING', nameEn: 'Meeting', nameAr: 'اجتماع', sortOrder: 1 }])
    c.setQueryData(DESK_KEYS.visitors(MONTH), [])
  })

/** The entries of one day cell, each as [status marker, its words]. */
function dayEntries(html: string, day: string): [string, string][] {
  const cell = html.split(`data-fv-day="${MONTH}-${day}"`)[1]?.split('</td>')[0] ?? ''
  return [...cell.matchAll(/data-fv-entry="(\w+)".*?<span class="inline-flex[^"]*">([^<]+)<\/span>/g)].map((m) => [m[1], m[2]])
}

describe('the plan’s calendar', () => {
  it('🚩 a day says planned-and-visited, planned-not-visited, planned and visited-not-planned in words', () => {
    const html = plan()
    expect(dayEntries(html, '01')).toEqual([['visited', 'Planned, visited']])
    expect(dayEntries(html, '02')).toEqual([
      ['missed', 'Planned, not visited'],
      ['unplanned', 'Visited, not planned'],
    ])
    expect(dayEntries(html, '28')).toEqual([['planned', 'Planned, still ahead']])
    expect(html).toContain('Meeting')
  })

  it('🚩 and in colour: each word’s badge takes its own colour', () => {
    const html = plan()
    for (const [status, words] of [['visited', 'Planned, visited'], ['missed', 'Planned, not visited'], ['unplanned', 'Visited, not planned']] as const)
      expect(html).toContain(`${SEVERITY_BADGE[PLAN_STATUS_SEV[status]]}">${words}</span>`)
  })

  it('Arabic: the page is right to left and the words are Arabic', () => {
    const html = plan('ar')
    expect(html).toMatch(/<div dir="rtl" lang="ar"/)
    expect(dayEntries(html, '02')).toEqual([
      ['missed', 'مخطط ولم تتم زيارته'],
      ['unplanned', 'تمت زيارته دون تخطيط'],
    ])
    expect(html).toContain('اجتماع')
  })
})

// ── The checklist ─────────────────────────────────────────────────────────────────────────────────────────────────
const version = (n: number, current = false) => ({
  versionId: `CV${n}`, checklistCode: 'STORE', number: n, isCurrent: current, source: n === 1 ? 'SEED' : 'EDIT', note: n === 3 ? 'Fridge item made compulsory' : '',
  createdBy: 'ops1', createdTime: '2026-12-08T10:15:00', sections: [],
})
const CHECKLIST: FvChecklistView = {
  version: {
    ...version(3, true),
    sections: [
      {
        sectionKey: 'S1', sortOrder: 1, nameEn: 'Cold chain', nameAr: 'سلسلة التبريد', isRetired: false, oldId: '',
        items: [
          { itemKey: 'I1', sectionKey: 'S1', sortOrder: 1, textEn: 'Fridge between 2 and 8 °C', textAr: 'الثلاجة بين 2 و 8', isCompulsory: true, levels: 'SUPERVISOR;SENIOR', maxScore: 5, isRetired: false, oldId: '' },
          { itemKey: 'I2', sectionKey: 'S1', sortOrder: 2, textEn: 'Old log book', textAr: 'السجل القديم', isCompulsory: false, levels: '', maxScore: 5, isRetired: true, oldId: '' },
        ],
      },
    ],
  },
  versions: [version(3, true), version(2), version(1)],
}
const checklist = (url: string) => render(ChecklistPage, url, '/field-visits/checklist', (c) => c.setQueryData(DESK_KEYS.checklist, CHECKLIST))

describe('the checklist page', () => {
  it('🚩 says which version a change made, and marks it in the versions', () => {
    const html = checklist('/field-visits/checklist?made=CV3')
    expect(html).toMatch(/data-fv-made="3"[^>]*>.*Your change made version ⁨3⁩\./)
    const made = html.split('data-fv-version="3"')[1].split('</li>')[0]
    expect(made).toContain('Made by your change')
    expect(made).toContain('In use')
    expect(html.split('data-fv-version="2"')[1].split('</li>')[0]).not.toContain('Made by your change')
  })

  it('without a change, no version is named as made', () => {
    expect(checklist('/field-visits/checklist')).not.toContain('Made by your change')
  })

  it('the version in use: compulsory, levels, retired; Arabic right to left', () => {
    const html = checklist('/field-visits/checklist?lang=ar')
    expect(html).toMatch(/<div dir="rtl" lang="ar"/)
    expect(html).toContain('الثلاجة بين 2 و 8')
    expect(html).toContain('موقوف')
    expect(html).toContain('مشرف أول')
  })
})

// ── The store's page at a till's width ───────────────────────────────────────────────────────────────────────────
const POINT: FvOpenPoint = {
  pointId: 'PT1', itemKey: 'I2', store: 'P101', sectionKey: 'S1',
  textEn: 'Insulin pens are stored on the middle shelves of the medicine fridge, never in its door, and their boxes are dated on opening',
  textAr: 'أقلام الأنسولين في الرفوف الوسطى لثلاجة الأدوية وليست في بابها، وتؤرخ علبها عند فتحها',
  state: 'Open', openedTime: '2026-10-01T10:00:00', ageDays: 68, lastScore: 1,
  lastFinding: 'Three boxes of insulin pens were found in the fridge door again on this visit, undated, beside the vaccines',
  visitsSeen: 3, visitsSurvived: 2, storeDone: true, storeDoneNote: 'Moved to the middle shelf; staff briefed', donePhotoId: 'AT1', storeDoneTime: '2026-12-01T09:00:00',
}
const HISTORY: FvStoreHistory = {
  store: 'P101', from: '2026-09-10T00:00:00', to: '2026-12-08T00:00:00',
  card: { store: 'P101', lastVisitId: 'V1', lastVisitDay: '2026-12-07T00:00:00', lastScore: 82.35, lastClosedBySystem: false, lastVisitorLevel: 'SUPERVISOR', openPoints: 3, oldestOpenPointDays: 68 },
  months: [{ key: '2026-12', nameEn: '', nameAr: '', level: '', visits: 2, scoredVisits: 2, averageScore: 82.35, closedBySystem: 0, findings: 9 }],
  visits: [
    {
      visitId: 'V1', store: 'P101', visitor: 'sup1', visitorLevel: 'SUPERVISOR', areaId: 'A1', areaName: 'Riyadh North', visitDay: '2026-12-07T00:00:00', state: 'Ended',
      objective: 'Monthly visit with the new pharmacist in charge and the cold chain audit before the vaccine season', startedTime: '', endedTime: '', closedBySystem: false,
      points: 280, maxPoints: 340, scorePercent: 82.35, answeredCount: 68, findingCount: 9, photoCount: 2,
    },
  ],
}
const store = (lang: 'en' | 'ar' = 'en') =>
  render(StorePage, `/field-visits/store/P101${lang === 'ar' ? '?lang=ar' : ''}`, '/field-visits/store/:store?', (c) => {
    c.setQueryData(DESK_KEYS.history('P101', '', ''), HISTORY)
    c.setQueryData(DESK_KEYS.storePoints('P101'), [POINT])
  }, ['FieldVisits:03'])

describe('the store’s page', () => {
  it('its card, its open points with the store’s done, its months and its visits', () => {
    const html = store()
    expect(html).toContain('data-fv-card=""')
    expect(html).toContain('82.35%')
    expect(html).toContain('data-fv-point="PT1"')
    expect(html).toContain('Moved to the middle shelf; staff briefed')
    expect(html).toContain('data-fv-month-row="2026-12"')
    expect(html).toContain('href="/field-visits/visits/V1"')
  })

  it('🚩 holds a till’s 1024 px: rows wrap, long words wrap or truncate with their whole value kept, nothing is fixed wide or scrolls sideways', () => {
    const html = store()
    expect(html).not.toMatch(/nowrap|overflow-x|min-w-\[|(?<![-\w])w-\[|(?<![-\w])w-screen/)
    // The card's facts, the points and the visits wrap to the width instead of widening the page.
    expect(html).toMatch(/<dl class="grid min-w-0 grid-cols-2 [^"]*" data-fv-card="">/)
    expect(html).toMatch(/<ul class="grid min-w-0 gap-2 md:grid-cols-2" data-fv-points="">/)
    for (const m of html.matchAll(/<li class="([^"]*)" data-fv-visit-row/g)) expect(m[1]).toContain('flex-wrap')
    // A long objective is cut on one line with the whole of it in its tooltip.
    expect(html).toMatch(/<bdi class="[^"]*truncate[^"]*" title="⁨Monthly visit with the new pharmacist/)
  })

  it('Arabic: right to left, the words Arabic', () => {
    const html = store('ar')
    expect(html).toMatch(/<div dir="rtl" lang="ar"/)
    expect(html).toContain('الملاحظات المفتوحة')
    expect(html).toContain(POINT.textAr)
  })
})
