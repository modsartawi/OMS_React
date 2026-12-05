// Demand planning — urgent requests drive (oms 1038; BackOffice spec 4716, ticket 4743).
//
// Drives the REAL app in Chromium against a STUB of SIS.Api's `DemandPlanning/UrgentRequests*` doors. In LTR and RTL it asserts:
//   1. a store user (raise only, `DemandPlanningUrgent:01`): the menu offers the store's Urgent request page and nothing else of
//      demand planning; the planner's list is denied and never read;
//   2. the store page: the user's own store (never the session's), the number left this week; Send is closed until an item,
//      a whole quantity and a reason are given; sent once with that store; the store's requests with their answer and the day
//      each is expected (or why it was refused);
//   3. at the weekly limit the form is closed and says the day it opens again; a user listed for no store is told to ask;
//   4. the planner: without `:03` the page is denied; with it, the day's list in two tabs (to answer, answered) with the
//      stocks and how far the last order got; a refusal cannot be sent without a reason; a reduced approval sends its
//      quantity; the planner never sees Approve on a request they raised;
//   5. a request answered by another planner while the page is open is shown as answered (the door refuses DP-UR-ANSWERED,
//      the list is read again, the panel says so and offers no answer);
//   6. the store users tab only with `:06`; RTL lays out right to left; no page errors.
//
//   1. run the app:  npx vite --port 5238 --strictPort
//   2. node tools/demand-planning-urgent-drive.mjs
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { permissions } from './permissions-stub.mjs'
const require = createRequire(process.env.PLAYWRIGHT_FROM || 'C:/Playground/frontend/package.json')
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5238}`
const SHOTS = 'tools/.demand-planning-urgent-shots'
mkdirSync(SHOTS, { recursive: true })

const results = []
const check = (name, pass, detail = '') => {
  results.push({ name, pass: !!pass })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`)
}

const envelope = (data, { status = 200, success = true, message = '', errors = [] } = {}) => ({
  status,
  contentType: 'application/json',
  body: JSON.stringify({ statusCode: status, success, message, errors, data }),
})
const refusal = (code, message) => envelope({ code }, { status: 400, success: false, message, errors: [{ errorCode: code, errorMessage: message, internalErrorCode: '' }] })

const NONE = '0001-01-01T00:00:00'
const REASONS = [
  { code: 'PATIENT_WAITING', nameEn: 'A patient is waiting', nameAr: 'مريض ينتظر' },
  { code: 'OUT_OF_STOCK', nameEn: 'Out of stock', nameAr: 'نفد المخزون' },
]
const req = (over) => ({
  urgentRequestId: 'R1', store: '1204', storeName: 'الرياض ٤', item: '100234', description: 'Paracetamol 500 mg, 24 tablets', qty: 24,
  reasonCode: 'OUT_OF_STOCK', reasonNameEn: 'Out of stock', reasonNameAr: 'نفد المخزون', note: '', state: 'Open', warehouse: 'C100',
  storageLocation: 'A003', raisedBy: 'store1204', raisedTime: '2026-12-04T08:12:00', answeredBy: '', answeredTime: NONE, approvedQty: 0,
  refusalReason: '', extraOrderId: '', expectedOn: NONE, drawn: false, drawnTime: NONE, sentQty: 0, outcome: '', outcomeReason: '', ...over,
})
const week = (over) => ({
  store: '1204', storeName: 'الرياض ٤', limit: 3, used: 1, left: 2, weekFrom: '2026-11-29T00:00:00', weekTo: '2026-12-05T00:00:00',
  reopensOn: '2026-12-06T00:00:00', ...over,
})
const MINE = [
  req({ urgentRequestId: 'S1', state: 'Approved', approvedQty: 24, answeredBy: 'planner2', answeredTime: '2026-12-03T10:00:00', expectedOn: '2026-12-07T00:00:00', raisedTime: '2026-12-03T08:00:00' }),
  req({ urgentRequestId: 'S2', item: '102090', description: 'Saline nasal spray', state: 'Refused', refusalReason: 'لا مخزون في المستودع', answeredBy: 'planner2', raisedTime: '2026-12-02T09:00:00' }),
]
const last = (over) => ({
  day: '2026-12-01T00:00:00', qty: 12, orderType: 'Regular', outcome: 'Sent', reason: '', sapQty: 12, deliveryState: 'Issued', issuedQty: 12,
  issuedOn: '2026-12-02T00:00:00', receivedQty: 0, receivedOn: NONE, expectedStatus: '', expectedOn: NONE, ...over,
})
const plannerRows = () => [
  { request: req({ urgentRequestId: 'P1', note: 'Customer waits at the counter' }), storeStock: 0, onTheWay: 0, warehouseStock: 840, lastOrder: last({}) },
  { request: req({ urgentRequestId: 'P2', store: '1533', storeName: 'Jeddah 2', item: '106120', description: 'Insulin pen needles, 100', qty: 10 }), storeStock: 1, onTheWay: 0, warehouseStock: 210, lastOrder: null },
  { request: req({ urgentRequestId: 'P3', store: '1087', raisedBy: 'msartawi', item: '104871', description: 'Vitamin D3 1000 IU' }), storeStock: 8, onTheWay: 24, warehouseStock: 95, lastOrder: last({ outcome: 'NotSent', reason: 'NoStockAtSupplyingWarehouse', deliveryState: '' }) },
  { request: req({ urgentRequestId: 'P4', store: '1310', state: 'Approved', approvedQty: 12, answeredBy: 'planner2', answeredTime: '2026-12-04T09:00:00', expectedOn: '2026-12-06T00:00:00' }), storeStock: 2, onTheWay: 0, warehouseStock: 400, lastOrder: last({ deliveryState: 'Received', receivedQty: 12, receivedOn: '2026-12-03T00:00:00' }) },
]

const browser = await chromium.launch(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {})

async function open(dir, keys, { user = 'msartawi', stores = [week({})], requests = MINE } = {}) {
  const context = await browser.newContext({ viewport: { width: 1500, height: 1000 } })
  const page = await context.newPage()
  const errors = []
  const calls = { day: 0, store: 0, raises: [], approves: [], refuses: [], users: 0 }
  const rows = plannerRows()
  // Set by a scenario: the next answer finds the request already answered by another planner.
  const state = { answeredElsewhere: null }
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && !/status of 4\d\d/.test(m.text()) && errors.push(m.text()))
  await page.addInitScript(({ d }) => {
    localStorage.setItem('oms.locale', d === 'rtl' ? 'ar' : 'en')
    localStorage.setItem('oms.railExpanded', 'true')
  }, { d: dir })
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    const p = url.pathname.split('/api/')[1]
    const method = route.request().method()
    if (p === 'Auth/Me') return route.fulfill(envelope({ authenticated: true, userId: user, currentStoreCode: 'P001' }))
    if (p === 'Auth/Permissions') return route.fulfill(permissions(keys))
    if (p === 'DemandPlanning/UrgentRequests/Store') {
      calls.store++
      return route.fulfill(envelope({ today: '2026-12-04T00:00:00', stores, reasons: REASONS, requests }))
    }
    if (p === 'DemandPlanning/UrgentRequests' && method === 'POST') {
      const body = JSON.parse(route.request().postData() || '{}')
      calls.raises.push(body)
      return route.fulfill(envelope(req({ urgentRequestId: 'NEW', ...body })))
    }
    if (p === 'DemandPlanning/UrgentRequests') {
      calls.day++
      return route.fulfill(envelope({ day: url.searchParams.get('day') + 'T00:00:00', sapMessage: '', rows }))
    }
    const answer = /^DemandPlanning\/UrgentRequests\/([^/]+)\/(Approve|Refuse)$/.exec(p)
    if (answer) {
      const [, id, verb] = answer
      const body = JSON.parse(route.request().postData() || '{}')
      const row = rows.find((r) => r.request.urgentRequestId === id)
      if (state.answeredElsewhere === id) {
        row.request = { ...row.request, state: 'Approved', approvedQty: row.request.qty, answeredBy: 'planner2', answeredTime: '2026-12-04T09:30:00', expectedOn: '2026-12-06T00:00:00' }
        return route.fulfill(refusal('DP-UR-ANSWERED', 'The request was answered already.'))
      }
      if (verb === 'Approve') {
        calls.approves.push({ id, body })
        row.request = { ...row.request, state: 'Approved', approvedQty: body.qty || row.request.qty, answeredBy: user, answeredTime: '2026-12-04T10:00:00', expectedOn: '2026-12-06T00:00:00' }
      } else {
        calls.refuses.push({ id, body })
        row.request = { ...row.request, state: 'Refused', refusalReason: body.reason, answeredBy: user, answeredTime: '2026-12-04T10:00:00' }
      }
      return route.fulfill(envelope(row.request))
    }
    if (p === 'DemandPlanning/UrgentRequests/StoreUsers') {
      calls.users++
      return route.fulfill(envelope([{ userId: 'store1204', userName: 'Store 1204', store: '1204', storeName: 'الرياض ٤', addedBy: 'admin', addedTime: '2026-12-01T09:00:00' }]))
    }
    return route.fulfill(envelope([]))
  })
  return { context, page, errors, calls, state }
}

const STORE = `${BASE}/demand-planning/other-orders/urgent/store`
const PLANNER = `${BASE}/demand-planning/other-orders/urgent`
// The rail, not the top bar's crumb (a `nav` too, whose "Demand planning" is a link away from the page).
const RAIL = 'nav:not([data-crumb])'
const navLinks = async (page) => page.locator(`${RAIL} a[href^="/demand-planning"]`).evaluateAll((as) => as.map((a) => a.getAttribute('href')))

async function openGroups(page) {
  await page.locator(RAIL).locator('button', { hasText: /^\s*(Demand planning|تخطيط الطلب)\s*$/i }).first().click({ timeout: 3000 }).catch(() => {})
  await page.waitForTimeout(200)
  const sub = page.locator(RAIL).locator('button', { hasText: /^\s*(Other orders|طلبات أخرى)\s*$/i })
  if ((await sub.count()) > 0) await sub.first().click({ timeout: 3000 }).catch(() => {})
  await page.waitForTimeout(200)
}

for (const dir of ['ltr', 'rtl']) {
  console.log(`\n── ${dir.toUpperCase()} ──`)

  // 1 + 2. a store user: only the store page; raise a request for their own store
  {
    const { context, page, errors, calls } = await open(dir, ['DemandPlanningUrgent:01'], { user: 'store1204' })
    await page.goto(STORE)
    await page.locator('[data-dp-urgent-form]').waitFor()
    check(`${dir}: page direction`, (await page.evaluate(() => document.documentElement.dir || 'ltr')) === dir)
    await openGroups(page)
    const links = await navLinks(page)
    check(`${dir}: 🚩 a store user's menu offers the urgent-request page and nothing else of demand planning`,
      links.length === 1 && links[0] === '/demand-planning/other-orders/urgent/store', JSON.stringify(links))
    check(`${dir}: the page is for the user's own store (not the session's P001), with the number left this week`,
      (await page.locator('[data-dp-urgent-for="1204"]').count()) === 1 && (await page.locator('[data-dp-urgent-week="2/3"]').count()) === 1)
    check(`${dir}: Send is closed until an item is given`, (await page.locator('[data-dp-urgent-send]').isDisabled()) && (await page.locator('[data-dp-urgent-block="item"]').count()) === 1)
    await page.locator('[data-dp-urgent-item]').fill('100234')
    await page.locator('[data-dp-urgent-qty]').fill('1.5')
    check(`${dir}: a quantity that is not whole is named`, (await page.locator('[data-dp-urgent-block="qty"]').count()) === 1)
    await page.locator('[data-dp-urgent-qty]').fill('24')
    check(`${dir}: without a reason Send stays closed`, (await page.locator('[data-dp-urgent-block="reason"]').count()) === 1 && (await page.locator('[data-dp-urgent-send]').isDisabled()))
    await page.locator('[data-dp-urgent-reason]').selectOption('PATIENT_WAITING')
    await page.locator('[data-dp-urgent-note]').fill('المريض ينتظر عند الصندوق')
    await page.screenshot({ path: `${SHOTS}/${dir}-store.png`, fullPage: true })
    await page.locator('[data-dp-urgent-send]').dblclick()
    await page.waitForTimeout(600)
    const b = calls.raises[0] ?? {}
    check(`${dir}: sent once, for store 1204, with the item, a number quantity and the reason`,
      calls.raises.length === 1 && b.store === '1204' && b.item === '100234' && b.qty === 24 && b.reasonCode === 'PATIENT_WAITING' && b.note.length > 0, JSON.stringify(calls.raises))
    check(`${dir}: the store's requests show their answer, the expected day, and why one was refused`,
      (await page.locator('[data-dp-urgent-mine] [data-dp-urgent-answer="approved"]').count()) === 1 &&
        (await page.locator('[data-dp-urgent-mine] [data-dp-urgent-answer="refused"]').count()) === 1 &&
        (await page.locator('[data-dp-urgent-mine] .ag-row[row-id="S1"] [col-id="expected"]').innerText()).includes('2026-12-07') &&
        (await page.locator('[data-dp-urgent-mine] .ag-row[row-id="S2"] [col-id="why"]').innerText()).includes('مخزون'))
    await page.goto(PLANNER)
    await page.waitForTimeout(1000)
    check(`${dir}: 🚩 a store user never sees the planner's list (denied, never read)`, (await page.locator('[data-dp-urgent]').count()) === 0 && calls.day === 0)
    check(`${dir}: no page errors (store user)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 3. at the weekly limit; and a user listed for no store
  {
    const { context, page, errors } = await open(dir, ['DemandPlanningUrgent:01'], { user: 'store1204', stores: [week({ used: 3, left: 0 })] })
    await page.goto(STORE)
    await page.locator('[data-dp-urgent-form]').waitFor()
    const closed = page.locator('[data-dp-urgent-closed="2026-12-06"]')
    check(`${dir}: 🚩 at the weekly limit the form is closed and says when it opens again`,
      (await page.locator('[data-dp-urgent-form="closed"]').count()) === 1 && (await closed.count()) === 1 && (await closed.innerText()).includes('2026-12-06') && (await page.locator('[data-dp-urgent-send]').count()) === 0)
    await page.screenshot({ path: `${SHOTS}/${dir}-store-limit.png`, fullPage: true })
    check(`${dir}: no page errors (limit)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
  {
    const { context, page } = await open(dir, ['DemandPlanningUrgent:01'], { user: 'nobody', stores: [], requests: [] })
    await page.goto(STORE)
    await page.waitForTimeout(1200)
    check(`${dir}: a user listed for no store is told to ask their admin, and has no form`,
      (await page.locator('[data-dp-urgent-no-store]').count()) === 1 && (await page.locator('[data-dp-urgent-form]').count()) === 0)
    await context.close()
  }

  // 4a. without the view or the admin grant
  {
    const { context, page, calls } = await open(dir, ['DemandPlanningUrgent:02', 'DemandPlanningUrgent:01', 'DemandPlanningOtherOrders:03'])
    await page.goto(PLANNER)
    await page.waitForTimeout(1200)
    check(`${dir}: 🚩 the planner's page is hidden without :03 or :06 (no leaf, denied, not read)`,
      (await page.locator(`${RAIL} a[href="/demand-planning/other-orders/urgent"]`).count()) === 0 && (await page.locator('[data-dp-urgent]').count()) === 0 && calls.day === 0)
    await context.close()
  }

  // 4b + 5. the planner
  {
    const { context, page, errors, calls, state } = await open(dir, ['DemandPlanningUrgent:03', 'DemandPlanningUrgent:02'])
    await page.goto(PLANNER)
    await page.locator('[data-dp-urgent-rows="toAnswer"] .ag-row').first().waitFor()
    check(`${dir}: the day's open requests to answer, the answered one apart`,
      (await page.locator('[data-dp-urgent-rows="toAnswer"] .ag-row').count()) === 3 && (await page.locator('[data-dp-urgent-tab="storeUsers"]').count()) === 0)
    check(`${dir}: each row has the stocks and how far the last order got`,
      (await page.locator('.ag-row[row-id="P1"] [col-id="warehouseStock"]').innerText()).includes('840') &&
        (await page.locator('.ag-row[row-id="P1"] [col-id="lastOrder"]').innerText()).includes('2026-12-02') &&
        (await page.locator('.ag-row[row-id="P2"] [col-id="lastOrder"]').innerText()).trim().length > 0)
    await page.screenshot({ path: `${SHOTS}/${dir}-planner.png`, fullPage: true })
    // Refuse P1: not without a reason.
    await page.locator('.ag-row[row-id="P1"]').click()
    await page.locator('[data-dp-urgent-refuse]').click()
    check(`${dir}: 🚩 a refusal cannot be sent without a reason`,
      (await page.locator('[data-dp-urgent-refuse-send]').isDisabled()) && (await page.locator('[data-dp-urgent-refuse-block="reason"]').count()) === 1)
    await page.locator('[data-dp-urgent-refuse-reason]').fill('   ')
    check(`${dir}: blanks are not a reason`, await page.locator('[data-dp-urgent-refuse-send]').isDisabled())
    await page.locator('[data-dp-urgent-refuse-reason]').fill('لا مخزون في المستودع حتى الأحد')
    await page.screenshot({ path: `${SHOTS}/${dir}-refusing.png`, fullPage: true })
    await page.locator('[data-dp-urgent-refuse-send]').click()
    await page.locator('[data-dp-urgent-picked="P1"][data-dp-urgent-state="Refused"]').waitFor()
    check(`${dir}: refused once with its reason, and shown refused (not as answered meanwhile)`,
      calls.refuses.length === 1 && calls.refuses[0].body.reason.startsWith('لا مخزون') && (await page.locator('[data-dp-urgent-meanwhile]').count()) === 0)
    // Reduce P2.
    await page.locator('.ag-row[row-id="P2"]').click()
    await page.locator('[data-dp-urgent-give]').fill('11')
    check(`${dir}: no more than was asked`, (await page.locator('[data-dp-urgent-approve-block="more"]').count()) === 1 && (await page.locator('[data-dp-urgent-approve]').isDisabled()))
    await page.locator('[data-dp-urgent-give]').fill('6')
    await page.locator('[data-dp-urgent-approve]').click()
    await page.locator('[data-dp-urgent-picked="P2"][data-dp-urgent-state="Approved"]').waitFor()
    check(`${dir}: a reduced approval sends its quantity, once`, calls.approves.length === 1 && calls.approves[0].body.qty === 6 && !('warehouse' in calls.approves[0].body), JSON.stringify(calls.approves))
    // Own request P3: no Approve.
    await page.locator('.ag-row[row-id="P3"]').click()
    await page.locator('[data-dp-urgent-picked="P3"]').waitFor()
    check(`${dir}: 🚩 the planner never sees Approve on a request they raised`,
      (await page.locator('[data-dp-urgent-approve]').count()) === 0 && (await page.locator('[data-dp-urgent-own]').count()) === 1)
    await page.locator('[data-dp-urgent-tab="answered"]').click()
    await page.waitForTimeout(300)
    check(`${dir}: the answered tab holds the three answered`, (await page.locator('[data-dp-urgent-rows="answered"] .ag-row').count()) === 3)
    await page.screenshot({ path: `${SHOTS}/${dir}-answered.png`, fullPage: true })
    check(`${dir}: no page errors (planner)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
  {
    const { context, page, errors, calls, state } = await open(dir, ['DemandPlanningUrgent:03', 'DemandPlanningUrgent:02'])
    await page.goto(PLANNER)
    await page.locator('.ag-row[row-id="P1"]').waitFor()
    await page.locator('.ag-row[row-id="P1"]').click()
    state.answeredElsewhere = 'P1'
    const before = calls.day
    await page.locator('[data-dp-urgent-approve]').click()
    await page.locator('[data-dp-urgent-picked="P1"][data-dp-urgent-state="Approved"]').waitFor({ timeout: 5000 }).catch(() => {})
    check(`${dir}: 🚩 a request answered by another planner meanwhile is shown as answered, with no answer offered`,
      calls.day > before && (await page.locator('[data-dp-urgent-meanwhile]').count()) === 1 && (await page.locator('[data-dp-urgent-approve]').count()) === 0 &&
        (await page.locator('[data-dp-urgent-picked="P1"] [data-dp-urgent-answer="approved"]').count()) === 1 && (await page.locator('[data-dp-urgent-rows="toAnswer"] .ag-row').count()) === 2)
    await page.screenshot({ path: `${SHOTS}/${dir}-meanwhile.png`, fullPage: true })
    check(`${dir}: no page errors (meanwhile)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 6a. review: the urgent admin alone (:06, no :03) reaches the page, sees the Store users tab only, and reads no day list
  {
    const { context, page, errors, calls } = await open(dir, ['DemandPlanningUrgent:06'])
    await page.goto(PLANNER)
    await page.locator('[data-dp-urgent-users-grid] .ag-row').first().waitFor()
    // The rail opens the group on a click: Demand planning, then Other orders.
    await page.locator(RAIL).getByText(dir === 'rtl' ? /تخطيط الطلب|Demand planning/i : /Demand planning/i).first().click()
    const sub = page.locator(RAIL).getByText(/Other orders|طلبات أخرى/)
    if ((await page.locator(`${RAIL} a[href="/demand-planning/other-orders/urgent"]`).count()) === 0 && (await sub.count()) > 0) await sub.first().click()
    check(`${dir}: 🚩 the admin with :06 alone reaches the Store users tab (leaf lit, tab open, no day list read)`,
      (await page.locator(`${RAIL} a[href="/demand-planning/other-orders/urgent"]`).count()) === 1
        && (await page.locator('[data-dp-urgent-tab="toAnswer"]').count()) === 0 && (await page.locator('[data-dp-urgent-tab="storeUsers"]').count()) === 1
        && calls.users >= 1 && calls.day === 0, `users ${calls.users}, day ${calls.day}, links ${JSON.stringify(await navLinks(page))}, tabs ${await page.locator('[data-dp-urgent-tab]').count()}`)
    await page.screenshot({ path: `${SHOTS}/${dir}-admin-only.png`, fullPage: true })
    check(`${dir}: no page errors (admin only)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 6. store users, with the admin grant
  {
    const { context, page, errors, calls } = await open(dir, ['DemandPlanningUrgent:03', 'DemandPlanningUrgent:06'])
    await page.goto(PLANNER)
    await page.locator('[data-dp-urgent-tab="storeUsers"]').click()
    await page.locator('[data-dp-urgent-users-grid] .ag-row').first().waitFor()
    check(`${dir}: the admin reads the store users`, calls.users >= 1 && (await page.locator('[data-dp-urgent-users-grid] .ag-row').count()) === 1)
    await page.screenshot({ path: `${SHOTS}/${dir}-store-users.png`, fullPage: true })
    check(`${dir}: no page errors (store users)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
}

await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
