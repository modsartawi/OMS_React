// Organisation 1004 drive (BackOffice spec 4456) — drives the REAL Store duty page in Chromium against STUBBED
// `StoreDutyWeb/Proposals*` / `Periods/*` envelopes shaped from wire-duty §1 (BackOffice branch spec4456).
// 🚩 NOTHING here is driven against a live SIS.Api. Never point this at a real host.
//
// In en/ar × light/dark it walks:
//   1. Awaiting me: the badge, one line per proposal, only the changed days (closed / 24 hours worded), Reject needs a
//      note before it can be sent;
//   2. Missing: the period select, the counts, the tick only on a nothing-proposed row with a draft, "Open the draft"
//      → the Store tab with the propose button enabled;
//   3. Store: the waiting proposal drawn dashed with "waiting for …" built from fields (Arabic names under ar), the
//      preview toggle; the propose dialog opens on the PERIOD preset, ticks a whole patch, shows who it goes to, sends.
//
//   1. run the app:  npx vite --port 5199
//   2. node tools/organisation-1004-drive.mjs
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { permissions } from './permissions-stub.mjs'
// Playwright from the shared Playground install, else from this repo's node_modules (PLAYWRIGHT_FROM = a package.json).
const require = createRequire(process.env.PLAYWRIGHT_FROM || 'C:/Playground/frontend/package.json')
const { chromium } = require('playwright')

const OUT = process.env.DRIVE_OUT || join(tmpdir(), 'organisation-1004-drive')
const BASE = `http://localhost:${process.env.DRIVE_PORT || 5199}`
const results = []
const check = (name, pass, detail = '') => {
  results.push({ name, pass })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail && !pass ? ' — ' + detail : ''}`)
}
const envelope = (data, { status = 200, success = true, message = '', errorCode } = {}) => ({
  status,
  contentType: 'application/json',
  body: JSON.stringify({ statusCode: status, success, message, errors: errorCode ? [{ errorCode, errorMessage: message, internalErrorCode: '' }] : [], data }),
})

const step = {
  stepNo: 1, levelCode: 'OPS_SENIOR', levelNameEn: 'Senior', levelNameAr: 'المشرف الأول', stateCode: 'WAITING',
  positionId: 'POS-S1', positionNameEn: 'Riyadh North', personId: 'p1', personNameEn: 'Omar Saleh', personNameAr: 'عمر صالح',
  capacity: 'HOLDER', waitingForEn: 'waiting for Omar Saleh, Senior Riyadh North',
}
const st = (o, c, next = false) => ({ openMinute: o, closeMinute: c, closesNextDay: next, endMinute: c + (next ? 1440 : 0) })
const week = [1, 2, 3, 4, 5, 6, 7].map((dayNo) => ({ dayNo, open24: false, stretches: [st(540, 1320)] }))
const AWAITING = {
  count: 1,
  lines: [{
    proposalId: 'PR-1', storeCode: 'P101', kindCode: 'TEMPORARY', fromDate: '2026-12-10T00:00:00', toDate: '2026-12-20T00:00:00',
    reasonCode: 'STAFFING', proposedBy: 'amal', proposerNameEn: 'Amal Noor', note: 'Two pharmacists on leave', stepNo: 1,
    levelCode: 'OPS_SENIOR', openedTime: '2026-11-27T09:00:00', movesUpAt: '2026-12-01T00:00:00',
    changes: [
      { dayNo: 6, dayName: 'Friday', before: '13:00-23:00', after: 'closed' },
      { dayNo: 1, dayName: 'Sunday', before: '09:00-22:00', after: '24 hours' },
      { dayNo: 2, dayName: 'Monday', before: '09:00-22:00', after: '09:00-22:00' },
    ],
  }],
}
const WAITING = [{
  proposalId: 'PR-9', storeCode: 'P101', kindCode: 'NORMAL', fromDate: '2026-12-15T00:00:00', toDate: '2999-12-31T00:00:00',
  reasonCode: '', proposedBy: 'amal', note: '', addedTime: '2026-11-26T08:00:00', step, overlapsProposalIds: [], days: week,
}]
const PERIOD = {
  periodId: 'RAM27', kindId: 'K1', kindCode: 'RAMADAN', countryCode: 'SA', nameEn: 'Ramadan', nameAr: 'رمضان', mustConfirm: true,
  year: 2027, fromDate: '2027-02-08T00:00:00', toDate: '2027-03-09T00:00:00', hintFromDate: null, hintToDate: null, dashed: false,
  approved: 3, waiting: 1, notYet: 2,
}
const part = { partNo: 1, fromDate: '2027-02-08T00:00:00', toDate: '2027-03-09T00:00:00', sourceRosterId: 'R7', pharmacistsDay: 2, hoursPerPharmacistDay: 8, pharmacistsFriday: 1, hoursPerPharmacistFriday: 6, overlapHours: 0, weeklyOpenHours: 54.5, days: week }
const MISSING = [
  { storeCode: 'P102', status: 'WAITING', draft: null },
  { storeCode: 'P101', status: 'NOTHING_PROPOSED', draft: { periodId: 'RAM27', storeCode: 'P101', empty: false, parts: [part] } },
  { storeCode: 'P103', status: 'NOTHING_PROPOSED', draft: { periodId: 'RAM27', storeCode: 'P103', empty: true, parts: [] } },
]
const PATCHES = [{ positionId: 'PATCH-N', nameEn: 'Riyadh North 1', storeCodes: ['P101', 'P102', 'P103'] }]
const BOARD = {
  day: '2026-11-28', readOnly: true,
  positions: [{ positionId: 'PATCH-N', parentPositionId: null, levelCode: 'OPS_SUPERVISOR', levelRank: 4, nameEn: 'Riyadh North 1', nameAr: 'شمال الرياض 1', holder: null, vacant: true, acting: null, storeCount: 3, stores: ['P101', 'P102', 'P103'].map((storeCode) => ({ storeCode, nameEn: storeCode, closed: false, plannedMove: null, yours: true })), deputies: [], yours: true }],
}

// PW_CHANNEL=msedge (or chrome) uses an installed browser when Playwright's own is not downloaded.
const browser = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {})

async function open(lang, theme) {
  const context = await browser.newContext({ viewport: { width: 1500, height: 1000 } })
  const page = await context.newPage()
  const errors = []
  const sent = { propose: null, reject: 0 }
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.addInitScript(({ l, t }) => {
    localStorage.setItem('oms.locale', l)
    localStorage.setItem('oms.darkMode', String(t === 'dark'))
  }, { l: lang, t: theme })
  await page.route('**/api/**', async (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^\/api\//, '')
    if (p === 'Auth/Me') return route.fulfill(envelope({ authenticated: true, userId: 'amal', currentStoreCode: 'P001' }))
    if (p === 'Auth/Permissions') return route.fulfill(permissions(['StoreDuty:03', 'Organisation:03']))
    if (p === 'StoreDutyWeb/Proposals/AwaitingMe') return route.fulfill(envelope(AWAITING))
    if (p === 'StoreDutyWeb/Proposals/Waiting') return route.fulfill(envelope(WAITING))
    if (p === 'StoreDutyWeb/Proposals/MyPatches') return route.fulfill(envelope(PATCHES))
    if (p === 'StoreDutyWeb/Proposals/Route') return route.fulfill(envelope([{ storeCode: 'P101', proposerLevelCode: 'OPS_SUPERVISOR', steps: [step] }]))
    if (p === 'StoreDutyWeb/Proposals') {
      sent.propose = route.request().postDataJSON()
      return route.fulfill(envelope({ batchId: 'B1', proposals: [{ proposalId: 'PR-10', storeCode: 'P101', stateCode: 'WAITING', rosterId: '', steps: [step] }], warnings: [], onSaveFailed: false }))
    }
    if (p === 'StoreDutyWeb/Periods/Year') return route.fulfill(envelope(new URL(route.request().url()).searchParams.get('year') === '2027' ? [PERIOD] : []))
    if (p === 'StoreDutyWeb/Periods/Coming') return route.fulfill(envelope([PERIOD]))
    if (p === 'StoreDutyWeb/Periods/Missing') return route.fulfill(envelope(MISSING))
    if (p === 'OrganisationWeb/Board') return route.fulfill(envelope(BOARD))
    return route.fulfill(envelope([]))
  })
  return { context, page, errors, sent }
}

const strip = (s) => s.replace(/[\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim()

for (const lang of ['en', 'ar']) {
  for (const theme of ['light', 'dark']) {
    const tag = `${lang}/${theme}`
    const { context, page, errors, sent } = await open(lang, theme)

    // 1. Awaiting me
    await page.goto(`${BASE}/organisation/store-duty?tab=awaiting`)
    await page.locator('[data-awaiting-line="PR-1"]').waitFor({ timeout: 20000 })
    // `oms.locale` sets the direction at boot; the words switch through i18next, as the other Arabic drives do.
    if (lang === 'ar') await page.evaluate(async () => (await import('/src/core/i18n.ts')).default.changeLanguage('ar'))
    check(`${tag} 0. dir`, (await page.evaluate(() => document.documentElement.dir || 'ltr')) === (lang === 'ar' ? 'rtl' : 'ltr'))
    check(`${tag} 1. awaiting badge`, strip(await page.locator('[data-tab-badge="awaiting"]').innerText()) === '1')
    const days = await page.locator('[data-awaiting-day]').evaluateAll((els) => els.map((e) => e.getAttribute('data-awaiting-day')))
    check(`${tag} 1. only the changed days, Sunday first`, JSON.stringify(days) === JSON.stringify(['1', '6']), JSON.stringify(days))
    const after = strip(await page.locator('[data-awaiting-day="6"] [data-after]').innerText())
    check(`${tag} 1. "closed" is worded in the UI language`, after === (lang === 'ar' ? 'مغلق' : 'closed'), after)
    await page.locator('[data-reject="PR-1"]').click()
    check(`${tag} 1. reject is disabled until a note`, await page.locator('[data-reject-send]').isDisabled())
    await page.locator('[data-reject-note]').fill('Not this week')
    check(`${tag} 1. reject enabled with a note`, await page.locator('[data-reject-send]').isEnabled())
    await page.screenshot({ path: `${OUT}/organisation-1004-awaiting-${lang}-${theme}.png` }).catch(() => {})
    await page.keyboard.press('Escape')

    // 2. Missing
    await page.locator('[data-tab="missing"]').click()
    await page.locator('[data-missing-row="P101"]').waitFor({ timeout: 10000 })
    const order = await page.locator('[data-missing-row]').evaluateAll((els) => els.map((e) => e.getAttribute('data-missing-row')))
    check(`${tag} 2. nothing proposed first`, JSON.stringify(order) === JSON.stringify(['P101', 'P103', 'P102']), JSON.stringify(order))
    check(`${tag} 2. tick only where last year left hours`, (await page.locator('[data-missing-tick]').count()) === 1 && (await page.locator('[data-missing-tick="P101"]').count()) === 1)
    check(`${tag} 2. missing badge = nothing proposed`, strip(await page.locator('[data-tab-badge="missing"]').innerText()) === '2')
    await page.locator('[data-open-draft="P101"]').click()

    // 3. Store
    await page.locator('[data-waiting-proposal="PR-9"]').waitFor({ timeout: 10000 })
    check(`${tag} 3. open the draft switched to the store tab`, new URL(page.url()).searchParams.get('store') === 'P101')
    const line = strip(await page.locator('[data-waiting-proposal="PR-9"] [data-waiting-for]').innerText())
    check(`${tag} 3. "waiting for" from fields`, lang === 'ar' ? line.includes('عمر صالح') && line.includes('المشرف الأول') : line === 'waiting for Omar Saleh, Senior Riyadh North', line)
    await page.locator('[data-preview-toggle] input').check()
    check(`${tag} 3. preview toggle on`, await page.locator('[data-preview-toggle] input').isChecked())
    await page.locator('[data-propose="P101"]').click()
    await page.locator('[data-propose-dialog]').waitFor({ timeout: 5000 })
    check(`${tag} 3. preset to PERIOD`, (await page.locator('[data-propose-kind="PERIOD"]').getAttribute('aria-pressed')) === 'true')
    await page.locator('[data-tick-patch="PATCH-N"]').click()
    const ticked = await page.locator('[data-also-store]:checked').evaluateAll((els) => els.map((e) => e.getAttribute('data-also-store')))
    check(`${tag} 3. the patch ticks every other store`, JSON.stringify(ticked) === JSON.stringify(['P102', 'P103']), JSON.stringify(ticked))
    await page.locator('[data-propose-route]').waitFor({ timeout: 5000 })
    await page.screenshot({ path: `${OUT}/organisation-1004-propose-${lang}-${theme}.png` }).catch(() => {})
    await page.locator('[data-propose-send]').click()
    await page.locator('[data-propose-dialog]').waitFor({ state: 'detached', timeout: 5000 })
    check(`${tag} 3. sent a PERIOD proposal for P101 + the patch`, sent.propose?.kindCode === 'PERIOD' && sent.propose?.periodId === 'RAM27' && JSON.stringify(sent.propose?.alsoForStores) === '["P102","P103"]', JSON.stringify(sent.propose))
    check(`${tag} no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
}

await browser.close()
const failed = results.filter((r) => !r.pass).length
console.log(`\n${results.length - failed}/${results.length} passed`)
process.exit(failed ? 1 : 0)
