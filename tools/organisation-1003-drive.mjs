// Store duty, Store tab drive (oms 1003; BackOffice spec 4456).
//
// Drives the REAL app in Chromium against a STUB of the `StoreDutyWeb/*` doors and the board read (the BackOffice
// branch is not deployed; the HITL walk against a real host stays open on the ticket). Two users: a viewer
// (`StoreDuty:03`) and the duty administrator (`StoreDuty:02` too). Walked in EN/AR × light/dark; each walk asserts:
//   1. the store list groups the board's stores by patch, with "yours";
//   2. picking a store opens one page: header, rosters (status today), week editor, resulting hours, history;
//   3. the resulting-hours cells carry their roster colour (chart tokens) and kind letter;
//   4. the timeline places bars from the inline start, and the bar's box mirrors under Arabic;
//   5. the live checks: a fourth stretch / an overlap shows a problem line and blocks "Write directly…";
//   6. weekly hours update live;
//   7. the administrator sees "Write directly…"; the viewer does not; the note is required in the dialog;
//   8. a direct write posts the editor's week (closesNextDay flagged) and the note;
//   9. clicking a day lists that day's rosters; "History" opens the decision history;
//  10. no page errors;
//  11. 1004's slots: the waiting block sits outside the table; the preview draws a waiting proposal dashed, lettered W.
// Screenshots land in tools/.organisation-1003-shots.
//
//   1. run the app:  npx vite --port 5199 --strictPort
//   2. node tools/organisation-1003-drive.mjs
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { permissions } from './permissions-stub.mjs'
// The drives' usual Playwright home, else whatever this checkout resolves.
let require = createRequire('C:/Playground/frontend/package.json')
try {
  require.resolve('playwright')
} catch {
  require = createRequire(import.meta.url)
}
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5199}`
const SHOTS = 'tools/.organisation-1003-shots'
mkdirSync(SHOTS, { recursive: true })

const results = []
const check = (name, pass, detail = '') => {
  results.push({ name, pass: !!pass })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`)
}
const envelope = (data, status = 200) => ({
  status,
  contentType: 'application/json',
  body: JSON.stringify({ statusCode: status, success: status < 400, message: '', errors: null, serverTime: '2026-11-28 09:00:00', data }),
})

// ── Fixtures ─────────────────────────────────────────────────────────────────────────────────
const person = (id, en, ar) => ({ personId: id, employeeNumber: id, nameEn: en, nameAr: ar, email: '' })
const store = (storeCode, nameEn, yours = false) => ({ storeCode, nameEn, closed: false, plannedMove: null, yours })
const position = (positionId, levelCode, parentPositionId, nameEn, nameAr, holder, stores = [], yours = false) => ({
  positionId, parentPositionId, levelCode, levelRank: 1, nameEn, nameAr, holder, vacant: !holder,
  acting: holder ? null : person('E9', 'Omar Senior', 'عمر الأول'), storeCount: stores.length, stores, deputies: [], yours,
})
const BOARD = {
  day: '2026-11-28T00:00:00',
  readOnly: true,
  positions: [
    position('SEN', 'OPS_SENIOR', null, 'Riyadh Senior', 'كبير الرياض', person('E9', 'Omar Senior', 'عمر الأول')),
    position('PA', 'OPS_SUPERVISOR', 'SEN', 'Patch North', 'منطقة الشمال', person('E1', 'Sara Supervisor', 'سارة المشرفة'), [store('P101', 'Olaya Pharmacy', true), store('P102', 'Malqa Pharmacy', true)], true),
    position('PB', 'OPS_SUPERVISOR', 'SEN', 'Patch South', 'منطقة الجنوب', null, [store('P201', 'Suwaidi Pharmacy')]),
  ],
}
const st = (o, c, n = false) => {
  const m = (v) => +v.slice(0, 2) * 60 + +v.slice(3)
  return { openMinute: m(o), closeMinute: m(c), closesNextDay: n, endMinute: m(c) + (n ? 1440 : 0) }
}
const HOURS = {
  rosterId: 'R-N', storeCode: 'P101', kindCode: 'NORMAL', fromDate: '2026-01-01T00:00:00', toDate: '2999-12-31T00:00:00', sourceCode: 'SEED',
  pharmacistsDay: 2, hoursPerPharmacistDay: 8, pharmacistsFriday: 1, hoursPerPharmacistFriday: 6, overlapHours: 0, weeklyOpenHours: 77,
  days: [1, 2, 3, 4, 5].map((dayNo) => ({ dayNo, open24: false, stretches: [st('09:00', '13:00'), st('16:00', '23:00')] }))
    .concat([{ dayNo: 6, open24: false, stretches: [st('16:00', '02:00', true)] }, { dayNo: 7, open24: false, stretches: [st('10:00', '23:00')] }]),
}
const row = (rosterId, kindCode, fromDate, toDate, status, extra = {}) => ({
  rosterId, kindCode, fromDate: `${fromDate}T00:00:00`, toDate: `${toDate}T00:00:00`, openEnd: toDate === '2999-12-31', voided: false,
  reasonCode: '', reasonNote: '', sourceCode: 'SEED', pharmacistsDay: 2, hoursPerPharmacistDay: 8, pharmacistsFriday: 1,
  hoursPerPharmacistFriday: 6, overlapHours: 0, weeklyOpenHours: 77, status, applies: false, ...extra,
})
const ROSTERS = [
  row('R-T', 'TEMPORARY', '2026-12-01', '2026-12-05', 'PLANNED', { reasonCode: 'STAFFING', reasonNote: 'Two pharmacists on leave', sourceCode: 'PROPOSAL' }),
  row('R-N', 'NORMAL', '2026-01-01', '2999-12-31', 'APPLIES_TODAY'),
]
function calendar(from) {
  const start = new Date(`${from ?? '2026-11-28'}T00:00:00`)
  start.setDate(start.getDate() - start.getDay())
  const weeks = []
  for (let w = 0; w < 6; w++) {
    const days = []
    for (let d = 0; d < 7; d++) {
      const date = new Date(start)
      date.setDate(start.getDate() + w * 7 + d)
      const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
      const temp = iso >= '2026-12-01' && iso <= '2026-12-05'
      const src = HOURS.days.find((x) => x.dayNo === d + 1)
      days.push({ date: `${iso}T00:00:00`, dayNo: d + 1, rosterId: temp ? 'R-T' : 'R-N', kindCode: temp ? 'TEMPORARY' : 'NORMAL', colour: temp ? 1 : 0,
        open24: temp ? false : src.open24, stretches: temp ? [st('10:00', '18:00')] : src.stretches })
    }
    weeks.push({ sunday: days[0].date, days })
  }
  return { storeCode: 'P101', weeks, rosters: [
    { rosterId: 'R-N', kindCode: 'NORMAL', sourceCode: 'SEED', fromDate: '2026-01-01T00:00:00', toDate: '2999-12-31T00:00:00', colour: 0 },
    { rosterId: 'R-T', kindCode: 'TEMPORARY', sourceCode: 'PROPOSAL', fromDate: '2026-12-01T00:00:00', toDate: '2026-12-05T00:00:00', colour: 1 },
  ] }
}
const WAITING = [{ proposalId: 'PROP1', storeCode: 'P101', kindCode: 'TEMPORARY', fromDate: '2026-12-08T00:00:00', toDate: '2026-12-10T00:00:00',
  reasonCode: 'STAFFING', proposedBy: 'Sara Supervisor', note: '', addedTime: '2026-11-27T10:00:00', step: null, overlapsProposalIds: [],
  days: [1, 2, 3, 4, 5, 6, 7].map((dayNo) => ({ dayNo, open24: false, stretches: [st('12:00', '20:00')] })) }]
const HISTORY = { rosterId: 'R-N', storeCode: 'P101', kindCode: 'NORMAL', sourceCode: 'SEED', headOfficeNote: '', proposalId: '', approvedBy: '',
  approvedTime: '', endedBy: '', endedTime: '', entries: [{ actionCode: 'WRITE', proposalId: '', author: 'Duty Admin', levelCode: 'DUTY_ADMIN', capacity: 'HEAD_OFFICE', note: 'Seeded from StoreDuty', loggedTime: '2026-01-01T08:00:00' }] }

async function open(browser, { dir, dark, admin }) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  const page = await context.newPage()
  const errors = []
  const posts = {}
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && !/status of 4\d\d/.test(m.text()) && errors.push(m.text()))
  await page.addInitScript(({ dir, dark }) => {
    localStorage.setItem('oms.locale', dir === 'rtl' ? 'ar' : 'en')
    localStorage.setItem('oms.darkMode', String(dark))
    localStorage.setItem('oms.railExpanded', 'true')
  }, { dir, dark })
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    const p = url.pathname.split('/api/')[1]
    const q = (k) => url.searchParams.get(k)
    if (route.request().method() === 'POST') posts[p] = JSON.parse(route.request().postData() || '{}')
    if (p === 'Auth/Me') return route.fulfill(envelope({ authenticated: true, userId: admin ? 'dutyadmin' : 'viewer', currentStoreCode: 'P101' }))
    if (p === 'Auth/Permissions') return route.fulfill(permissions(['Organisation:03', 'StoreDuty:03', ...(admin ? ['StoreDuty:02'] : [])]))
    if (p === 'OrganisationWeb/Board') return route.fulfill(envelope(BOARD))
    if (p === 'StoreDutyWeb/Hours') return route.fulfill(envelope(q('day') === '2026-12-01' ? { ...HOURS, rosterId: 'R-T', kindCode: 'TEMPORARY' } : HOURS))
    if (p === 'StoreDutyWeb/Rosters') return route.fulfill(envelope(ROSTERS))
    if (p === 'StoreDutyWeb/Calendar') return route.fulfill(envelope(calendar(q('from'))))
    if (p === 'StoreDutyWeb/Day') return route.fulfill(envelope([{ ...ROSTERS[1], applies: true }]))
    if (p === 'StoreDutyWeb/History') return route.fulfill(envelope(HISTORY))
    if (p === 'StoreDutyWeb/Periods/Coming') return route.fulfill(envelope([{ periodId: 'PER1', kindId: 'K1', kindCode: 'RAMADAN', countryCode: 'SA', nameEn: 'Ramadan', nameAr: 'رمضان', mustConfirm: true, year: 2027, fromDate: '2027-02-08T00:00:00', toDate: '2027-03-09T00:00:00', hintFromDate: null, hintToDate: null, dashed: false, approved: 0, waiting: 0, notYet: 0 }]))
    if (p === 'StoreDutyWeb/Proposals/Waiting') return route.fulfill(envelope(WAITING))
    if (p === 'StoreDutyWeb/Rosters/Direct') return route.fulfill(envelope({ rosterId: 'R-NEW', storeCode: 'P101', onSaveFailed: false }))
    return route.fulfill(envelope(null))
  })
  return { context, page, errors, posts }
}

async function walk(browser, { dir, dark }) {
  const tag = `${dir}-${dark ? 'dark' : 'light'}`
  const { context, page, errors, posts } = await open(browser, { dir, dark, admin: true })
  await page.goto(`${BASE}/organisation/store-duty`)
  await page.waitForSelector('[data-store-list]')
  await page.waitForSelector('[data-store-row="P101"]')
  const patches = await page.locator('[data-patch]').evaluateAll((els) => els.map((e) => e.getAttribute('data-patch')))
  check(`${tag} 1 store list grouped by patch`, patches.join() === 'PA,PB', patches.join())
  check(`${tag} 1 "yours" on the patch's stores`, (await page.locator('[data-store-row="P101"]').textContent()).length > 0 && (await page.locator('[data-store-row="P101"] .bg-post-050').count()) === 1)

  await page.click('[data-store-row="P101"]')
  await page.waitForSelector('[data-store-page="P101"] [data-week-editor]')
  await page.waitForSelector('[data-calendar] [data-day]')
  check(`${tag} 2 one page: header, rosters, week, hours, history`,
    (await page.locator('[data-store-header="P101"]').count()) === 1 && (await page.locator('[data-roster]').count()) === 2 &&
    (await page.locator('[data-resulting-hours]').count()) === 1 && (await page.locator('[data-history]').count()) === 1)
  check(`${tag} 2 url carries the store`, page.url().includes('store=P101'))

  const temp = await page.locator('[data-day="2026-12-02"]').getAttribute('data-colour')
  const normal = await page.locator('[data-day="2026-11-29"]').getAttribute('data-colour')
  const letter = (await page.locator('[data-day="2026-12-02"] [data-letter]').textContent()).trim()
  check(`${tag} 3 cells coloured by roster`, normal === 'var(--chart-1)' && temp === 'var(--chart-2)', `${normal} / ${temp}`)
  check(`${tag} 3 kind letter`, letter === 'T', letter)

  // 4: the first Sunday bar (09:00) starts 30% along the track, from the inline start.
  const geo = await page.locator('[data-day-row="1"] [data-bar]').first().evaluate((bar) => {
    const track = bar.closest('[data-track]').getBoundingClientRect()
    const b = bar.getBoundingClientRect()
    return { style: bar.getAttribute('style'), fromLeft: (b.left - track.left) / track.width, fromRight: (track.right - b.right) / track.width }
  })
  const mirrored = dir === 'rtl' ? Math.abs(geo.fromRight - 0.3) < 0.01 : Math.abs(geo.fromLeft - 0.3) < 0.01
  check(`${tag} 4 bar placed from the inline start`, /inset-inline-start/.test(geo.style) && !/\bleft:/.test(geo.style) && mirrored, JSON.stringify(geo))
  check(`${tag} 4 Friday's overnight bar is striped`, (await page.locator('[data-day-row="6"] [data-bar="overnight"]').count()) === 1)

  check(`${tag} 5 checks pass on the roster in force`, (await page.locator('[data-week-checks] [data-problem]').count()) === 0)
  const before = await page.locator('[data-weekly-hours]').textContent()
  // Add an overlapping third stretch to Sunday through Custom…
  await page.click('[data-day-tile="1"]')
  await page.click('[data-custom]')
  await page.locator('[data-custom-entry] button').last().click()
  const after = await page.locator('[data-weekly-hours]').textContent()
  check(`${tag} 6 weekly hours update live`, before !== after, `${before} → ${after}`)
  const problems = await page.locator('[data-week-checks] [data-problem]').evaluateAll((els) => els.map((e) => e.getAttribute('data-problem')))
  check(`${tag} 5 an overlap shows a problem and blocks the write`, problems.includes('DutyStretchesOverlap') && (await page.locator('[data-write-direct]').isDisabled()), problems.join())
  await page.screenshot({ path: `${SHOTS}/${tag}-problem.png`, fullPage: true })
  await page.click('[data-reset]')
  check(`${tag} 5 reset clears the problem`, (await page.locator('[data-week-checks] [data-problem]').count()) === 0)

  // 7–8: the administrator writes directly; the note is required.
  await page.click('[data-write-direct]')
  await page.waitForSelector('[data-direct-write]')
  check(`${tag} 7 the note is required`, await page.locator('[data-write-confirm]').isDisabled())
  await page.fill('[data-write-note]', 'Opening hours agreed with the landlord')
  await page.screenshot({ path: `${SHOTS}/${tag}-write.png` })
  await page.click('[data-write-confirm]')
  await page.waitForFunction(() => !document.querySelector('[data-direct-write]'))
  const body = posts['StoreDutyWeb/Rosters/Direct']
  const fri = body?.days?.find((d) => d.dayNo === 6)
  check(`${tag} 8 the write posts the week, overnight flagged, and the note`, body?.note === 'Opening hours agreed with the landlord' && body?.kindCode === 'NORMAL' && body?.toDate === null && fri?.stretches?.[0]?.closesNextDay === true && body?.days?.length === 7, JSON.stringify(fri))

  // 1004's slots: the waiting block sits outside the rosters table; the preview draws the proposal dashed, lettered W.
  await page.waitForSelector('[data-waiting-rows="P101"]')
  check(`${tag} 11 waiting proposals sit beside the table, not in it`, (await page.locator('[data-rosters] table [data-waiting-rows]').count()) === 0)
  await page.locator('[data-preview-toggle="P101"] input').check()
  await page.waitForSelector('[data-day="2026-12-08"][data-colour="var(--chart-3)"]')
  const w = await page.locator('[data-day="2026-12-08"]').evaluate((el) => ({ letter: el.querySelector('[data-letter]').textContent.trim(), dashed: el.className.includes('border-dashed') }))
  check(`${tag} 11 preview: the waiting proposal is dashed and lettered W`, w.letter === 'W' && w.dashed && (await page.locator('[data-legend-waiting]').count()) === 1, JSON.stringify(w))
  await page.locator('[data-preview-toggle="P101"] input').uncheck()

  // 9: a day's rosters, and a roster's history.
  await page.click('[data-day="2026-11-29"]')
  await page.waitForSelector('[data-day-rosters="2026-11-29"] tbody tr')
  check(`${tag} 9 a clicked day lists its rosters`, (await page.locator('[data-day-rosters="2026-11-29"] tbody tr').count()) === 1)
  await page.locator('[data-roster="R-N"] button').first().click()
  await page.waitForSelector('[data-history="R-N"] tbody tr')
  check(`${tag} 9 the decision history opens`, (await page.locator('[data-history="R-N"] tbody tr').count()) === 1)
  await page.screenshot({ path: `${SHOTS}/${tag}-page.png`, fullPage: true })
  check(`${tag} 10 no page errors`, errors.length === 0, errors.join(' | '))
  await context.close()

  // 7: the viewer gets no direct write.
  const viewer = await open(browser, { dir, dark, admin: false })
  await viewer.page.goto(`${BASE}/organisation/store-duty?store=P101`)
  await viewer.page.waitForSelector('[data-week-editor]')
  check(`${tag} 7 the viewer has no "Write directly…" nor "End…"`, (await viewer.page.locator('[data-write-direct]').count()) === 0 && (await viewer.page.locator('[data-end]').count()) === 0)
  check(`${tag} 10 viewer: no page errors`, viewer.errors.length === 0, viewer.errors.join(' | '))
  await viewer.context.close()
}

// DRIVE_CHANNEL=chrome (or msedge) uses an installed browser when Playwright's own is not downloaded.
const browser = await chromium.launch(process.env.DRIVE_CHANNEL ? { channel: process.env.DRIVE_CHANNEL } : {})
try {
  for (const dir of ['ltr', 'rtl']) for (const dark of [false, true]) await walk(browser, { dir, dark })
} finally {
  await browser.close()
}
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
