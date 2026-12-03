// Hierarchy board actions drive (oms 1002, BackOffice spec 4456) — drives the REAL board page in Chromium against
// STUBBED `OrganisationWeb/*` envelopes (wire-organisation §1, §3-4). 🚩 NOTHING here is driven against a live SIS.Api.
//
// In English and Arabic (`oms.locale=ar`: RTL), light and dark:
//   editor:  1. ticking two cards fills the tray; a store drag marks only patches as targets;
//            2. dragging a selected card onto the Malaz patch opens ONE Move dialog carrying both codes, and the
//               dialog asks `Moves/Preview` and draws the server's OMS table and warning;
//            3. a past date needs a note (Save off until typed); Save posts `Moves` and empties the tray;
//            4. Rename: an Arabic English-name and a 31-character one are refused live; a server refusal
//               (`OrgNameTaken`) shows this side's words and its code;
//            5. a person dragged from People onto a filled seat opens Replace (`Seats/Replace/Preview`);
//            6. Reverse (log) and Cancel / Edit planned stay shown, disabled (no server door);
//   manager: 7. no select boxes, no seat slot; Deputy cover on a "yours" position uses `Covers/Mine/Preview`, and the
//               last day before the first is refused live;
//   both:    no raw keys, no page errors.
//
//   1. npx vite --port 5199 --strictPort
//   2. DRIVE_PORT=5199 DRIVE_CHANNEL=msedge node tools/organisation-1002-drive.mjs
import { createRequire } from 'node:module'
import { permissions } from './permissions-stub.mjs'
// Playwright lives outside the repo on the usual box; PLAYWRIGHT_REQUIRE points at another package.json that has it.
const require = createRequire(process.env.PLAYWRIGHT_REQUIRE || 'C:/Playground/frontend/package.json')
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5199}`
const RAW = /\b(dialog|tray|slot|tree|cards|panel|actions|sheet|log|lines)\.[a-zA-Z]+\.?[a-zA-Z]*\b/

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
const refusal = (code, message) => envelope(null, { status: 400, success: false, message, errors: [{ errorCode: code, errorMessage: message, internalErrorCode: '' }] })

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
    pos({ positionId: 'p-olaya', parentPositionId: 'p-senior', levelCode: 'OPS_SUPERVISOR', levelRank: 4, nameEn: 'Olaya', nameAr: 'العليا', holder: huda, storeCount: 2, yours: readOnly,
      stores: [store('P101', 'Olaya Main'), store('P102', 'Olaya North')] }),
    pos({ positionId: 'p-malaz', parentPositionId: 'p-senior', levelCode: 'OPS_SUPERVISOR', levelRank: 4, nameEn: 'Malaz', nameAr: 'الملز', vacant: true, acting: senior, storeCount: 1, stores: [store('P201', 'Malaz Gate')] }),
  ],
})
const PEOPLE = [
  { personId: '4', employeeNumber: 'E4', nameEn: 'Huda Karim', nameAr: 'هدى كريم', jobTitle: 'Supervisor', seatPositionId: 'p-olaya', seatPositionNameEn: 'Olaya' },
  { personId: '3', employeeNumber: 'E3', nameEn: 'Sami Nasser', nameAr: 'سامي ناصر', jobTitle: 'Pharmacist', seatPositionId: null, seatPositionNameEn: '' },
]
const PREVIEW = {
  effectiveDate: '2026-11-28T00:00:00', planned: false, writtenOn: '2026-11-28T00:00:00',
  warnings: [{ code: 'OrgActingPerson', message: 'Lina acts / لينا تقوم بالمهام', positionId: 'p-olaya', personId: '2' }],
  stores: [{ storeCode: 'P101', shape: 'Placed', exception: null, columns: [{ column: 'AreaManager', before: 'Huda Karim', after: '', changed: true }] }],
}
const LOG = [{ changeLogLineId: 'l1', changeSetId: 'cs1-bbbbbbbb', author: 'seed', enteredAt: '2026-01-01T00:00:00', effectiveDate: '2026-01-01T00:00:00', kind: 'MOVE_STORE', subject: 'P101', fromValue: '', toValue: 'p-olaya', reasonCode: '', note: '', relatedChangeSetId: '' }]

const browser = await chromium.launch(process.env.DRIVE_CHANNEL ? { channel: process.env.DRIVE_CHANNEL } : {})

async function open({ dir, dark, readOnly }) {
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
    if (p === 'OrganisationWeb/Board') return route.fulfill(envelope(board(readOnly)))
    if (p === 'OrganisationWeb/Lines') return route.fulfill(envelope({ day: '2026-11-28T00:00:00', lines: [], marks: [] }))
    if (p === 'OrganisationWeb/Unplaced') return route.fulfill(envelope({ count: 0, stores: [] }))
    if (p === 'OrganisationWeb/HolderHasLeft' || p === 'OrganisationWeb/SeatedWithoutLogin') return route.fulfill(envelope([]))
    if (p === 'OrganisationWeb/Planned') return route.fulfill(envelope([{ changeSetId: 'cs9', author: 'hq', enteredAt: '2026-11-25T10:00:00', effectiveDate: '2026-12-01T00:00:00', kind: 'MOVE_STORE', subjects: ['P102'], reasonCode: '', note: '' }]))
    if (p === 'OrganisationWeb/People') return route.fulfill(envelope(PEOPLE))
    if (p === 'OrganisationWeb/ChangeLog') return route.fulfill(envelope(LOG))
    if (p.endsWith('/Preview')) return route.fulfill(envelope(PREVIEW))
    if (p === 'OrganisationWeb/Positions/Rename') return route.fulfill(refusal('OrgNameTaken', 'Name taken / الاسم مأخوذ'))
    if (p === 'OrganisationWeb/Moves') return route.fulfill(envelope({ changeSetId: 'cs10', subjectId: '', effectiveDate: '2026-11-20T00:00:00', planned: false, touchedStores: ['P101', 'P102'], onSaveFailed: false, warnings: [] }))
    return route.fulfill(envelope(null))
  })
  return { context, page, errors, posts }
}

const clean = (s) => s.replace(/[\u2066-\u2069]/g, '')
const lastPost = (posts, p) => [...posts].reverse().find((x) => x.p === p)

for (const dir of ['ltr', 'rtl']) {
  for (const dark of [false, true]) {
    const tag = `${dir}/${dark ? 'dark' : 'light'}`
    {
      const { context, page, errors, posts } = await open({ dir, dark, readOnly: false })
      await page.goto(`${BASE}/organisation/hierarchy?focus=p-olaya`)
      await page.locator('[data-card="P101"]').waitFor({ timeout: 20000 })
      await page.locator('[data-select-card="P101"]').check()
      await page.locator('[data-select-card="P102"]').check()
      check(`${tag} 1. the tray counts two`, (await page.locator('[data-selection-tray="2"]').count()) === 1)
      const dt = await page.evaluateHandle(() => new DataTransfer())
      await page.locator('[data-card="P101"]').dispatchEvent('dragstart', { dataTransfer: dt })
      const targets = await page.locator('[data-board-tree] [data-drop-target]').evaluateAll((els) => els.map((e) => e.getAttribute('data-node')))
      check(`${tag} 1. a store drag marks only the other patch`, JSON.stringify(targets) === JSON.stringify(['p-malaz']), JSON.stringify(targets))
      await page.locator('[data-node="p-malaz"]').dispatchEvent('dragover', { dataTransfer: dt })
      await page.locator('[data-node="p-malaz"]').dispatchEvent('drop', { dataTransfer: dt })
      await page.locator('[data-action-dialog="move"] [data-preview-table]').waitFor({ timeout: 8000 })
      const pv = lastPost(posts, 'OrganisationWeb/Moves/Preview')
      check(`${tag} 2. one Move dialog, its preview carries both codes and the patch`, JSON.stringify(pv?.body?.storeCodes) === '["P101","P102"]' && pv?.body?.patchPositionId === 'p-malaz', JSON.stringify(pv?.body))
      check(`${tag} 2. the server's table and warning are drawn`, (await page.locator('[data-preview-row="P101:AreaManager"]').count()) === 1 && (await page.locator('[data-warning="OrgActingPerson"]').count()) === 1)
      await page.locator('[data-action-date]').fill('2026-11-20')
      check(`${tag} 3. a past date needs a note`, (await page.locator('[data-note-required]').count()) === 1 && (await page.locator('[data-action-save]').isDisabled()))
      await page.locator('[data-action-note]').fill('Typed late')
      await page.locator('[data-action-save]').waitFor({ state: 'visible' })
      await page.waitForFunction(() => !document.querySelector('[data-action-save]')?.hasAttribute('disabled'), null, { timeout: 5000 })
      await page.locator('[data-action-save]').click()
      await page.locator('[data-action-dialog]').waitFor({ state: 'detached', timeout: 5000 })
      const mv = lastPost(posts, 'OrganisationWeb/Moves')
      check(`${tag} 3. Save posts one Moves body; the tray empties`, mv?.body?.note === 'Typed late' && mv?.body?.effectiveDate === '2026-11-20' && (await page.locator('[data-selection-tray]').count()) === 0, JSON.stringify(mv?.body))
      // 4. rename
      await page.locator('[data-position-bar] [data-action="rename"]').click()
      await page.locator('[data-name-en]').fill('العليا')
      check(`${tag} 4. an Arabic English name is refused live`, (await page.locator('[data-name-problem="notLatin"]').count()) === 1)
      await page.locator('[data-name-en]').fill('A'.repeat(31))
      check(`${tag} 4. 31 characters are refused live`, (await page.locator('[data-name-problem="tooLong"]').count()) === 1 && (await page.locator('[data-action-save]').isDisabled()))
      await page.locator('[data-name-en]').fill('Olaya West')
      await page.waitForFunction(() => !document.querySelector('[data-action-save]')?.hasAttribute('disabled'), null, { timeout: 5000 })
      await page.locator('[data-action-save]').click()
      await page.locator('[data-action-refusal="OrgNameTaken"]').waitFor({ timeout: 5000 })
      const banner = clean(await page.locator('[data-action-dialog="rename"] [role="alert"]').innerText())
      check(`${tag} 4. a refusal shows our words and its code`, /Another open position|منصب مفتوح آخر/.test(banner), banner)
      await page.locator('[data-action-cancel]').click()
      // 5. person onto a filled seat
      await page.locator('[data-side-tab="people"]').click()
      await page.locator('[data-person="3"]').waitFor({ timeout: 5000 })
      const dt2 = await page.evaluateHandle(() => new DataTransfer())
      await page.locator('[data-person="3"]').dispatchEvent('dragstart', { dataTransfer: dt2 })
      await page.locator('[data-seat-slot="p-olaya"]').dispatchEvent('dragover', { dataTransfer: dt2 })
      await page.locator('[data-seat-slot="p-olaya"]').dispatchEvent('drop', { dataTransfer: dt2 })
      await page.locator('[data-action-dialog="replace"] [data-preview-table]').waitFor({ timeout: 8000 })
      check(`${tag} 5. a person on a filled seat opens Replace`, lastPost(posts, 'OrganisationWeb/Seats/Replace/Preview')?.body?.personId === '3')
      check(`${tag} no raw keys (dialog)`, !RAW.test(clean(await page.locator('[data-action-dialog]').innerText())), clean(await page.locator('[data-action-dialog]').innerText()).match(RAW)?.[0])
      await page.locator('[data-action-cancel]').click()
      // 6. no door
      await page.locator('[data-side-tab="planned"]').click()
      await page.locator('[data-planned-cancel="cs9"]').waitFor({ timeout: 5000 })
      check(`${tag} 6. Cancel / Edit planned shown, disabled`, (await page.locator('[data-planned-cancel="cs9"]').isDisabled()) && (await page.locator('[data-planned-edit="cs9"]').isDisabled()))
      await page.locator('[data-action="history"]').click()
      await page.locator('[data-reverse="l1"]').waitFor({ timeout: 5000 })
      check(`${tag} 6. Reverse shown, disabled`, await page.locator('[data-reverse="l1"]').isDisabled())
      await page.keyboard.press('Escape')
      check(`${tag} no raw keys (board)`, !RAW.test(clean(await page.locator('main').innerText())), clean(await page.locator('main').innerText()).match(RAW)?.[0])
      check(`${tag} no page errors (editor)`, errors.length === 0, errors.join(' | '))
      await context.close()
    }
    {
      const { context, page, errors, posts } = await open({ dir, dark, readOnly: true })
      await page.goto(`${BASE}/organisation/hierarchy?focus=p-olaya`)
      await page.locator('[data-position-bar="p-olaya"]').waitFor({ timeout: 20000 })
      check(`${tag} 7. manager: no select boxes, no seat slot`, (await page.locator('[data-select-card]').count()) === 0 && (await page.locator('[data-seat-slot]').count()) === 0)
      check(`${tag} 7. manager: only cover and history enabled`, !(await page.locator('[data-action="cover"]').isDisabled()) && (await page.locator('[data-action="rename"]').isDisabled()))
      await page.locator('[data-action="cover"]').click()
      await page.locator('[data-cover-deputy]').selectOption('3')
      await page.locator('[data-cover-until]').fill('2026-11-20')
      check(`${tag} 7. a last day before the first is refused live`, (await page.locator('[data-cover-end-problem="endBeforeStart"]').count()) === 1)
      await page.locator('[data-cover-until]').fill('2026-12-05')
      await page.locator('[data-action-dialog="cover"] [data-preview-table]').waitFor({ timeout: 8000 })
      const cv = lastPost(posts, 'OrganisationWeb/Covers/Mine/Preview')
      check(`${tag} 7. manager cover uses Covers/Mine`, cv?.body?.deputyPersonId === '3' && cv?.body?.toDate === '2026-12-05' && cv?.body?.allStores === true, JSON.stringify(cv?.body))
      check(`${tag} no page errors (manager)`, errors.length === 0, errors.join(' | '))
      await context.close()
    }
  }
}

await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
