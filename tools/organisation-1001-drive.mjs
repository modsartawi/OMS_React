// Hierarchy board drive (oms 1001, BackOffice spec 4456) — drives the REAL board page in Chromium against STUBBED
// `OrganisationWeb/*` envelopes shaped from wire-organisation §1 (BackOffice spec4456). 🚩 NOTHING here is driven
// against a live SIS.Api. Never point this at a real host.
//
// It verifies, in English and Arabic (`oms.locale=ar`: the page is RTL; the app's i18n `lng` stays `en` until Arabic
// is switched on app-wide, so the words read English under RTL — the AR strings are proved by the vitest key tests),
// light and dark:
//   1. the tree draws every position with its store count, the vacant patch with its acting person, a deputy pill and
//      the line mark; the cards of the default (vacant, so first) patch; focusing Olaya shows its cards and "move planned";
//   2. under Arabic the tree's rows indent from the right (the patch row starts further from the right edge);
//   3. the editor sees five side tabs with counts; a manager (readOnly) sees two, the read-only banner, the "yours"
//      mark, and the position bar's actions present and disabled — except Deputy cover on a position that is theirs;
//   4. the search drop-down groups stores / people / positions, and picking a store focuses its patch and opens the
//      store sheet with place, class (from the log), today's hours and the duty link;
//   5. History opens the change log for the position; Reverse is shown disabled;
//   6. the OPX line switch shows the line view;
//   7. no raw keys; no page errors.
//
//   1. run the app:  npx vite --port 5199 --strictPort
//   2. DRIVE_PORT=5199 node tools/organisation-1001-drive.mjs
import { createRequire } from 'node:module'
import { permissions } from './permissions-stub.mjs'
// Playwright lives outside the repo on the usual box; PLAYWRIGHT_REQUIRE points at another package.json that has it.
const require = createRequire(process.env.PLAYWRIGHT_REQUIRE || 'C:/Playground/frontend/package.json')
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5199}`
const SHOTS = process.env.DRIVE_SHOTS || ''
const RAW = /\b(tree|cards|panel|actions|sheet|search|log|lines|banner|toolbar)\.[a-zA-Z]+\b/

const results = []
const check = (name, pass, detail = '') => {
  results.push({ name, pass })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail && !pass ? ' — ' + detail : ''}`)
}

const envelope = (data, { status = 200, success = true, message = '' } = {}) => ({
  status,
  contentType: 'application/json',
  body: JSON.stringify({ statusCode: status, success, message, errors: [], data }),
})

const person = (id, nameEn, nameAr) => ({ personId: id, employeeNumber: `E${id}`, nameEn, nameAr, email: '' })
const store = (storeCode, nameEn, over = {}) => ({ storeCode, nameEn, closed: false, plannedMove: null, yours: false, ...over })
const pos = (p) => ({ parentPositionId: null, nameAr: '', holder: null, vacant: false, acting: null, storeCount: 0, stores: [], deputies: [], yours: false, ...p })

const director = person('1', 'Omar Haddad', 'عمر حداد')
const senior = person('2', 'Lina Saleh', 'لينا صالح')
const huda = person('4', 'Huda Karim', 'هدى كريم')
const sami = person('3', 'Sami Nasser', 'سامي ناصر')

const board = (readOnly) => ({
  day: '2026-11-28T00:00:00',
  readOnly,
  positions: [
    pos({ positionId: 'p-director', levelCode: 'OPS_DIRECTOR', levelRank: 1, nameEn: 'Operations', nameAr: 'العمليات', holder: director, storeCount: 3 }),
    pos({ positionId: 'p-district', parentPositionId: 'p-director', levelCode: 'OPS_DISTRICT', levelRank: 2, nameEn: 'Riyadh', nameAr: 'الرياض', holder: director, storeCount: 3 }),
    pos({ positionId: 'p-senior', parentPositionId: 'p-district', levelCode: 'OPS_SENIOR', levelRank: 3, nameEn: 'Riyadh East', nameAr: 'شرق الرياض', holder: senior, storeCount: 3, yours: readOnly }),
    pos({
      positionId: 'p-olaya', parentPositionId: 'p-senior', levelCode: 'OPS_SUPERVISOR', levelRank: 4, nameEn: 'Olaya', nameAr: 'العليا', holder: huda, storeCount: 2, yours: readOnly,
      stores: [store('P101', 'Olaya Main', { yours: readOnly }), store('P102', 'Olaya North', { yours: readOnly, plannedMove: { effectiveDate: '2026-12-01T00:00:00', toPatchPositionId: 'p-malaz', changeSetId: 'cs9' } })],
      deputies: [{ coverId: 'c1', deputy: sami, allStores: false, storeCodes: ['P101'], fromDate: '2026-11-20T00:00:00', toDate: '2026-12-10T00:00:00' }],
    }),
    pos({ positionId: 'p-malaz', parentPositionId: 'p-senior', levelCode: 'OPS_SUPERVISOR', levelRank: 4, nameEn: 'Malaz', nameAr: 'الملز', vacant: true, acting: senior, storeCount: 1, stores: [store('P201', 'Malaz Gate')] }),
  ],
})

const LINES = {
  day: '2026-11-28T00:00:00',
  lines: [
    { lineCode: 'OPX', positions: [{ positionId: 'x1', parentPositionId: null, levelCode: 'OPX', levelRank: 1, nameEn: 'OPX Central', nameAr: 'أو بي إكس الوسطى', holder: sami, vacant: false, acting: null, reachCount: 2,
      attachments: [{ attachmentId: 'a1', opsPositionId: 'p-olaya', opsPositionNameEn: 'Olaya', storeCode: '', fromDate: '2026-01-01', toDate: '2999-12-31' }] }] },
    { lineCode: 'PRO', positions: [] },
  ],
  marks: [{ opsPositionId: 'p-olaya', lineCode: 'OPX', positionId: 'x1', positionNameEn: 'OPX Central' }],
}

const LOG = [
  { changeLogLineId: 'l2', changeSetId: 'cs2-aaaaaaaa', author: 'hq.editor', enteredAt: '2026-06-01T09:00:00', effectiveDate: '2026-06-01T00:00:00', kind: 'SET_STORE_CLASS', subject: 'P101', fromValue: 'B', toValue: 'A', reasonCode: 'CORRECTION', note: 'ملاحظة', relatedChangeSetId: '' },
  { changeLogLineId: 'l1', changeSetId: 'cs1-bbbbbbbb', author: 'seed', enteredAt: '2026-01-01T00:00:00', effectiveDate: '2026-01-01T00:00:00', kind: 'SEED', subject: 'P101', fromValue: '', toValue: 'p-olaya', reasonCode: '', note: '', relatedChangeSetId: '' },
]

const HOURS = { storeCode: 'P101', kindCode: 'NORMAL', weeklyOpenHours: 98, days: [{ dayNo: 7, open24: false, stretches: [{ openMinute: 540, closeMinute: 120, closesNextDay: true }] }] }

// DRIVE_CHANNEL=msedge (or chrome) uses an installed browser where Playwright's own Chromium is not downloaded.
const browser = await chromium.launch(process.env.DRIVE_CHANNEL ? { channel: process.env.DRIVE_CHANNEL } : {})

async function open({ dir, dark, readOnly }) {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } })
  const page = await context.newPage()
  const errors = []
  const calls = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && !/status of [45]\d\d/.test(m.text()) && errors.push(m.text()))
  await page.addInitScript(({ dir, dark }) => {
    localStorage.setItem('oms.locale', dir === 'rtl' ? 'ar' : 'en')
    localStorage.setItem('oms.darkMode', String(dark))
    localStorage.setItem('oms.railExpanded', 'true')
  }, { dir, dark })
  await page.clock.setFixedTime(new Date('2026-11-28T10:00:00'))
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    const p = url.pathname.replace(/^\/api\//, '')
    calls.push(p + url.search)
    if (p === 'Auth/Me') return route.fulfill(envelope({ authenticated: true, userId: 'msartawi', currentStoreCode: 'P001' }))
    if (p === 'Auth/Permissions') return route.fulfill(permissions(['Organisation:03', 'StoreDuty:03', ...(readOnly ? [] : ['Organisation:02'])]))
    if (p === 'OrganisationWeb/Board') return route.fulfill(envelope(board(readOnly)))
    if (p === 'OrganisationWeb/Lines') return route.fulfill(envelope(LINES))
    if (p === 'OrganisationWeb/Unplaced') return route.fulfill(envelope({ count: 1, stores: [store('P900', 'New Store Yarmouk')] }))
    if (p === 'OrganisationWeb/HolderHasLeft') return route.fulfill(envelope([{ personId: '7', employeeNumber: 'E7', nameEn: 'Fahad Omar', nameAr: 'فهد عمر', positionId: 'p-x', positionNameEn: 'Qassim', holdsBy: 'SEAT', disabledAt: '2026-11-10T00:00:00' }]))
    if (p === 'OrganisationWeb/SeatedWithoutLogin') return route.fulfill(envelope([]))
    if (p === 'OrganisationWeb/Planned') return route.fulfill(envelope([{ changeSetId: 'cs9', author: 'hq', enteredAt: '2026-11-25T10:00:00', effectiveDate: '2026-12-01T00:00:00', kind: 'MOVE_STORE', subjects: ['P102'], reasonCode: 'REORG', note: '' }]))
    if (p === 'OrganisationWeb/People') return route.fulfill(envelope([{ personId: '4', employeeNumber: 'E4', nameEn: 'Huda Karim', nameAr: 'هدى كريم', jobTitle: 'Supervisor', seatPositionId: 'p-olaya', seatPositionNameEn: 'Olaya' }]))
    if (p === 'OrganisationWeb/Search')
      return route.fulfill(envelope({ stores: [store('P101', 'Olaya Main')], people: [{ personId: '4', employeeNumber: 'E4', nameEn: 'Huda Karim', nameAr: 'هدى كريم', jobTitle: 'Supervisor', seatPositionId: 'p-olaya', seatPositionNameEn: 'Olaya' }], positions: [board(readOnly).positions[3]] }))
    if (p === 'OrganisationWeb/ChangeLog') return route.fulfill(envelope(LOG))
    if (p === 'StoreDutyWeb/Hours') return route.fulfill(envelope(HOURS))
    return route.fulfill(envelope(null))
  })
  return { context, page, errors, calls }
}

const clean = (s) => s.replace(/[\u2066-\u2069]/g, '')

for (const dir of ['ltr', 'rtl']) {
  for (const dark of [false, true]) {
    const tag = `${dir}/${dark ? 'dark' : 'light'}`
    // Editor
    {
      const { context, page, errors, calls } = await open({ dir, dark, readOnly: false })
      await page.goto(`${BASE}/organisation/hierarchy`)
      await page.locator('[data-board-tree]').waitFor({ timeout: 20000 }).catch(async (e) => {
        console.log('DEBUG', errors.join(' | '), clean(await page.locator('body').innerText()).slice(0, 800))
        throw e
      })
      check(`${tag} theme applied`, (await page.evaluate(() => document.documentElement.classList.contains('dark'))) === dark)
      check(`${tag} 1. five positions in the tree`, (await page.locator('[data-board-tree] [data-node]').count()) === 5)
      check(`${tag} 1. the vacant patch shows who acts`, (await page.locator('[data-board-tree] [data-acting="p-malaz"]').count()) === 1 && (await page.locator('[data-board-tree] [data-vacant="p-malaz"]').count()) === 1)
      check(`${tag} 1. a deputy pill and the OPX mark on Olaya`, (await page.locator('[data-node="p-olaya"] [data-deputy="c1"]').count()) === 1 && (await page.locator('[data-node="p-olaya"] [data-line-mark="OPX"]').count()) === 1)
      check(`${tag} 1. default focus is a patch (Malaz) with its card`, (await page.locator('[data-position-bar="p-malaz"]').count()) === 1 && (await page.locator('[data-card="P201"]').count()) === 1)
      await page.locator('[data-focus="p-olaya"]').click()
      await page.locator('[data-card="P102"]').waitFor({ timeout: 5000 })
      check(`${tag} 1. focusing Olaya writes ?focus= and shows "move planned"`, page.url().includes('focus=p-olaya') && /Move planned|نقل مخطط/.test(await page.locator('[data-card="P102"]').innerText()))
      // 2. RTL indent: the patch row starts further from the inline-start edge than the director's.
      const edge = async (id) => page.locator(`[data-node="${id}"]`).evaluate((el, rtl) => { const r = el.getBoundingClientRect(); return rtl ? window.innerWidth - r.right : r.left }, dir === 'rtl')
      const [top, patch] = [await edge('p-director'), await edge('p-olaya')]
      check(`${tag} 2. the tree indents from the ${dir === 'rtl' ? 'right' : 'left'}`, patch - top >= 40, `${top} → ${patch}`)
      check(`${tag} 3. editor: five side tabs`, (await page.locator('[data-side-tab]').count()) === 5)
      await page.locator('[data-side-badge="unplaced"]').waitFor({ timeout: 5000 })
      check(`${tag} 3. Unplaced shows its count`, clean(await page.locator('[data-side-badge="unplaced"]').innerText()).trim() === '1')
      check(`${tag} 3. editor: no read-only banner`, (await page.locator('[data-board-banner]').count()) === 0)
      // 4. search
      await page.locator('[data-board-search-input]').fill('ola')
      await page.locator('[data-board-search-results] [data-search-group]').first().waitFor({ timeout: 5000 })
      const groups = await page.locator('[data-search-group]').evaluateAll((els) => els.map((e) => e.getAttribute('data-search-group')))
      check(`${tag} 4. search groups stores / people / positions`, JSON.stringify(groups) === JSON.stringify(['stores', 'people', 'positions']), JSON.stringify(groups))
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/1001-${dir}-${dark ? 'dark' : 'light'}-search.png` })
      await page.locator('[data-search-item="store:P101"]').click()
      await page.locator('[data-store-sheet="P101"]').waitFor({ timeout: 5000 })
      check(`${tag} 4. picking a store focuses its patch`, page.url().includes('focus=p-olaya'))
      await page.locator('[data-sheet-hours="open"]').waitFor({ timeout: 5000 })
      const sheet = clean(await page.locator('[data-store-sheet="P101"]').innerText())
      check(`${tag} 4. the sheet: place, class A, today's hours, duty link`,
        (sheet.includes('Olaya') || sheet.includes('العليا')) && /\bA\b/.test(sheet) && sheet.includes('09:00–02:00') &&
        (await page.locator('[data-sheet-duty-link]').getAttribute('href')) === '/organisation/store-duty?store=P101', sheet.slice(0, 300))
      check(`${tag} 7. no raw keys (sheet)`, !RAW.test(sheet), sheet.match(RAW)?.[0])
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/1001-${dir}-${dark ? 'dark' : 'light'}-sheet.png` })
      await page.keyboard.press('Escape')
      await page.locator('[data-store-sheet]').waitFor({ state: 'detached', timeout: 5000 })
      // 5. history
      await page.locator('[data-action="history"]').click()
      await page.locator('[data-change-log-dialog] [data-log-line]').first().waitFor({ timeout: 5000 })
      check(`${tag} 5. History reads the log for the position`, calls.some((c) => c.startsWith('OrganisationWeb/ChangeLog?positionId=p-olaya')))
      check(`${tag} 5. Reverse is shown, disabled`, (await page.locator('[data-reverse="l2"]').isDisabled()) && (await page.locator('[data-reverse]').count()) === 2)
      await page.keyboard.press('Escape')
      // 6. OPX line
      await page.locator('[data-line="OPX"]').click()
      await page.locator('[data-line-view="OPX"]').waitFor({ timeout: 5000 })
      check(`${tag} 6. the OPX line view lists its position and attachment`, (await page.locator('[data-line-position="x1"] [data-attachment="a1"]').count()) === 1)
      await page.locator('[data-line="OPS"]').click()
      await page.locator('[data-board-tree]').waitFor({ timeout: 5000 })
      check(`${tag} 7. no raw keys (board)`, !RAW.test(clean(await page.locator('main').innerText())), clean(await page.locator('main').innerText()).match(RAW)?.[0])
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/1001-${dir}-${dark ? 'dark' : 'light'}-editor.png`, fullPage: true })
      check(`${tag} 7. no page errors (editor)`, errors.length === 0, errors.join(' | '))
      await context.close()
    }
    // Manager
    {
      const { context, page, errors } = await open({ dir, dark, readOnly: true })
      await page.goto(`${BASE}/organisation/hierarchy?focus=p-olaya`)
      await page.locator('[data-position-bar="p-olaya"]').waitFor({ timeout: 20000 })
      check(`${tag} 3. manager: two side tabs`, (await page.locator('[data-side-tab]').count()) === 2)
      check(`${tag} 3. manager: the read-only banner`, (await page.locator('[data-board-banner="manager"]').count()) === 1)
      check(`${tag} 3. manager: the yours mark`, (await page.locator('[data-yours="p-olaya"]').count()) === 1)
      const state = async (a) => ((await page.locator(`[data-position-bar] [data-action="${a}"]`).count()) === 1 ? ((await page.locator(`[data-position-bar] [data-action="${a}"]`).isDisabled()) ? 'disabled' : 'enabled') : 'missing')
      const states = { vacate: await state('vacate'), merge: await state('merge'), history: await state('history') }
      check(`${tag} 3. manager: actions present and disabled, History open`, JSON.stringify(states) === JSON.stringify({ vacate: 'disabled', merge: 'disabled', history: 'enabled' }), JSON.stringify(states))
      check(`${tag} 3. manager: Deputy cover is shown (its dialog is 1002's)`, (await state('cover')) !== 'missing')
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/1001-${dir}-${dark ? 'dark' : 'light'}-manager.png`, fullPage: true })
      check(`${tag} 7. no page errors (manager)`, errors.length === 0, errors.join(' | '))
      await context.close()
    }
  }
}

await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
