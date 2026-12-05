// Demand planning — Manual orders and the order type drive (oms 1035; BackOffice spec 4716, ticket 4738).
//
// Drives the REAL app in Chromium against a STUB of SIS.Api's `DemandPlanning/ExtraOrders*` doors and the release / outcome
// lines that carry the order type since 4738. In LTR and RTL it asserts:
//   1. without `DemandPlanningOtherOrders:03`: no Other orders group, the denied card, no extra-order call;
//   2. a new manual order cannot be sent for approval without a reason (Send disabled, the reason named), then is sent with
//      its pasted lines;
//   3. its author does not see Approve (and is told another planner approves it); another planner with `:02` does, and
//      approving posts once;
//   4. an approved order's lines: one drawn into a run (a link to that run's release), one waiting for the store's next release;
//   5. the order-type filter: absent on an order and a release with no extra order; with a manual line the Order, Release
//      and Unmet demand pages show the type, the regular and extra quantities apart, and narrow the lines; the value chosen
//      on one page is the next page's;
//   6. RTL: the page lays out right to left; 7. no page errors.
//
//   1. run the app:  npx vite --port 5213 --strictPort
//   2. node tools/demand-planning-manual-drive.mjs
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { permissions } from './permissions-stub.mjs'
const require = createRequire(process.env.PLAYWRIGHT_FROM || 'C:/Playground/frontend/package.json')
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5213}`
const SHOTS = 'tools/.demand-planning-manual-shots'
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

const NONE = '0001-01-01T00:00:00'
const RUN = '01JDP4716RUN0000000000001'
const RUN_PLAIN = '01JDP4716RUN0000000000002'
const lineOf = (over) => ({
  extraLineId: 'L1', lineNumber: 1, store: 'P740', item: '470035', description: 'حليب نيدو ٤٠٠ غرام', qty: 6,
  drawnRunId: '', drawnReleaseId: '', drawnTime: NONE, outcome: '', reason: '', sentQty: 0, ...over,
})
const orderOf = (over) => ({
  extraOrderId: '01JDPXO0000000000000000001', orderType: 'Manual', warehouse: 'DR01', storageLocation: '', state: 'Draft',
  reasonCode: '', reason: 'Ramadan display, two stores', sourceRef: '', author: 'msartawi', addedTime: '2026-12-04T09:00:00',
  updatedTime: '2026-12-04T09:00:00', approvedBy: '', approvedTime: NONE, cancelledBy: '', cancelledTime: NONE, drawnTime: NONE,
  lineCount: 2, units: 10, drawnLines: 0, lines: [], ...over,
})
const APPROVED = orderOf({
  extraOrderId: '01JDPXO0000000000000000002', state: 'Approved', author: 'planner2', approvedBy: 'msartawi', approvedTime: '2026-12-04T10:00:00',
  drawnLines: 1,
  lines: [
    lineOf({ drawnRunId: RUN, drawnReleaseId: '01JDPREL', drawnTime: '2026-12-05T05:10:00', outcome: 'Sent', sentQty: 6 }),
    lineOf({ extraLineId: 'L2', lineNumber: 2, store: '1238', item: '470036', qty: 4 }),
  ],
})

const run = (runId) => ({
  runId, day: '2026-12-05', orderKind: 'regular', warehouse: 'DR01', storageLocation: 'A003', orderNumber: 'AO000132109',
  startedBy: 'MSARTAWI', status: 'done', addedTime: '2026-12-05T04:05:13', finishedTime: '2026-12-05T04:21:40', storeCount: 1,
  waiting: 0, running: 0, done: 1, failed: 0, lines: 3, stores: [],
})
const release = (runId) => ({
  runId, warehouse: 'DR01', storageLocation: 'A003', mode: 'On', method: 'Warehouse', sharing: 'NeedFirst', released: true,
  releaseId: '01JDPREL', waveCode: 'W49', releasedBy: 'MSARTAWI', addedTime: '2026-12-05T05:10:00', lines: 3, sent: 3, removed: 0,
  reasons: {}, fileName: 'ALL Order_20261205.txt',
})
const relLine = (over) => ({
  store: 'P740', item: '470035', material: '470035', sentMaterial: '470035', askedQty: 10, percent: 100, sentQty: 10, lineType: '013',
  outcome: 'Sent', reason: '', stockAtWarehouse: 400, share: 1, otherWarehouse: '', stockOtherWarehouse: 0,
  orderType: 'Regular', regularQty: 10, extraQty: 0, extraType: '', ...over,
})
const TYPED = [
  relLine({}),
  relLine({ item: '470036', askedQty: 10, sentQty: 10, regularQty: 4, extraQty: 6, extraType: 'Manual' }),
  relLine({ item: '470037', orderType: 'Manual', askedQty: 5, sentQty: 5, regularQty: 0, extraQty: 5, extraType: 'Manual' }),
]
const PLAIN = [relLine({}), relLine({ item: '470036' })]
const outLine = (over) => ({
  day: '2026-12-03', store: 'P740', storeName: 'Riyadh 1', item: '470035', description: 'Nido', warehouse: 'DR01', storageLocation: 'A003',
  qty: 10, outcome: 'NotSent', reason: 'NoStockAtSupplyingWarehouse', sapDocument: '', sapQty: 0, otherWarehouse: '', deliveryState: '',
  deliveryReason: '', deliveryDocument: '', issuedQty: 0, issuedOn: NONE, receivedQty: 0, receivedOn: NONE, expectedStatus: '',
  expectedOn: NONE, expectedQty: 0, expectedDocument: '', expectedLine: '', isExpectedClosed: false, expectedCheckedTime: NONE,
  orderType: 'Regular', regularQty: 10, extraQty: 0, extraType: '', ...over,
})
const OUT = [outLine({}), outLine({ item: '470037', orderType: 'Manual', regularQty: 0, extraQty: 5, extraType: 'Manual', qty: 5 })]

const browser = await chromium.launch(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {})

async function open(dir, keys, user = 'msartawi') {
  const context = await browser.newContext({ viewport: { width: 1500, height: 1000 } })
  const page = await context.newPage()
  const errors = []
  const calls = { extra: 0, posts: [], approves: 0 }
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && !/status of 4\d\d/.test(m.text()) && errors.push(m.text()))
  await page.addInitScript(({ d }) => {
    localStorage.setItem('oms.locale', d === 'rtl' ? 'ar' : 'en')
    localStorage.setItem('oms.railExpanded', 'true')
  }, { d: dir })
  const created = []
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    const p = url.pathname.split('/api/')[1]
    const method = route.request().method()
    if (p === 'Auth/Me') return route.fulfill(envelope({ authenticated: true, userId: user, currentStoreCode: 'P001' }))
    if (p === 'Auth/Permissions') return route.fulfill(permissions(keys))
    if (p.startsWith('DemandPlanning/ExtraOrders')) calls.extra++
    if (p === 'DemandPlanning/ExtraOrders' && method === 'POST') {
      const body = JSON.parse(route.request().postData() || '{}')
      calls.posts.push(body)
      const o = orderOf({ lines: body.lines.map((l, i) => lineOf({ extraLineId: `N${i}`, lineNumber: i + 1, ...l })), lineCount: body.lines.length })
      created.push(o)
      return route.fulfill(envelope(o))
    }
    if (p === 'DemandPlanning/ExtraOrders') return route.fulfill(envelope({ total: 2 + created.length, page: 1, pageSize: 200, orders: [...created, orderOf({ lines: [] }), { ...APPROVED, lines: [] }] }))
    if (p === `DemandPlanning/ExtraOrders/${APPROVED.extraOrderId}`) return route.fulfill(envelope(APPROVED))
    if (p.endsWith('/Approve')) {
      calls.approves++
      return route.fulfill(envelope(orderOf({ state: 'Approved', approvedBy: user, approvedTime: '2026-12-04T11:00:00', lines: [lineOf({})] })))
    }
    if (p.startsWith('DemandPlanning/ExtraOrders/')) return route.fulfill(envelope(orderOf({ lines: [lineOf({}), lineOf({ extraLineId: 'L2', lineNumber: 2, store: '1238', qty: 4 })] })))
    for (const id of [RUN, RUN_PLAIN]) {
      if (p === `DemandPlanning/Runs/${id}`) return route.fulfill(envelope(run(id)))
      if (p === `DemandPlanning/Runs/${id}/Release`) return route.fulfill(envelope(release(id)))
      if (p === `DemandPlanning/Runs/${id}/Order`) return route.fulfill(envelope([{ store: 'P740', lines: 2, units: 20 }]))
      if (p === `DemandPlanning/Runs/${id}/Order/P740`)
        return route.fulfill(envelope({ store: 'P740', total: 2, page: 1, pageSize: 1000, lines: ['470035', '470036'].map((item) => ({
          item, description: 'Nido', storageLocation: 'A003', averageSale: 1.5, stock: 3, reorderPoint: 4, fillUpLevel: 14, packageSize: 1, quantity: 10 })) }))
      if (p === `DemandPlanning/Runs/${id}/Release/Lines`) {
        const lines = id === RUN ? TYPED : PLAIN
        return route.fulfill(envelope({ total: lines.length, page: 1, pageSize: 1000, lines }))
      }
    }
    if (p === 'DemandPlanning/Outcomes/Lines') return route.fulfill(envelope({ total: OUT.length, page: 1, pageSize: 1000, lines: OUT }))
    if (p === 'DemandPlanning/Outcomes') return route.fulfill(envelope({ day: '2026-12-03', nightStatus: '', warehouses: [] }))
    if (p === 'DemandPlanning/Unmet') return route.fulfill(envelope({ from: '', to: '', warehouse: '', days: [], topItems: [] }))
    return route.fulfill(envelope([]))
  })
  return { context, page, errors, calls }
}

const MANUAL = `${BASE}/demand-planning/other-orders/manual`
const ALL = ['DemandPlanning:03', 'DemandPlanning:02', 'DemandPlanningOtherOrders:03', 'DemandPlanningOtherOrders:01', 'DemandPlanningOtherOrders:02']

for (const dir of ['ltr', 'rtl']) {
  console.log(`\n── ${dir.toUpperCase()} ──`)

  // 1. no view grant
  {
    const { context, page, errors, calls } = await open(dir, ['DemandPlanning:03', 'DemandPlanningOtherOrders:01'])
    await page.goto(MANUAL)
    await page.waitForTimeout(1200)
    check(`${dir}: without the view grant, no Manual orders leaf`, (await page.locator('nav a[href="/demand-planning/other-orders/manual"]').count()) === 0)
    check(`${dir}: without the view grant, the page is denied and nothing is read`, (await page.locator('[data-dp-manual]').count()) === 0 && calls.extra === 0)
    check(`${dir}: no page errors (denied)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 2 + 3a. the author: enters an order; Send needs a reason; no Approve on their own draft
  {
    const { context, page, errors, calls } = await open(dir, ['DemandPlanningOtherOrders:03', 'DemandPlanningOtherOrders:01', 'DemandPlanningOtherOrders:02'])
    await page.goto(MANUAL)
    await page.locator('[data-dp-manual-orders]').waitFor()
    // The rail opens a group on a click; the leaf sits in Demand planning > Other orders, and the crumb names both.
    await page.locator('nav').getByText('Demand planning', { exact: false }).first().click()
    const sub = page.locator('nav').getByText('Other orders', { exact: true })
    if ((await page.locator('nav a[href="/demand-planning/other-orders/manual"]').count()) === 0 && (await sub.count()) > 0) await sub.first().click()
    check(`${dir}: the Other orders group shows the Manual orders leaf`, (await page.locator('nav a[href="/demand-planning/other-orders/manual"]').count()) === 1)
    check(`${dir}: page direction`, (await page.evaluate(() => document.documentElement.dir || 'ltr')) === dir)
    await page.locator('[data-dp-manual-new]').click()
    await page.locator('[data-dp-manual-wh]').fill('dr01')
    await page.locator('[data-dp-manual-lines]').fill('p740\t470035\t6\n1238 470036 4')
    check(`${dir}: without a reason Send is disabled and the reason is named`,
      (await page.locator('[data-dp-manual-send]').isDisabled()) && (await page.locator('[data-dp-manual-block="reason"]').count()) === 1)
    await page.locator('[data-dp-manual-reason]').fill('Ramadan display, two stores')
    check(`${dir}: with a reason Send is enabled`, !(await page.locator('[data-dp-manual-send]').isDisabled()))
    await page.screenshot({ path: `${SHOTS}/${dir}-editor.png`, fullPage: true })
    await page.locator('[data-dp-manual-send]').dblclick()
    await page.locator('[data-dp-manual-order]').waitFor()
    const body = calls.posts[0]
    check(`${dir}: sent once, with its warehouse, reason and lines`,
      calls.posts.length === 1 && body.warehouse === 'DR01' && body.reason === 'Ramadan display, two stores' && body.lines.length === 2 && body.lines[0].store === 'P740' && body.lines[1].qty === 4,
      JSON.stringify(calls.posts))
    check(`${dir}: 🚩 its author does not see Approve, and is told another planner approves it`,
      (await page.locator('[data-dp-manual-approve]').count()) === 0 && (await page.locator('[data-dp-manual-own]').count()) === 1)
    check(`${dir}: the draft's lines wait for approval`, (await page.locator('[data-dp-line-where="draft"]').count()) === 2)
    check(`${dir}: no page errors (author)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 3b + 4. another planner approves; an approved order's lines show the run or the wait
  {
    const { context, page, errors, calls } = await open(dir, ['DemandPlanningOtherOrders:03', 'DemandPlanningOtherOrders:02'], 'approver')
    await page.goto(MANUAL)
    await page.locator('[data-dp-manual-orders]').waitFor()
    check(`${dir}: a reader without the enter grant has no New order`, (await page.locator('[data-dp-manual-new]').count()) === 0)
    await page.locator('[data-dp-manual-orders] .ag-row').first().click()
    await page.locator('[data-dp-manual-approve]').waitFor()
    await page.locator('[data-dp-manual-approve]').click()
    await page.waitForTimeout(500)
    check(`${dir}: another planner approves, once`, calls.approves === 1)
    await page.locator('[data-dp-manual-orders] .ag-row').nth(1).click()
    await page.locator(`[data-dp-manual-order="${APPROVED.extraOrderId}"]`).waitFor()
    await page.waitForTimeout(300)
    const drawn = page.locator('[data-dp-line-where="drawn"]')
    check(`${dir}: a drawn line names its run and links to its release`,
      (await drawn.count()) === 1 && (await drawn.getAttribute('href')) === `/demand-planning/runs/${RUN}/release` && (await drawn.innerText()).includes(RUN))
    check(`${dir}: an approved, undrawn line waits for the store's next release`, (await page.locator('[data-dp-line-where="waiting"]').count()) === 1)
    await page.screenshot({ path: `${SHOTS}/${dir}-approved.png`, fullPage: true })
    check(`${dir}: no page errors (approver)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 5. the order type on the Release and Unmet demand pages
  {
    const { context, page, errors } = await open(dir, ALL)
    await page.goto(`${BASE}/demand-planning/runs/${RUN_PLAIN}/order`)
    await page.locator('[data-dp-order-lines="P740"] .ag-row').first().waitFor()
    await page.waitForTimeout(500)
    check(`${dir}: 🚩 an order whose release has no extra order shows no type filter or column`,
      (await page.locator('[data-dp-order-type]').count()) === 0 && (await page.locator('[data-dp-order-lines] .ag-header-cell[col-id="orderType"]').count()) === 0)
    await page.goto(`${BASE}/demand-planning/runs/${RUN}/order`)
    await page.locator('[data-dp-order-type]').waitFor()
    await page.waitForTimeout(300)
    check(`${dir}: the Order page types its lines and lists the line the run did not order apart`,
      (await page.locator('[data-dp-order-lines="P740"] .ag-row').count()) === 2 && (await page.locator('[data-dp-order-extra-only] .ag-row').count()) === 1)
    await page.locator('[data-dp-order-type]').selectOption('Manual')
    await page.waitForTimeout(300)
    check(`${dir}: on the Order page Manual keeps the merged line and the manual-only line`,
      (await page.locator('[data-dp-order-lines="P740"] .ag-row').count()) === 1 && (await page.locator('[data-dp-order-extra-only] .ag-row').count()) === 1)
    await page.screenshot({ path: `${SHOTS}/${dir}-order.png`, fullPage: true })
    await page.goto(`${BASE}/demand-planning/runs/${RUN_PLAIN}/release`)
    await page.locator('[data-dp-release-lines] .ag-row').first().waitFor()
    check(`${dir}: 🚩 a release with no extra order shows no type filter and no type column`,
      (await page.locator('[data-dp-order-type]').count()) === 0 && (await page.locator('[data-dp-release-lines] [col-id="orderType"]').count()) === 0)
    await page.goto(`${BASE}/demand-planning/runs/${RUN}/release`)
    await page.locator('[data-dp-order-type]').waitFor()
    await page.waitForTimeout(300)
    check(`${dir}: the type chosen on Order is Release's: its type column, the manual lines only`,
      (await page.locator('[data-dp-order-type]').inputValue()) === 'Manual' && (await page.locator('[data-dp-release-lines] .ag-row').count()) === 2 && (await page.locator('[data-dp-release-lines] .ag-header-cell[col-id="orderType"]').count()) === 1)
    await page.locator('[data-dp-order-type]').selectOption('')
    await page.waitForTimeout(300)
    check(`${dir}: All types shows every line`, (await page.locator('[data-dp-release-lines] .ag-row').count()) === 3)
    const merged = await page.locator('[data-dp-release-lines] .ag-row[row-id="P740|470036"] [col-id="orderType"]').innerText()
    const extra = await page.locator('[data-dp-release-lines] .ag-row[row-id="P740|470036"] [col-id="extraQty"]').innerText()
    const regular = await page.locator('[data-dp-release-lines] .ag-row[row-id="P740|470036"] [col-id="regularQty"]').innerText()
    check(`${dir}: a merged line names both types and shows its regular and extra quantities apart`, merged.includes('+') && regular.trim() === '4' && extra.trim() === '6', `${merged} ${regular} ${extra}`)
    await page.locator('[data-dp-order-type]').selectOption('Manual')
    await page.waitForTimeout(300)
    check(`${dir}: the filter narrows to the lines holding the type`, (await page.locator('[data-dp-release-lines] .ag-row').count()) === 2)
    await page.screenshot({ path: `${SHOTS}/${dir}-release.png`, fullPage: true })
    await page.goto(`${BASE}/demand-planning/unmet`)
    await page.locator('[data-dp-order-type]').waitFor()
    await page.waitForTimeout(300)
    check(`${dir}: the type chosen on Release is Unmet demand's, and narrows its lines`,
      (await page.locator('[data-dp-order-type]').inputValue()) === 'Manual' && (await page.locator('[data-dp-delivery-lines] .ag-row').count()) === 1)
    await page.screenshot({ path: `${SHOTS}/${dir}-unmet.png`, fullPage: true })
    check(`${dir}: no page errors (type)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
}

await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
