// Demand planning — Order drive (oms 1019; BackOffice spec 4700, ticket 4704).
//
// Drives the REAL app in Chromium against a STUB of SIS.Api's order and store-list doors (as `DemandPlanningOrders` and
// `DemandPlanningStoreLists` answer them). In LTR and RTL it asserts:
//   1. a store with 600 lines: the grid draws only the rows in view, and scrolling reaches the last line;
//   2. Export downloads the file the server returns, under the server's name (`DR01_A003_20261204.txt`), bytes unchanged;
//   3. without `DemandPlanning:06` there is no Export;
//   4. a saved list is made, picked (it fills the paste box), renamed and deleted (asked once) by its owner;
//   5. no page errors.
//
//   1. run the app:  npx vite --port 5231 --strictPort
//   2. node tools/demand-planning-order-drive.mjs   (PLAYWRIGHT_FROM / PLAYWRIGHT_CHANNEL as in demand-planning-runs-drive)
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync } from 'node:fs'
import { permissions } from './permissions-stub.mjs'
const require = createRequire(process.env.PLAYWRIGHT_FROM || 'C:/Playground/frontend/package.json')
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5231}`
const SHOTS = 'tools/.demand-planning-order-shots'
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

const RUN = '01JDP4700RUN0000000000002'
const run = {
  runId: RUN, day: '2026-12-04', orderKind: 'regular', warehouse: 'DR01', storageLocation: 'A003', orderNumber: 'AO000132102',
  startedBy: 'MSARTAWI', status: 'done', addedTime: '2026-12-04T08:05:13', finishedTime: '2026-12-04T08:21:40', storeCount: 2,
  waiting: 0, running: 0, done: 2, failed: 0, lines: 640, stores: [],
}
const LINES = Array.from({ length: 600 }, (_, i) => ({
  item: String(1000001 + i), description: i % 7 === 0 ? 'حليب نيدو ٤٠٠ غرام' : `Item number ${i + 1} with a long description`, storageLocation: 'A003',
  averageSale: 0.25 + i / 1000, stock: i % 5, reorderPoint: 3.5, fillUpLevel: 9.25, packageSize: 1, quantity: 600 - i,
}))
const FILE = '1\t20261204\tZUB\t1000\tINT\tINT\tDR01\t10\t0000000000001000001\t\tP740\t6.00\tEA\t\t\t\tA003\r\n'

const browser = await chromium.launch(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {})

async function open(dir, keys) {
  const context = await browser.newContext({ viewport: { width: 1500, height: 1000 }, acceptDownloads: true })
  const page = await context.newPage()
  const errors = []
  const lists = []
  let n = 0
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
    if (p === 'Auth/Me') return route.fulfill(envelope({ authenticated: true, userId: 'msartawi', currentStoreCode: 'P001' }))
    if (p === 'Auth/Permissions') return route.fulfill(permissions(keys))
    if (p === 'DemandPlanning/Warehouses') return route.fulfill(envelope([{ warehouse: 'DR01', storageLocations: [{ storageLocation: 'A003', description: 'Milk' }] }]))
    if (p === 'DemandPlanning/Runs' && method === 'GET') return route.fulfill(envelope([]))
    if (p === `DemandPlanning/Runs/${RUN}`) return route.fulfill(envelope(run))
    if (p === `DemandPlanning/Runs/${RUN}/Order`) return route.fulfill(envelope([{ store: '1238', lines: 40, units: 120 }, { store: 'P740', lines: 600, units: 180300 }]))
    if (p === `DemandPlanning/Runs/${RUN}/Order/P740`) return route.fulfill(envelope({ store: 'P740', total: 600, page: 1, pageSize: 1000, lines: LINES }))
    if (p === `DemandPlanning/Runs/${RUN}/Order/1238`) return route.fulfill(envelope({ store: '1238', total: 40, page: 1, pageSize: 1000, lines: LINES.slice(0, 40) }))
    if (p === `DemandPlanning/Runs/${RUN}/Export` && method === 'POST')
      return route.fulfill({ status: 200, contentType: 'text/plain', headers: { 'Content-Disposition': 'attachment; filename=DR01_A003_20261204.txt' }, body: FILE })
    if (p === 'DemandPlanning/StoreLists' && method === 'GET') return route.fulfill(envelope(lists))
    if (p === 'DemandPlanning/StoreLists' && method === 'POST') {
      const body = JSON.parse(route.request().postData())
      const list = { listId: `L${++n}`, name: body.name, stores: body.stores, updatedTime: '2026-12-04T09:00:00' }
      lists.push(list)
      return route.fulfill(envelope(list))
    }
    if (p.startsWith('DemandPlanning/StoreLists/')) {
      const id = p.split('/').pop()
      const i = lists.findIndex((l) => l.listId === id)
      if (method === 'PUT') {
        const body = JSON.parse(route.request().postData())
        lists[i] = { ...lists[i], ...body }
        return route.fulfill(envelope(lists[i]))
      }
      if (method === 'DELETE') {
        lists.splice(i, 1)
        return route.fulfill(envelope(true))
      }
    }
    return route.fulfill(envelope([]))
  })
  return { context, page, errors, lists }
}

for (const dir of ['ltr', 'rtl']) {
  console.log(`\n── ${dir.toUpperCase()} ──`)

  // 1-2. the order, view and run
  {
    const { context, page, errors } = await open(dir, ['DemandPlanning:03', 'DemandPlanning:06'])
    await page.goto(`${BASE}/demand-planning/runs/${RUN}/order`)
    await page.locator('[data-dp-order-store="P740"]').click()
    await page.waitForSelector('[data-dp-order-lines="P740"] .ag-row[row-index="0"]')
    const drawn = await page.locator('[data-dp-order-lines="P740"] .ag-row').count()
    if (process.env.DRIVE_DEBUG) console.log(await page.locator('[data-dp-order-lines="P740"]').evaluate((el) => [...new Set([...el.querySelectorAll('[class*=viewport]')].map((e) => e.className))].join(' | ')))
    check(`${dir} 1 600 lines: only the rows in view are drawn`, drawn > 5 && drawn < 80, `${drawn} rows in the DOM`)
    await page.locator('[data-dp-order-lines="P740"] .ag-body-vertical-scroll-viewport').evaluate((el) => (el.scrollTop = el.scrollHeight))
    await page.waitForTimeout(400)
    const last = await page.locator('[data-dp-order-lines="P740"] [row-index="599"]').count()
    check(`${dir} 1 600 lines: scrolling reaches the last line`, last > 0)
    check(`${dir} 1 600 lines: the heading counts them`, (await page.locator('[data-dp-order]').innerText()).includes('600'))
    await page.screenshot({ path: `${SHOTS}/${dir}-order.png`, fullPage: true })

    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('[data-dp-export]').click()])
    check(`${dir} 2 export: the server's name`, download.suggestedFilename() === 'DR01_A003_20261204.txt', download.suggestedFilename())
    const saved = readFileSync(await download.path(), 'utf8')
    check(`${dir} 2 export: the bytes unchanged`, saved === FILE)
    check(`${dir} 5 no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 3. view only
  {
    const { context, page, errors } = await open(dir, ['DemandPlanning:03'])
    await page.goto(`${BASE}/demand-planning/runs/${RUN}/order`)
    await page.waitForSelector('[data-dp-order-store="P740"]')
    check(`${dir} 3 view only: no Export`, (await page.locator('[data-dp-export]').count()) === 0)
    check(`${dir} 3 no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 4. saved lists on the Runs page
  {
    const { context, page, errors, lists } = await open(dir, ['DemandPlanning:03', 'DemandPlanning:06'])
    await page.goto(`${BASE}/demand-planning/runs`)
    await page.waitForSelector('[data-dp-lists]')
    await page.locator('[data-dp-stores]').fill('P740\n1238')
    await page.locator('[data-dp-list-name]').fill('موجة الأحد')
    await page.locator('[data-dp-list-save]').click()
    await page.waitForFunction(() => document.querySelector('[data-dp-list]')?.value === 'L1')
    check(`${dir} 4 made`, lists.length === 1 && lists[0].name === 'موجة الأحد' && lists[0].stores.join() === 'P740,1238')

    await page.locator('[data-dp-stores]').fill('')
    await page.locator('[data-dp-list]').selectOption('')
    await page.locator('[data-dp-list]').selectOption('L1')
    check(`${dir} 4 picked: fills the paste box`, (await page.locator('[data-dp-stores]').inputValue()) === 'P740\n1238')

    await page.locator('[data-dp-list-name]').fill('Sunday')
    await page.locator('[data-dp-list-change]').click()
    await page.waitForFunction(() => document.querySelector('[data-dp-list] option[value="L1"]')?.textContent?.includes('Sunday'))
    check(`${dir} 4 renamed`, lists[0].name === 'Sunday')

    await page.locator('[data-dp-list-delete]').click()
    check(`${dir} 4 delete asks once`, lists.length === 1 && (await page.locator('[data-dp-list-delete-confirm]').count()) === 1)
    await page.locator('[data-dp-list-delete-confirm]').click()
    await page.waitForFunction(() => !document.querySelector('[data-dp-list] option[value="L1"]'))
    check(`${dir} 4 deleted`, lists.length === 0)
    await page.screenshot({ path: `${SHOTS}/${dir}-lists.png`, fullPage: true })
    check(`${dir} 5 no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
}

await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
