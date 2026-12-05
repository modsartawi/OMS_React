// Open a line's top position drive (oms 1041, BackOffice spec 4456) — drives the REAL board page in Chromium against
// STUBBED `OrganisationWeb/*` envelopes. 🚩 NOTHING here is driven against a live SIS.Api.
//
// In English and Arabic (`oms.locale=ar`: RTL), light and dark:
//   editor, empty board: 1. "Open the top position…" is drawn; its dialog says the line top, names the seed, and asks
//                           `Positions/Preview` with OPS_DIRECTOR and no parent;
//   editor, OPX line:    2. "Open a top position…" opens OPX_REGIONAL with no parent; "Open position…" under the regional
//                           asks OPX_SENIOR under it; no seed note on a board that holds positions; the supervisor row has
//                           no open button;
//   viewer, empty board: 3. no "Open the top position…";
//   both:                no raw keys, no page errors. Screenshots of each dialog in %TEMP%.
//
//   1. npx vite --port 5199 --strictPort
//   2. DRIVE_PORT=5199 DRIVE_CHANNEL=msedge node tools/organisation-1041-drive.mjs
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { permissions } from './permissions-stub.mjs'

const require = createRequire(process.env.PLAYWRIGHT_REQUIRE || 'C:/Playground/frontend/package.json')
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5199}`
const RAW = /\b(dialog|openTop|tree|lines|actions)\.[a-zA-Z]+\.?[a-zA-Z]*\b/

const results = []
const check = (name, pass, detail = '') => {
  results.push({ name, pass })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail && !pass ? ' — ' + detail : ''}`)
}
const envelope = (data, { status = 200, success = true, message = '', errors = [] } = {}) => ({
  status,
  contentType: 'application/json',
  body: JSON.stringify({ statusCode: status, success, message, errors, data }),
})

const pos = (p) => ({ parentPositionId: null, nameAr: '', holder: null, vacant: false, acting: null, storeCount: 0, stores: [], deputies: [], yours: false, ...p })
const linePos = (p) => ({ parentPositionId: null, nameAr: '', holder: null, vacant: true, acting: null, attachments: [], reachCount: 0, ...p })
const OPS_HELD = [pos({ positionId: 'p-director', levelCode: 'OPS_DIRECTOR', levelRank: 1, nameEn: 'Operations', nameAr: 'العمليات' })]
const OPX = {
  lineCode: 'OPX',
  positions: [
    linePos({ positionId: 'x-reg', levelCode: 'OPX_REGIONAL', levelRank: 1, nameEn: 'Central', nameAr: 'الوسطى' }),
    linePos({ positionId: 'x-sen', parentPositionId: 'x-reg', levelCode: 'OPX_SENIOR', levelRank: 2, nameEn: 'Riyadh', nameAr: 'الرياض' }),
    linePos({ positionId: 'x-sup', parentPositionId: 'x-sen', levelCode: 'OPX_SUPERVISOR', levelRank: 3, nameEn: 'Olaya', nameAr: 'العليا' }),
  ],
}
const PREVIEW = { effectiveDate: '2026-11-28T00:00:00', planned: false, writtenOn: '2026-11-28T00:00:00', warnings: [], stores: [] }

const browser = await chromium.launch(process.env.DRIVE_CHANNEL ? { channel: process.env.DRIVE_CHANNEL } : {})

async function open({ dir, dark, readOnly, positions }) {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } })
  const page = await context.newPage()
  const errors = []
  const posts = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && !/status of [45]\d\d/.test(m.text()) && errors.push(m.text()))
  await page.addInitScript(({ dir, dark }) => {
    localStorage.setItem('oms.locale', dir === 'rtl' ? 'ar' : 'en')
    localStorage.setItem('oms.darkMode', String(dark))
  }, { dir, dark })
  await page.clock.setFixedTime(new Date('2026-11-28T10:00:00'))
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    const p = url.pathname.replace(/^\/api\//, '')
    if (route.request().method() === 'POST') posts.push({ p, body: route.request().postDataJSON() })
    if (p === 'Auth/Me') return route.fulfill(envelope({ authenticated: true, userId: 'msartawi', currentStoreCode: 'P001' }))
    if (p === 'Auth/Permissions') return route.fulfill(permissions(['Organisation:03', 'StoreDuty:03', ...(readOnly ? [] : ['Organisation:02'])]))
    if (p === 'OrganisationWeb/Board') return route.fulfill(envelope({ day: '2026-11-28T00:00:00', readOnly, positions }))
    if (p === 'OrganisationWeb/Lines') return route.fulfill(envelope({ day: '2026-11-28T00:00:00', lines: [OPX, { lineCode: 'PRO', positions: [] }], marks: [] }))
    if (p === 'OrganisationWeb/Unplaced') return route.fulfill(envelope({ count: 0, stores: [] }))
    if (p === 'OrganisationWeb/HolderHasLeft' || p === 'OrganisationWeb/SeatedWithoutLogin' || p === 'OrganisationWeb/Planned') return route.fulfill(envelope([]))
    if (p === 'OrganisationWeb/People') return route.fulfill(envelope([]))
    if (p.endsWith('/Preview')) return route.fulfill(envelope(PREVIEW))
    return route.fulfill(envelope(null))
  })
  return { context, page, errors, posts }
}

const lastPost = (posts, p) => [...posts].reverse().find((x) => x.p === p)
const shot = (page, name) => page.screenshot({ path: join(tmpdir(), `oms-1041-${name}.png`) })

async function fillAndPreview(page, posts) {
  const dialog = page.locator('[data-action-dialog="openIn"]')
  await dialog.locator('[data-name-en]').fill('Central')
  await dialog.locator('[data-name-ar]').fill('الوسطى')
  for (let i = 0; i < 40 && !lastPost(posts, 'OrganisationWeb/Positions/Preview'); i++) await page.waitForTimeout(150)
  return lastPost(posts, 'OrganisationWeb/Positions/Preview')
}

for (const dir of ['ltr', 'rtl']) {
  for (const dark of [false, true]) {
    const tag = `${dir}/${dark ? 'dark' : 'light'}`
    {
      const { context, page, errors, posts } = await open({ dir, dark, readOnly: false, positions: [] })
      await page.goto(`${BASE}/organisation/hierarchy`)
      const start = page.locator('[data-open-top="OPS"]')
      await start.waitFor({ timeout: 20000 })
      check(`${tag} 1. an editor sees Open the top position`, await start.isVisible())
      await start.click()
      const dialog = page.locator('[data-action-dialog="openIn"]')
      await dialog.waitFor({ timeout: 8000 })
      check(`${tag} 1. the dialog says the line top`, (await dialog.locator('[data-open-at-top="OPS"]').count()) === 1)
      check(`${tag} 1. the dialog names the seed`, (await dialog.locator('[data-open-seed-note]').count()) === 1)
      const pv = await fillAndPreview(page, posts)
      check(`${tag} 1. preview: OPS_DIRECTOR, no parent`, pv?.body?.levelCode === 'OPS_DIRECTOR' && pv?.body?.parentPositionId === null && pv?.body?.nameEn === 'Central', JSON.stringify(pv?.body))
      check(`${tag} 1. no raw keys`, !RAW.test(await page.locator('body').innerText()))
      await shot(page, `${dir}-${dark ? 'dark' : 'light'}-empty-top`)
      check(`${tag} 1. no page errors`, errors.length === 0, errors.join(' | '))
      await context.close()
    }
    {
      const { context, page, errors, posts } = await open({ dir, dark, readOnly: false, positions: OPS_HELD })
      await page.goto(`${BASE}/organisation/hierarchy?line=OPX`)
      await page.locator('[data-line-view="OPX"]').waitFor({ timeout: 20000 })
      check(`${tag} 2. the OPX supervisor has no open button`, (await page.locator('[data-line-open="x-sup"]').count()) === 0)
      check(`${tag} 2. no empty-tree start on a held board`, (await page.locator('[data-open-top="OPS"]').count()) === 0)
      await page.locator('[data-open-top="OPX"]').click()
      const top = await fillAndPreview(page, posts)
      check(`${tag} 2. OPX top: OPX_REGIONAL, no parent`, top?.body?.levelCode === 'OPX_REGIONAL' && top?.body?.parentPositionId === null, JSON.stringify(top?.body))
      check(`${tag} 2. no seed note on a held board`, (await page.locator('[data-open-seed-note]').count()) === 0)
      await shot(page, `${dir}-${dark ? 'dark' : 'light'}-opx-top`)
      await page.keyboard.press('Escape')
      await page.locator('[data-action-dialog="openIn"]').waitFor({ state: 'detached', timeout: 8000 })
      posts.length = 0
      await page.locator('[data-line-open="x-reg"]').click()
      const under = await fillAndPreview(page, posts)
      check(`${tag} 2. under the regional: OPX_SENIOR under x-reg`, under?.body?.levelCode === 'OPX_SENIOR' && under?.body?.parentPositionId === 'x-reg', JSON.stringify(under?.body))
      await shot(page, `${dir}-${dark ? 'dark' : 'light'}-opx-under`)
      check(`${tag} 2. no raw keys`, !RAW.test(await page.locator('body').innerText()))
      check(`${tag} 2. no page errors`, errors.length === 0, errors.join(' | '))
      await context.close()
    }
    {
      const { context, page, errors } = await open({ dir, dark, readOnly: true, positions: [] })
      await page.goto(`${BASE}/organisation/hierarchy`)
      await page.locator('[data-board-banner]').waitFor({ timeout: 20000 })
      check(`${tag} 3. a viewer gets no start button`, (await page.locator('[data-open-top="OPS"]').count()) === 0)
      check(`${tag} 3. no page errors`, errors.length === 0, errors.join(' | '))
      await context.close()
    }
  }
}

await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
