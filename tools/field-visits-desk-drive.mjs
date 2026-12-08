// Field visits on a desktop drive (oms 1062, BackOffice spec 4966) — drives the REAL app in Chromium against STUBBED envelopes
// shaped as BackOffice 4968-4972 send them (Access, Plan/Done, Plan/Visitors, Activities, Scores, Stores/{store}/History,
// OpenPoints, NotVisited, a visit, FieldVisitsChecklist and its Changes). Stubbed: the live walk against a local SIS.Api is the
// ticket's separate "Done when". Copied in shape from `tools/field-visits-drive.mjs` (1061).
//
// Verifies ticket 1062's screen proof at 1366 and 1024 px, English and Arabic:
//   1. the menu offers the plan, the area, a store and the checklist while Access answers; none while it is 404 (off);
//   2. a plan day shows planned, visited and unplanned in words beside their colours;
//   3. the checklist: a change makes a version and the page names it ("Your change made version 4") and marks it;
//   4. the store's page (and every page) holds 1024 px with no sideways scroll; Arabic is right to left; no raw t() key.
//
//   1. run the app:  npx vite --port 5199
//   2. node tools/field-visits-desk-drive.mjs   (SHOTS=<dir> saves a screenshot of each page, never into the repo)
import { createRequire } from 'node:module'
import { permissions } from './permissions-stub.mjs'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5199}`
const SHOTS = process.env.SHOTS || ''

const results = []
const check = (name, pass, detail = '') => {
  results.push({ name, pass })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`)
}
const envelope = (data, { status = 200, success = true, message = '', errors = [] } = {}) => ({
  status,
  contentType: 'application/json',
  body: JSON.stringify({ statusCode: status, success, message, errors, data }),
})

const two = (n) => String(n).padStart(2, '0')
const now = new Date()
const MONTH = `${now.getFullYear()}-${two(now.getMonth() + 1)}`
const day = (d) => `${MONTH}-${two(d)}T00:00:00`
const NONE = '0001-01-01T00:00:00'

const DONE = {
  visitor: 'sup1', month: MONTH, planned: 6,
  done: [{ day: day(1), store: 'P101', planId: 'PL1', visitId: 'V1' }, { day: day(3), store: 'P205', planId: 'PL2', visitId: 'V2' }],
  notVisited: [{ day: day(2), store: 'P300', planId: 'PL3', visitId: '' }],
  ahead: [{ day: day(27), store: 'P101', planId: 'PL4', visitId: '' }, { day: day(28), store: 'P205', planId: 'PL5', visitId: '' }, { day: day(28), store: 'P300', planId: 'PL6', visitId: '' }],
  unplanned: [{ day: day(2), store: 'P777', planId: '', visitId: 'V9' }],
}
const ACTIVITIES = [{ activityId: 'A1', visitor: 'sup1', day: day(4), typeCode: 'MEETING', hours: 3, note: 'Area meeting on the cold chain audit' }]
const TYPES = [
  { typeCode: 'OFFICE', nameEn: 'Office work', nameAr: 'عمل مكتبي', sortOrder: 1 },
  { typeCode: 'MEETING', nameEn: 'Meeting', nameAr: 'اجتماع', sortOrder: 2 },
]
const VISITORS = [
  { visitor: 'sup1', planned: 6, done: 2, notVisited: 1, ahead: 3, unplanned: 1 },
  { visitor: 'sup2', planned: 12, done: 9, notVisited: 3, ahead: 0, unplanned: 2 },
]
const POINT = (pointId, store, ageDays, over = {}) => ({
  pointId, itemKey: 'I2', store, sectionKey: 'S1',
  textEn: 'Insulin pens are stored on the middle shelves of the medicine fridge, never in its door, and dated on opening',
  textAr: 'أقلام الأنسولين في الرفوف الوسطى لثلاجة الأدوية وليست في بابها، وتؤرخ عند فتحها',
  state: 'Open', areaId: 'A1', areaName: 'Riyadh North District', openedTime: '2026-10-01T10:00:00', ageDays, lastScore: 1,
  lastFinding: 'Three boxes of insulin pens found in the fridge door again, undated, beside the vaccines', visitsSeen: 3, visitsSurvived: 2,
  storeDone: false, storeDoneNote: '', storeDoneTime: NONE, donePhotoId: '', ...over,
})
const POINTS = [
  POINT('PT1', 'P101', 68, { storeDone: true, storeDoneNote: 'Moved to the middle shelf; the staff were briefed', storeDoneTime: '2026-12-01T09:00:00', donePhotoId: 'AT1' }),
  POINT('PT2', 'P101', 12, { itemKey: 'I4', textEn: 'Price labels match the system', textAr: 'ملصقات الأسعار مطابقة للنظام', lastFinding: 'Four price labels on the baby milk shelf differ' }),
]
const scoreRow = (key, avg, over = {}) => ({ key, nameEn: '', nameAr: '', level: '', visits: 4, scoredVisits: 4, averageScore: avg, closedBySystem: 0, findings: 11, ...over })
const SCORES = {
  store: [scoreRow('P300', 71.5), scoreRow('P205', 84.12), scoreRow('P101', 90)],
  section: [scoreRow('S1', 62.4, { nameEn: 'Cold chain and refrigerated medicines storage', nameAr: 'سلسلة التبريد وتخزين الأدوية المبردة' }), scoreRow('S2', 88, { nameEn: 'Shelves and expiry', nameAr: 'الرفوف والصلاحية' })],
  area: [scoreRow('A1', 81.3, { nameEn: 'Riyadh North District' })],
  visitor: [scoreRow('sup2', 79, { level: 'SUPERVISOR' }), scoreRow('sup1', 85, { level: 'SUPERVISOR' })],
  month: [scoreRow('2026-10', 80), scoreRow('2026-11', 83), scoreRow(MONTH, 85)],
}
const HISTORY = {
  store: 'P101', from: '2026-09-10T00:00:00', to: `${MONTH}-08T00:00:00`,
  card: { store: 'P101', lastVisitId: 'V1', lastVisitDay: day(1), lastScore: 82.35, lastClosedBySystem: false, lastVisitorLevel: 'SUPERVISOR', openPoints: 2, oldestOpenPointDays: 68 },
  months: SCORES.month,
  visits: [1, 2, 3].map((n) => ({
    visitId: `V${n}`, store: 'P101', visitor: n === 2 ? 'sup2' : 'sup1', visitorLevel: 'SUPERVISOR', areaId: 'A1', areaName: 'Riyadh North District',
    visitDay: `2026-1${n}-0${n}T00:00:00`.replace('2026-13', MONTH), state: 'Ended',
    objective: 'Monthly visit with the new pharmacist in charge and the cold chain audit before the vaccine season starts in the area',
    startedTime: NONE, endedTime: NONE, closedBySystem: n === 3, points: 280, maxPoints: 340, scorePercent: 82.35, answeredCount: 68, findingCount: 9, photoCount: 2,
  })),
}
const VISIT = {
  ...HISTORY.visits[0], versionId: 'CV3', notes: 'The pharmacist in charge started on Sunday.', canChange: false, scale: [0, 1, 3, 5],
  sections: [
    { sectionKey: 'S1', sortOrder: 1, nameEn: 'Cold chain and refrigerated medicines storage', nameAr: 'سلسلة التبريد وتخزين الأدوية المبردة', items: [
      { itemKey: 'I1', sortOrder: 1, textEn: 'The medicine fridge reads between 2 and 8 °C and its log is signed daily', textAr: 'ثلاجة الأدوية بين 2 و 8 درجات وسجلها موقع يوميًا', isCompulsory: true, maxScore: 5, score: 5, finding: '', answeredBy: 'sup1', answeredTime: NONE },
      { itemKey: 'I2', sortOrder: 2, textEn: POINT().textEn, textAr: POINT().textAr, isCompulsory: false, maxScore: 5, score: 1, finding: 'Three boxes in the fridge door', answeredBy: 'sup1', answeredTime: NONE },
    ] },
  ],
  staff: [{ job: 'PHARMACIST', count: 2 }, { job: 'LABOUR', count: 1 }], photos: [{ attachmentId: 'AT9', itemKey: 'I2' }], openPoints: null,
}
const version = (n, current) => ({ versionId: `CV${n}`, checklistCode: 'STORE', number: n, isCurrent: current, source: n === 1 ? 'SEED' : n === 2 ? 'IMPORT' : 'EDIT', note: n === 3 ? 'Fridge log made compulsory' : '', createdBy: 'ops1', createdTime: `2026-12-0${n}T10:15:00`, sections: [] })
let checklist
const freshChecklist = () => ({
  version: { ...version(3, true), sections: VISIT.sections.map((s) => ({ ...s, isRetired: false, oldId: '', items: s.items.map((i) => ({ itemKey: i.itemKey, sectionKey: s.sectionKey, sortOrder: i.sortOrder, textEn: i.textEn, textAr: i.textAr, isCompulsory: i.isCompulsory, levels: i.itemKey === 'I2' ? 'SUPERVISOR;SENIOR' : '', maxScore: 5, isRetired: false, oldId: '' })) })) },
  versions: [version(3, true), version(2, false), version(1, false)],
})
let accessOn = true

async function run() {
  const browser = await chromium.launch(process.env.DRIVE_CHANNEL ? { channel: process.env.DRIVE_CHANNEL } : {})
  const open = async (width) => {
    const page = await browser.newPage({ viewport: { width, height: 800 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(m.text()))
    await page.route('**/api/**', async (route) => {
      const req = route.request()
      const path = req.url().split('/api/')[1].split('?')[0]
      const method = req.method()
      const q = new URL(req.url()).searchParams
      if (path === 'Auth/Me') return route.fulfill(envelope({ authenticated: true, userId: 'area1', currentStoreCode: '' }))
      if (path === 'Auth/Permissions') return route.fulfill(permissions(['FieldVisits:01', 'FieldVisits:03', 'FieldVisitsChecklist:02']))
      if (path === 'FieldVisits/Access')
        return accessOn
          ? route.fulfill(envelope({ canVisit: true, canView: true, canMaintainChecklist: true, canReadHr: false, level: 'SUPERVISOR', stores: ['P101', 'P205', 'P300'] }))
          : route.fulfill({ status: 404, body: '' })
      if (path === 'FieldVisits/Plan/Done') return route.fulfill(envelope(q.get('visitor') ? { ...DONE, visitor: q.get('visitor') } : DONE))
      if (path === 'FieldVisits/Plan/Visitors') return route.fulfill(envelope(VISITORS))
      if (path === 'FieldVisits/Activities') return route.fulfill(envelope(ACTIVITIES))
      if (path === 'FieldVisits/ActivityTypes') return route.fulfill(envelope(TYPES))
      if (path === 'FieldVisits/Scores') return route.fulfill(envelope({ by: q.get('by'), from: '2026-09-10T00:00:00', to: `${MONTH}-08T00:00:00`, area: q.get('area') ?? '', rows: SCORES[q.get('by')] ?? [] }))
      if (path === 'FieldVisits/OpenPoints/Area') return route.fulfill(envelope([...POINTS, POINT('PT3', 'P300', 120, { areaName: 'Riyadh North District' })]))
      if (path === 'FieldVisits/OpenPoints') return route.fulfill(envelope(POINTS))
      if (path === 'FieldVisits/NotVisited')
        return route.fulfill(envelope([{ areaId: 'A1', areaName: 'Riyadh North District', stores: [{ store: 'P412', lastVisitDay: null, daysSince: null }, { store: 'P300', lastVisitDay: '2026-10-20T00:00:00', daysSince: 49 }] }]))
      if (path === 'FieldVisits/Stores/P101/History') return route.fulfill(envelope(HISTORY))
      if (path === 'FieldVisits/V1') return route.fulfill(envelope(VISIT))
      if (path === 'FieldVisitsChecklist' && method === 'GET') return route.fulfill(envelope(checklist))
      if (path === 'FieldVisitsChecklist/Changes') {
        const body = JSON.parse(req.postData() || '{}')
        const made = { ...version(checklist.version.number + 1, true), sections: structuredClone(checklist.version.sections), note: body.note || 'Item changed' }
        for (const s of made.sections) for (const i of s.items) if (i.itemKey === body.item?.itemKey) Object.assign(i, body.item)
        checklist = { version: made, versions: [{ ...made, sections: [] }, ...checklist.versions.map((v) => ({ ...v, isCurrent: false }))] }
        return route.fulfill(envelope(made))
      }
      return route.fulfill({ status: 404, body: '' })
    })
    await page.goto(BASE + '/login')
    await page.waitForLoadState('networkidle')
    return { page, errors }
  }
  const noSideways = async (page, width, where) => {
    const m = await page.evaluate(() => {
      const el = document.querySelector('[data-fv-desk]')
      const doc = document.scrollingElement
      return { page: el ? el.scrollWidth - el.clientWidth : -1, doc: doc.scrollWidth - doc.clientWidth }
    })
    check(`${width}px ${where} — no sideways scroll`, m.page === 0 && m.doc <= 0, JSON.stringify(m))
  }
  const noRawKeys = async (page, width, where) => {
    const raw = (await page.locator('body').innerText()).match(/\b(plan|area|store|reads|points|checklist|read|level|menu)\.[a-zA-Z]+\b/g) ?? []
    check(`${width}px ${where} — no raw t() key`, raw.length === 0, raw.join(', '))
  }
  const shot = async (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/1062-${name}.png`, fullPage: true })

  {
    const { page } = await open(1366)
    await page.goto(`${BASE}/`)
    await page.waitForLoadState('networkidle')
    for (const href of ['/field-visits/plan', '/field-visits/area', '/field-visits/store', '/field-visits/checklist'])
      check(`menu — ${href} offered while Access answers`, (await page.locator(`a[href="${href}"]`).count()) > 0)
    await page.close()
    accessOn = false
    const off = await open(1366)
    await off.page.goto(`${BASE}/`)
    await off.page.waitForLoadState('networkidle')
    check('menu — switch off (Access 404): no desktop leaf', (await off.page.locator('a[href^="/field-visits/"]').count()) === 0)
    await off.page.goto(`${BASE}/field-visits/plan`)
    await off.page.waitForSelector('[data-fv-off]')
    check('page — switch off says so', true)
    await off.page.close()
    accessOn = true
  }

  for (const width of [1366, 1024]) {
    for (const lang of ['en', 'ar']) {
      const q = lang === 'ar' ? '?lang=ar' : ''
      const amp = lang === 'ar' ? '&lang=ar' : ''
      const tag = `${width}px ${lang}`
      checklist = freshChecklist()
      const { page, errors } = await open(width)

      await page.goto(`${BASE}/field-visits/plan${q}`)
      await page.waitForSelector('[data-fv-calendar]')
      const words = await page.locator(`[data-fv-day="${MONTH}-02"] [data-fv-entry]`).evaluateAll((els) => els.map((e) => [e.getAttribute('data-fv-entry'), e.innerText]))
      const expected = lang === 'ar' ? ['مخطط ولم تتم زيارته', 'تمت زيارته دون تخطيط'] : ['Planned, not visited', 'Visited, not planned']
      check(`${tag} plan — a day says planned-not-visited and visited-not-planned in words`, words.length === 2 && words.every(([, text], i) => text.includes(expected[i])), JSON.stringify(words))
      const colours = await page.locator('[data-fv-legend] span.rounded-full').evaluateAll((els) => els.map((e) => getComputedStyle(e).backgroundColor))
      check(`${tag} plan — each status its own colour`, new Set(colours).size === 4, colours.join(' | '))
      if (lang === 'ar') check(`${tag} — right to left`, (await page.locator('[data-fv-desk]').getAttribute('dir')) === 'rtl')
      await noSideways(page, width, `${lang} plan`)
      await noRawKeys(page, width, `${lang} plan`)
      await shot(page, `${width}-${lang}-plan`)

      await page.goto(`${BASE}/field-visits/area?by=section${amp}`)
      await page.waitForSelector('[data-fv-score-table="section"]')
      await page.waitForSelector('[data-fv-not-visited-store="P412"]')
      await noSideways(page, width, `${lang} area`)
      await noRawKeys(page, width, `${lang} area`)
      await shot(page, `${width}-${lang}-area`)

      await page.goto(`${BASE}/field-visits/store/P101${q}`)
      await page.waitForSelector('[data-fv-point="PT2"]')
      await page.waitForSelector('[data-fv-visit-row="V1"]')
      await page.locator('[data-fv-point-mark="PT2"]').click()
      await page.waitForSelector('[data-fv-done-form="PT2"]')
      await noSideways(page, width, `${lang} store`)
      await noRawKeys(page, width, `${lang} store`)
      await shot(page, `${width}-${lang}-store`)

      await page.goto(`${BASE}/field-visits/visits/V1${q}`)
      await page.waitForSelector('[data-fv-read-item="I2"]')
      await noSideways(page, width, `${lang} visit read`)
      await shot(page, `${width}-${lang}-visit`)

      await page.goto(`${BASE}/field-visits/checklist${q}`)
      await page.waitForSelector('[data-fv-cl-edit-item="I2"]')
      await page.locator('[data-fv-cl-edit-item="I2"]').click()
      await page.locator('[data-fv-item-editor="I2"] input[type="checkbox"]').first().check()
      await page.locator('[data-fv-item-editor="I2"] [data-fv-cl-save]').click()
      await page.waitForSelector('[data-fv-made="4"]')
      const made = await page.locator('[data-fv-made]').innerText()
      check(`${tag} checklist — the page says which version the change made`, /4/.test(made), made)
      check(`${tag} checklist — the version is marked in the list`, (await page.locator('[data-fv-version="4"] [data-fv-version-made]').count()) === 1)
      await noSideways(page, width, `${lang} checklist`)
      await noRawKeys(page, width, `${lang} checklist`)
      await shot(page, `${width}-${lang}-checklist`)

      check(`${tag} — no page error`, errors.length === 0, errors.slice(0, 3).join(' | '))
      await page.close()
    }
  }

  await browser.close()
  const failed = results.filter((r) => !r.pass)
  console.log(`\n${results.length - failed.length}/${results.length} passed`)
  process.exit(failed.length ? 1 : 0)
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
