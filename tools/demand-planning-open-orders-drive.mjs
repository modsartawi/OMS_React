// Demand planning — open orders on the Order page (oms 1024; BackOffice spec 4714, ticket 4721).
//
// Drives the REAL app in Chromium against a STUB of SIS.Api's order and open-order doors (as `DemandPlanningOrders`
// answers them). In LTR and RTL it asserts:
//   1. without `DemandPlanning:03`: the denied card, no order or open-order call;
//   2. the warehouse Off (the 4721 fields present, mode `Off`): the nine columns of before, no mode line, no filter, no
//      open-order list and no `OpenOrders` call;
//   3. Shadow: the open and the reduced quantity beside the ordered one, the ordered one named as the file's, the store's
//      reduced units; Export downloads the server's file, which carries the ORDERED quantity, not the reduced one;
//   4. the filter keeps only the lines the open orders change;
//   5. the open orders not counted are listed (`old=true`, the store), each with its reason (too old / SAP made no delivery),
//      and their quantity is not in the line's open quantity;
//   6. On: today's quantity shows beside the one the file carries;
//   7. right to left (the app's `lng` stays `en` and Arabic text shows where i18n is switched to it; the Arabic labels
//      are proven present by `open-orders.test.ts`); no raw locale key; no page errors.
//
//   1. run the app:  npx vite --port 5243 --strictPort   (or, steadier on a busy box: `VITE_API_BASE=/api/ npx vite build
//      --outDir <tmp>` then `npx vite preview --port 5243 --outDir <tmp>`; from Git Bash set MSYS_NO_PATHCONV=1)
//   2. DRIVE_PORT=5243 node tools/demand-planning-open-orders-drive.mjs   (PLAYWRIGHT_FROM / PLAYWRIGHT_CHANNEL as in the others)
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync } from 'node:fs'
import { permissions } from './permissions-stub.mjs'
const require = createRequire(process.env.PLAYWRIGHT_FROM || 'C:/Playground/frontend/package.json')
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5231}`
const SHOTS = 'tools/.demand-planning-open-orders-shots'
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

const RUN = '01JDP4714RUN0000000000001'
const run = {
  runId: RUN, day: '2026-12-04', orderKind: 'regular', warehouse: 'DR01', storageLocation: 'A003', orderNumber: 'AO000132555',
  startedBy: 'MSARTAWI', status: 'done', addedTime: '2026-12-04T08:05:13', finishedTime: '2026-12-04T08:21:40', storeCount: 1,
  waiting: 0, running: 0, done: 1, failed: 0, lines: 3, stores: [],
}
// Item 1000001: 12 today, 6 on the way inside the limit -> 6 (the 20 of the 10-day-old order is NOT counted).
// Item 1000002: nothing open. Item 1000003: 2 open, rounded back to the same pack -> unchanged.
const lines = (mode) => {
  const on = mode === 'On'
  const l = (item, description, desktop, open, reduced) => ({
    item, description, storageLocation: 'A003', averageSale: 1.5, stock: 2, reorderPoint: 4, fillUpLevel: 12, packageSize: 6,
    quantity: on ? reduced : desktop, openOrderMode: mode, openOrderQty: mode === 'Off' ? 0 : open, desktopQuantity: desktop,
    reducedQuantity: mode === 'Off' ? desktop : reduced,
  })
  return [l('1000001', 'حليب نيدو ٤٠٠ غرام', 12, 6, 6), l('1000002', 'Panadol extra 24 tablets', 24, 0, 24), l('1000003', 'Vitamin C 1000', 6, 2, 6)]
}
const store = (mode) => ({ store: 'P740', lines: 3, units: mode === 'On' ? 36 : 42, openOrderMode: mode, desktopUnits: 42, reducedUnits: mode === 'Off' ? 42 : 36 })
const OLD = [
  { store: 'P740', item: '1000001', description: 'حليب نيدو ٤٠٠ غرام', document: '4500012345', line: '00010', supplyingPlant: 'DR01', createdOn: '2026-11-24', ageDays: 10, orderedQty: 20, deliveredQty: 20, issuedQty: 0, openQty: 20, isCounted: false, reason: 'TooOld' },
  { store: 'P740', item: '1000002', description: 'Panadol extra 24 tablets', document: '4500012399', line: '00020', supplyingPlant: 'DR01', createdOn: '2026-12-01', ageDays: 3, orderedQty: 12, deliveredQty: 0, issuedQty: 0, openQty: 12, isCounted: false, reason: 'NoDelivery' },
]
// The desktop's file for P740 in Shadow: the ORDERED quantity (12), not the reduced (6).
const FILE = '1\t20261204\tZUB\t1000\tINT\tINT\tDR01\t10\t0000000000001000001\t\tP740\t12.00\tEA\t\t\t\tA003\r\n'

const browser = await chromium.launch(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {})

async function open(dir, keys, mode) {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1100 }, acceptDownloads: true })
  const page = await context.newPage()
  const errors = []
  const calls = { order: 0, openOrders: [] }
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && !/status of 4\d\d|WebSocket connection to 'ws:/.test(m.text()) && errors.push(m.text()))
  await page.addInitScript(({ d }) => {
    localStorage.setItem('oms.locale', d === 'rtl' ? 'ar' : 'en')
    localStorage.setItem('oms.railExpanded', 'true')
  }, { d: dir })
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    const p = url.pathname.split('/api/')[1]
    const method = route.request().method()
    if (p === 'Auth/Me') return route.fulfill(envelope({ authenticated: true, userId: 'msartawi', currentStoreCode: 'P001' }))
    if (p === 'Auth/Permissions') return route.fulfill(permissions(keys))
    if (p === `DemandPlanning/Runs/${RUN}`) return route.fulfill(envelope(run))
    if (p === `DemandPlanning/Runs/${RUN}/Release`) return route.fulfill(envelope({ mode: 'Off', released: false, reasons: {} }))
    if (p === `DemandPlanning/Runs/${RUN}/Order`) {
      calls.order++
      return route.fulfill(envelope([store(mode)]))
    }
    if (p === `DemandPlanning/Runs/${RUN}/Order/P740`) {
      calls.order++
      return route.fulfill(envelope({ store: 'P740', total: 3, page: 1, pageSize: 1000, lines: lines(mode) }))
    }
    if (p === `DemandPlanning/Runs/${RUN}/OpenOrders`) {
      calls.openOrders.push(url.search)
      const old = url.searchParams.get('old') === 'true'
      return route.fulfill(envelope({ total: old ? OLD.length : 0, page: 1, pageSize: 1000, lines: old ? OLD : [] }))
    }
    if (p === `DemandPlanning/Runs/${RUN}/Export` && method === 'POST')
      return route.fulfill({ status: 200, contentType: 'text/plain', headers: { 'Content-Disposition': 'attachment; filename=DR01_A003_20261204.txt' }, body: FILE })
    return route.fulfill(envelope([]))
  })
  return { context, page, errors, calls }
}

const headers = (page, grid) =>
  page.locator(`${grid} .ag-header-cell`).evaluateAll((cells) => cells.map((c) => c.getAttribute('col-id')))
const cell = (page, grid, item, col) => page.locator(`${grid} .ag-row[row-id="${item}"] [col-id="${col}"]`).first().innerText()
const GRID = '[data-dp-order-lines="P740"]'
const ORDER = `/demand-planning/runs/${RUN}/order`

for (const dir of ['ltr', 'rtl']) {
  console.log(`\n── ${dir.toUpperCase()} ──`)

  // 1. denied
  {
    const { context, page, errors, calls } = await open(dir, ['Orders:03'], 'Shadow')
    await page.goto(`${BASE}${ORDER}`)
    await page.waitForTimeout(800)
    const denied = dir === 'rtl' ? await page.locator('[data-screen-gate], main').innerText() : await page.locator('main').innerText()
    check(`${dir} 1 denied: no order, no open orders`, calls.order === 0 && calls.openOrders.length === 0, JSON.stringify(calls))
    check(`${dir} 1 denied: no lines grid`, (await page.locator(GRID).count()) === 0 && denied.length > 0)
    check(`${dir} 1 no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 2. Off: as before
  {
    const { context, page, errors, calls } = await open(dir, ['DemandPlanning:03', 'DemandPlanning:06'], 'Off')
    await page.goto(`${BASE}${ORDER}`)
    await page.waitForSelector(`${GRID} .ag-row[row-index="0"]`)
    await page.waitForTimeout(400)
    const cols = await headers(page, GRID)
    check(`${dir} 2 off: the nine columns of before`, cols.join() === 'item,description,storageLocation,averageSale,stock,reorderPoint,fillUpLevel,packageSize,quantity', cols.join())
    check(`${dir} 2 off: no mode line, no filter`, (await page.locator('[data-dp-open-mode]').count()) === 0 && (await page.locator('[data-dp-changed-only]').count()) === 0)
    check(`${dir} 2 off: no open-order list, no call`, (await page.locator('[data-dp-open-orders]').count()) === 0 && calls.openOrders.length === 0)
    check(`${dir} 2 off: no reduced units on the store`, (await page.locator('[data-dp-store-reduced]').count()) === 0)
    check(`${dir} 2 off: three lines`, (await page.locator(`${GRID} .ag-row`).count()) === 3)
    await page.screenshot({ path: `${SHOTS}/${dir}-off.png`, fullPage: true })
    check(`${dir} 2 no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 3-5. Shadow
  {
    const { context, page, errors, calls } = await open(dir, ['DemandPlanning:03', 'DemandPlanning:06'], 'Shadow')
    await page.goto(`${BASE}${ORDER}`)
    await page.waitForSelector(`${GRID} .ag-row[row-index="0"]`)
    await page.waitForSelector('[data-dp-open-orders-grid="P740"] .ag-row[row-index="1"]')
    const cols = await headers(page, GRID)
    check(`${dir} 3 shadow: open and reduced beside the ordered`, cols.slice(-3).join() === 'quantity,openOrderQty,reducedQuantity', cols.join())
    const qHead = await page.locator(`${GRID} .ag-header-cell[col-id="quantity"]`).innerText()
    check(`${dir} 3 shadow: the ordered one is the file's`, qHead.includes('الملف') || qHead.includes('in the file'), qHead)
    check(
      `${dir} 3 shadow: 12 ordered, 6 open, 6 reduced`,
      [await cell(page, GRID, '1000001', 'quantity'), await cell(page, GRID, '1000001', 'openOrderQty'), await cell(page, GRID, '1000001', 'reducedQuantity')].join() === '12,6,6',
    )
    check(`${dir} 3 shadow: the store's reduced units`, (await page.locator('[data-dp-store-reduced="P740"]').innerText()).includes('36'))
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('[data-dp-export]').click()])
    const saved = readFileSync(await download.path(), 'utf8')
    check(`${dir} 3 shadow: the export carries the ordered quantity (12), not the reduced (6)`, saved === FILE && saved.split('\t')[11] === (await cell(page, GRID, '1000001', 'quantity')) + '.00')
    await page.screenshot({ path: `${SHOTS}/${dir}-shadow.png`, fullPage: true })

    // 5. not counted
    check(`${dir} 5 asked for the store's old lines`, calls.openOrders.some((q) => /store=P740/.test(q) && /old=true/.test(q)), calls.openOrders.join(' '))
    const reasons = [await cell(page, '[data-dp-open-orders-grid="P740"]', '4500012345/00010', 'reason'), await cell(page, '[data-dp-open-orders-grid="P740"]', '4500012399/00020', 'reason')]
    check(
      `${dir} 5 listed with the reason: too old / no delivery`,
      (reasons[0].includes('أقدم') && reasons[1].includes('تسليم')) || (reasons[0] === 'Older than the limit' && reasons[1] === 'SAP made no delivery'),
      reasons.join(' | '),
    )
    check(`${dir} 5 the old 20 is not in the line's open quantity`, (await cell(page, GRID, '1000001', 'openOrderQty')) === '6')

    // 4. filter
    await page.locator('[data-dp-changed-only]').click()
    await page.waitForTimeout(300)
    const ids = await page.locator(`${GRID} .ag-row`).evaluateAll((rs) => rs.map((r) => r.getAttribute('row-id')).sort())
    check(`${dir} 4 filter: only the line the open orders change`, ids.join() === '1000001', ids.join())
    await page.screenshot({ path: `${SHOTS}/${dir}-shadow-filtered.png`, fullPage: true })
    await page.locator('[data-dp-changed-only]').click()
    await page.waitForTimeout(300)
    check(`${dir} 4 filter off: three lines again`, (await page.locator(`${GRID} .ag-row`).count()) === 3)

    // 7. direction, and no raw key
    const text = await page.locator('[data-dp-order]').innerText()
    check(`${dir} 7 no raw locale key`, !/(openOrders|order\.col)\./.test(text))
    const htmlDir = await page.evaluate(() => document.documentElement.dir || getComputedStyle(document.body).direction)
    check(`${dir} 7 direction`, htmlDir === dir, htmlDir)
    check(`${dir} 7 no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 6. On
  {
    const { context, page, errors } = await open(dir, ['DemandPlanning:03'], 'On')
    await page.goto(`${BASE}${ORDER}`)
    await page.waitForSelector(`${GRID} .ag-row[row-index="0"]`)
    const cols = await headers(page, GRID)
    check(`${dir} 6 on: today's quantity beside the one sent`, cols.slice(-3).join() === 'quantity,openOrderQty,desktopQuantity', cols.join())
    check(`${dir} 6 on: 6 sent, 12 today`, [await cell(page, GRID, '1000001', 'quantity'), await cell(page, GRID, '1000001', 'desktopQuantity')].join() === '6,12')
    await page.screenshot({ path: `${SHOTS}/${dir}-on.png`, fullPage: true })
    check(`${dir} 6 no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
}

await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
