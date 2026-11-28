// Store duty ▸ Calendar and Administration drive (oms 1005, BackOffice spec 4456).
//
// Drives the REAL app in Chromium against STUBS on the REAL envelope:
//   GET  Auth/Permissions                       → StoreDuty:03 (+ StoreDuty:02 for the duty administrator)
//   GET  StoreDutyWeb/Periods/Year?year         → two countries; a typed period and a computed-only one
//   POST StoreDutyWeb/Periods/SetDates          → { drafts: 12 }
//   GET  StoreDutyWeb/Proposals/Administration  → one stuck at the top, one a week old
//   GET/POST StoreDutyWeb/Chain                 → the seed chain; the post echoes the server's order
//
// It verifies, in EN/AR × light/dark:
//   1. Calendar: country sub-tabs, a year strip whose computed-only bar is dashed, bars placed by inset-inline-start;
//   2. Set dates on the computed period posts the typed dates;
//   3. Administration: the badge counts the stuck proposal; "Open store" switches to the Store tab with ?store=;
//   4. the chain: ticking Director on Normal posts only that kind, nearest first;
//   5. a duty viewer sees no Administration tab, never asks its door, and Set dates is disabled;
//   6. no raw keys and no page errors. Screenshots land in DRIVE_SHOTS (default: the OS temp dir).
//
//   1. run the app:  npx vite --port 5199 --strictPort
//   2. node tools/organisation-1005-drive.mjs        (DRIVE_PORT overrides 5199)
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { permissions } from './permissions-stub.mjs'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5199}`
const SHOTS = process.env.DRIVE_SHOTS || tmpdir()
const YEAR = new Date().getFullYear()

const envelope = (data, { status = 200, success = true, message = '', errorCode } = {}) => ({
  status,
  contentType: 'application/json',
  body: JSON.stringify({ statusCode: status, success, message, data, errors: errorCode ? [{ errorCode, errorMessage: message }] : [] }),
})

const period = (over) => ({
  kindId: 'k-ram', kindCode: 'RAMADAN', countryCode: 'KSA', nameEn: 'Ramadan', nameAr: 'رمضان', mustConfirm: true, year: YEAR,
  fromDate: null, toDate: null, hintFromDate: null, hintToDate: null, dashed: true, approved: 0, waiting: 0, notYet: 0, ...over,
})
const PERIODS = [
  period({ periodId: 'p-ram', fromDate: `${YEAR}-02-18T00:00:00`, toDate: `${YEAR}-03-19T00:00:00`, hintFromDate: `${YEAR}-02-18T00:00:00`,
    hintToDate: `${YEAR}-03-19T00:00:00`, dashed: false, approved: 40, waiting: 3, notYet: 7 }),
  period({ periodId: 'p-hajj', kindId: 'k-hajj', kindCode: 'HAJJ', nameEn: 'Hajj', nameAr: 'الحج', mustConfirm: false,
    hintFromDate: `${YEAR}-05-25T00:00:00`, hintToDate: `${YEAR}-06-02T00:00:00` }),
  period({ periodId: 'p-bh', kindId: 'k-bh', countryCode: 'BAHRAIN', hintFromDate: `${YEAR}-02-18`, hintToDate: `${YEAR}-03-19` }),
]
const listed = (over) => ({ proposalId: 'x', storeCode: 'P101', kindCode: 'NORMAL', fromDate: `${YEAR}-11-01T00:00:00`, toDate: '2999-12-31T00:00:00',
  proposedBy: 'Faisal Al-Harbi', note: 'Longer evenings', addedTime: `${YEAR}-11-01T09:00:00`, stepNo: 2, levelCode: 'DUTY_ADMIN',
  openedTime: `${YEAR}-11-10T09:00:00`, ...over })
const LISTS = { stuckAtTop: [listed({ proposalId: 's1' })], weekOld: [listed({ proposalId: 'w1', storeCode: 'P205', levelCode: 'OPS_SENIOR' })] }
const CHAIN = ['NORMAL', 'PERIOD', 'TEMPORARY'].map((kindCode) => ({ kindCode, levelCodes: ['OPS_SENIOR'], updatedBy: '', updatedTime: '' }))
const RANK = { OPS_SUPERVISOR: 0, OPS_SENIOR: 1, OPS_DISTRICT: 2, OPS_DIRECTOR: 3 }

const results = []
const check = (name, pass, detail = '') => {
  results.push({ name, pass })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail && !pass ? ' — ' + detail : ''}`)
}

// DRIVE_CHANNEL=msedge|chrome uses an installed browser when Playwright's own is not downloaded.
const browser = await chromium.launch(process.env.DRIVE_CHANNEL ? { channel: process.env.DRIVE_CHANNEL } : {})

async function open({ lang, dark, admin }) {
  const context = await browser.newContext({ viewport: { width: 1500, height: 1000 }, timezoneId: 'Asia/Riyadh' })
  const page = await context.newPage()
  page.setDefaultNavigationTimeout(120000)
  const errors = []
  const asked = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && !/status of [45]\d\d/.test(m.text()) && errors.push(m.text()))
  await page.addInitScript(({ lang, dark }) => {
    localStorage.setItem('oms.locale', lang)
    localStorage.setItem('oms.darkMode', String(dark))
  }, { lang, dark })
  await page.route('**/api/**', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    const p = url.pathname.replace(/^\/api\//, '')
    const body = req.postDataJSON?.() ?? null
    asked.push({ method: req.method(), p, params: Object.fromEntries(url.searchParams), body })
    if (p === 'Auth/Me') return route.fulfill(envelope({ authenticated: true, userId: 'dutyadmin', currentStoreCode: 'P001' }))
    if (p === 'Auth/Permissions')
      return route.fulfill(permissions(['StoreDuty:03', 'Organisation:03', ...(admin ? ['StoreDuty:02'] : [])]))
    if (p === 'StoreDutyWeb/Periods/Year') return route.fulfill(envelope(url.searchParams.get('year') === String(YEAR) ? PERIODS : []))
    if (p === 'StoreDutyWeb/Periods/SetDates') return route.fulfill(envelope({ periodId: body.periodId, drafts: 12, rostersMoved: 0, onSaveFailed: false }))
    if (p === 'StoreDutyWeb/Proposals/Administration') return route.fulfill(envelope(LISTS))
    if (p === 'StoreDutyWeb/Chain' && req.method() === 'POST') {
      const levelCodes = [...body.levelCodes].sort((a, b) => RANK[a] - RANK[b])
      return route.fulfill(envelope({ kindCode: body.kindCode, levelCodes, updatedBy: 'dutyadmin', updatedTime: `${YEAR}-11-28T10:00:00` }))
    }
    if (p === 'StoreDutyWeb/Chain') return route.fulfill(envelope(CHAIN))
    if (p === 'OrganisationWeb/Board') return route.fulfill(envelope({ positions: [], stores: [], readOnly: true }))
    return route.fulfill(envelope(null))
  })
  return { context, page, errors, asked }
}

const settle = (page) => page.waitForTimeout(500)
const noRawKeys = async (page) => !/store-duty:|\b(calendar|admin)\.[a-zA-Z]+\.?/.test(await page.locator('main').innerText())

for (const lang of ['en', 'ar']) {
  for (const dark of [false, true]) {
    const tag = `${lang}/${dark ? 'dark' : 'light'}`
    const { context, page, errors, asked } = await open({ lang, dark, admin: true })
    await page.goto(`${BASE}/organisation/store-duty?tab=calendar`)
    await page.locator('[data-duty-tab="calendar"]').waitFor()
    await page.locator('[data-year-strip]').waitFor()
    await settle(page)
    check(`${tag}: html dir follows the locale`, (await page.locator('html').getAttribute('dir')) === (lang === 'ar' ? 'rtl' : 'ltr'))
    check(`${tag}: country sub-tabs from the periods`, (await page.locator('[data-country]').count()) === 2)
    check(`${tag}: KSA's two periods are on the strip`, (await page.locator('[data-strip-line]').count()) === 2)
    check(`${tag}: the computed-only period is dashed`, (await page.locator('[data-strip-line="p-hajj"] [data-dashed]').count()) === 1)
    check(`${tag}: the typed period is solid`, (await page.locator('[data-strip-line="p-ram"] [data-dashed]').count()) === 0)
    const style = (await page.locator('[data-strip-line="p-ram"] span[style]').getAttribute('style')) ?? ''
    check(`${tag}: bars sit by inset-inline-start, never left`, /inset-inline-start/.test(style) && !/\bleft:/.test(style), style)
    await page.screenshot({ path: join(SHOTS, `organisation-1005-calendar-${lang}-${dark ? 'dark' : 'light'}.png`), fullPage: true })

    await page.locator('[data-period-row="p-hajj"] [data-period-action="set"]').click()
    await page.locator('[data-dates-dialog="set"]').waitFor()
    await page.locator('[data-dates-confirm]').click()
    await settle(page)
    const set = asked.find((a) => a.p === 'StoreDutyWeb/Periods/SetDates')
    check(`${tag}: Set dates posts the prefilled hint`, set?.body?.fromDate === `${YEAR}-05-25` && set?.body?.toDate === `${YEAR}-06-02`, JSON.stringify(set?.body))

    await page.locator('[data-tab="administration"]').click()
    await page.locator('[data-chain-settings]').waitFor()
    await settle(page)
    check(`${tag}: the badge counts the stuck proposal`, (await page.locator('[data-tab-badge="administration"]').innerText()).trim() === '1')
    check(`${tag}: both lists render`, (await page.locator('[data-admin-row]').count()) === 2)
    await page.screenshot({ path: join(SHOTS, `organisation-1005-admin-${lang}-${dark ? 'dark' : 'light'}.png`), fullPage: true })

    await page.locator('[data-chain-kind="NORMAL"] [data-chain-level="OPS_DIRECTOR"]').check()
    check(`${tag}: the order shows nearest first`,
      (await page.locator('[data-chain-kind="NORMAL"] [data-chain-order]').getAttribute('data-chain-order')) === 'OPS_SENIOR,OPS_DIRECTOR')
    await page.locator('[data-chain-save]').click()
    await settle(page)
    const posts = asked.filter((a) => a.p === 'StoreDutyWeb/Chain' && a.method === 'POST')
    check(`${tag}: only the changed kind is posted`, posts.length === 1 && JSON.stringify(posts[0].body) === JSON.stringify({ kindCode: 'NORMAL', levelCodes: ['OPS_SENIOR', 'OPS_DIRECTOR'] }),
      JSON.stringify(posts.map((x) => x.body)))
    check(`${tag}: no raw keys`, await noRawKeys(page))

    await page.locator('[data-open-store="P101"]').click()
    await settle(page)
    check(`${tag}: Open store switches to the store tab`, /store=P101/.test(page.url()) && !/tab=administration/.test(page.url()), page.url())
    check(`${tag}: no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
}

{
  const { context, page, asked } = await open({ lang: 'en', dark: false, admin: false })
  await page.goto(`${BASE}/organisation/store-duty?tab=administration`)
  await page.locator('[data-store-duty]').waitFor()
  await settle(page)
  check('viewer: no Administration tab', (await page.locator('[data-tab="administration"]').count()) === 0)
  await page.locator('[data-tab="calendar"]').click()
  await page.locator('[data-period-table]').waitFor()
  check('viewer: Set dates is disabled, not hidden', await page.locator('[data-period-action="set"]').first().isDisabled())
  check('viewer: the Administration door is never asked', !asked.some((a) => a.p === 'StoreDutyWeb/Proposals/Administration'))
  await context.close()
}

await browser.close()
const failed = results.filter((r) => !r.pass).length
console.log(`\n${results.length - failed}/${results.length} passed`)
process.exit(failed ? 1 : 0)
