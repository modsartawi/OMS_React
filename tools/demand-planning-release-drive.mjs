// Demand planning — Release, Unmet demand and Comparison drive (oms 1020; BackOffice spec 4700, tickets 4706-4710).
//
// Drives the REAL app in Chromium against a STUB of SIS.Api's release, comparison and unmet-demand doors (as
// `DemandPlanningReleases`, `DemandPlanningComparison` and `UnmetDemandReads` answer them). In LTR and RTL it asserts:
//   1. a warehouse that is Off: no Release link on the order, and the release page says it is off, with no Preview;
//   2. Preview shows the totals and every reason with its plain label, and the removed lines;
//   3. Confirm asks once, and a double click on the answer sends ONE release; then the page is the kept release;
//   4. the kept release downloads its file under the server's name, bytes unchanged;
//   5. without `DemandPlanning:02` there is no Preview;
//   6. Unmet demand draws its three tables; the comparison says its totals, the unexplained first;
//   7. no page errors.
//
//   1. run the app:  npx vite --port 5231 --strictPort
//   2. node tools/demand-planning-release-drive.mjs   (PLAYWRIGHT_FROM / PLAYWRIGHT_CHANNEL as in demand-planning-runs-drive)
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync } from 'node:fs'
import { permissions } from './permissions-stub.mjs'
const require = createRequire(process.env.PLAYWRIGHT_FROM || 'C:/Playground/frontend/package.json')
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5231}`
const SHOTS = 'tools/.demand-planning-release-shots'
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

const RUN = '01JDP4700RUN0000000000003'
const run = {
  runId: RUN, day: '2026-12-04', orderKind: 'regular', warehouse: 'DR01', storageLocation: 'A003', orderNumber: 'AO000132102',
  startedBy: 'MSARTAWI', status: 'done', addedTime: '2026-12-04T08:05:13', finishedTime: '2026-12-04T08:21:40', storeCount: 2,
  waiting: 0, running: 0, done: 2, failed: 0, lines: 640, stores: [],
}
const REASONS = { OnExcludedList: 12, NoStockAtSupplyingWarehouse: 5, SharedShortStock: 3, Blocked: 1, ZeroedByPercentage: 2 }
const removed = Object.entries(REASONS).flatMap(([reason, n], r) =>
  Array.from({ length: n }, (_, i) => ({
    store: i % 2 ? 'P740' : '1238', item: String(4700000 + r * 100 + i), material: String(700000 + r * 100 + i), sentMaterial: String(700000 + r * 100 + i),
    askedQty: 10, percent: 100, sentQty: reason === 'SharedShortStock' ? 6 : 0, lineType: '013',
    outcome: reason === 'SharedShortStock' ? 'SentReduced' : 'NotSent', reason, stockAtWarehouse: reason === 'SharedShortStock' ? 18 : 0,
    share: reason === 'SharedShortStock' ? 0.6 : reason === 'NoStockAtSupplyingWarehouse' ? 0 : 1,
    otherWarehouse: reason === 'NoStockAtSupplyingWarehouse' ? 'BR01' : '', stockOtherWarehouse: reason === 'NoStockAtSupplyingWarehouse' ? 40 : 0,
  })))
const releaseOf = (mode, released) => ({
  runId: RUN, warehouse: 'DR01', storageLocation: 'A003', mode, method: 'Warehouse', sharing: 'NeedFirst', released,
  releaseId: released ? '01JDPREL' : '', waveCode: released ? 'W49' : '', releasedBy: released ? 'MSARTAWI' : '',
  addedTime: released ? '2026-12-04T10:15:00' : '0001-01-01T00:00:00', lines: 640, sent: 617, removed: 23, reasons: REASONS,
  fileName: released ? 'ALL Order_20261204.txt' : '',
})
const FILE = '1\t20261204\tZUB\t1000\tINT\tINT\tDR01\t10\t000000000000470035\t\tP740\t8.00\tEA\t013\t\t\tA003\tW49\r\n'

const browser = await chromium.launch(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {})

async function open(dir, keys, mode = 'Shadow') {
  const context = await browser.newContext({ viewport: { width: 1500, height: 1000 }, acceptDownloads: true })
  const page = await context.newPage()
  const errors = []
  const state = { released: false, confirms: 0, previews: 0 }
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
    if (p === `DemandPlanning/Runs/${RUN}`) return route.fulfill(envelope(run))
    if (p === `DemandPlanning/Runs/${RUN}/Order`) return route.fulfill(envelope([{ store: '1238', lines: 40, units: 120 }]))
    if (p === `DemandPlanning/Runs/${RUN}/Order/1238`) return route.fulfill(envelope({ store: '1238', total: 0, page: 1, pageSize: 1000, lines: [] }))
    if (p === `DemandPlanning/Runs/${RUN}/Release` && method === 'GET') return route.fulfill(envelope(releaseOf(mode, state.released)))
    if (p === `DemandPlanning/Runs/${RUN}/Release/Preview`) {
      state.previews++
      return route.fulfill(envelope({ release: { ...releaseOf(mode, false), waveCode: 'W49' }, removedTotal: removed.length, removed }))
    }
    if (p === `DemandPlanning/Runs/${RUN}/Release` && method === 'POST') {
      state.confirms++
      await new Promise((r) => setTimeout(r, 400))
      if (state.released) return route.fulfill(envelope(null, { status: 400, success: false, message: 'This run is already released.' }))
      state.released = true
      return route.fulfill(envelope(releaseOf(mode, true)))
    }
    if (p === `DemandPlanning/Runs/${RUN}/Release/Lines`) return route.fulfill(envelope({ total: removed.length, page: 1, pageSize: 1000, lines: removed }))
    if (p === `DemandPlanning/Runs/${RUN}/Release/File`)
      return route.fulfill({ status: 200, contentType: 'text/plain', headers: { 'Content-Disposition': 'attachment; filename="ALL Order_20261204.txt"' }, body: FILE })
    if (p === 'DemandPlanning/Unmet')
      return route.fulfill(envelope({
        from: '2026-11-26', to: '2026-12-02', warehouse: '',
        days: [{ day: '2026-12-02', warehouse: 'DR01', lines: 41, units: 380, value: 5120.5, otherWarehouseHadStock: 6 }],
        topItems: [{ item: '470035', description: 'حليب نيدو ٤٠٠ غرام', lines: 9, stores: 9, units: 120, value: 1500, topStores: [{ store: 'P740', storeName: 'Riyadh 1', lines: 1, units: 30, value: 0 }] }],
      }))
    if (p === 'DemandPlanning/Unmet/OtherWarehouse')
      return route.fulfill(envelope([{ day: '2026-12-02', store: 'P740', item: '470035', description: 'Nido', qty: 30, value: 375, warehouse: 'DR01', reason: 'NoStockAtSupplyingWarehouse', otherWarehouse: 'BR01' }]))
    if (p === 'DemandPlanning/Comparison')
      return route.fulfill(envelope({
        warehouse: 'DR01', day: url.searchParams.get('day'), releaseId: '01JDPREL', runId: RUN, mode: 'Shadow', method: 'Warehouse',
        ourLines: 617, theirLines: 600, same: 590, onlyOurs: 20, onlyTheirs: 4, quantityDifferences: 3, unexplained: 2,
        lines: [
          { store: 'P740', item: '470035', kind: 'QuantityDifference', ourQty: 5, theirQty: 7, reason: '', explained: false, sapDocuments: '4500000001/00010' },
          { store: 'P740', item: '470036', kind: 'OnlyTheirs', ourQty: 0, theirQty: 2, reason: 'NotInOurRun', explained: false, sapDocuments: '4500000002/00010' },
          { store: '1238', item: '470037', kind: 'OnlyOurs', ourQty: 4, theirQty: 0, reason: 'OnExcludedList', explained: true, sapDocuments: '' },
        ],
      }))
    return route.fulfill(envelope([]))
  })
  return { context, page, errors, state }
}

for (const dir of ['ltr', 'rtl']) {
  console.log(`\n── ${dir.toUpperCase()} ──`)

  // 1. Off
  {
    const { context, page, errors } = await open(dir, ['DemandPlanning:03', 'DemandPlanning:06', 'DemandPlanning:02'], 'Off')
    await page.goto(`${BASE}/demand-planning/runs/${RUN}/order`)
    await page.waitForSelector('[data-dp-order-store="1238"]')
    await page.waitForTimeout(300)
    check(`${dir} 1 Off: no Release link on the order`, (await page.locator('[data-dp-release-link]').count()) === 0)
    await page.goto(`${BASE}/demand-planning/runs/${RUN}/release`)
    await page.waitForSelector('[data-dp-release-off]')
    check(`${dir} 1 Off: the page says so`, (await page.locator('[data-dp-release-off]').innerText()).includes('DR01'))
    check(`${dir} 1 Off: no Preview`, (await page.locator('[data-dp-preview]').count()) === 0)
    check(`${dir} 7 no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 2-4. Shadow: preview, confirm once, the file
  {
    const { context, page, errors, state } = await open(dir, ['DemandPlanning:03', 'DemandPlanning:06', 'DemandPlanning:02'])
    await page.goto(`${BASE}/demand-planning/runs/${RUN}/order`)
    await page.locator('[data-dp-release-link]').click()
    await page.waitForSelector('[data-dp-wave]')
    check(`${dir} 2 no wave code: Preview disabled`, await page.locator('[data-dp-preview]').isDisabled())
    await page.locator('[data-dp-wave]').fill('W49')
    await page.locator('[data-dp-preview]').click()
    await page.waitForSelector('[data-dp-preview-lines] .ag-row[row-index="0"]')
    const totals = await page.locator('[data-dp-release-totals]').innerText()
    check(`${dir} 2 totals`, totals.includes('617') && totals.includes('23'), totals)
    const labels = await page.locator('[data-dp-reason]').allInnerTexts()
    const keys = await page.locator('[data-dp-reason]').evaluateAll((els) => els.map((e) => e.getAttribute('data-dp-reason')))
    check(`${dir} 2 every reason labelled, most first`, keys.join() === 'OnExcludedList,NoStockAtSupplyingWarehouse,SharedShortStock,ZeroedByPercentage,Blocked'
      && labels.every((l) => !/[A-Z][a-z]+[A-Z]/.test(l.split('·')[0])), labels.join(' | '))
    check(`${dir} 2 no confirm before it is asked`, (await page.locator('[data-dp-release-confirm]').count()) === 0)
    await page.screenshot({ path: `${SHOTS}/${dir}-preview.png`, fullPage: true })

    await page.locator('[data-dp-release-ask]').click()
    check(`${dir} 3 asks once`, (await page.locator('[data-dp-release-confirm]').count()) === 1 && state.confirms === 0)
    await page.locator('[data-dp-release-confirm]').dblclick()
    await page.waitForSelector('[data-dp-released]')
    check(`${dir} 3 one release sent for a double click`, state.confirms === 1, `${state.confirms} POSTs`)
    check(`${dir} 3 nothing to press again`, (await page.locator('[data-dp-release-confirm], [data-dp-release-ask], [data-dp-preview]').count()) === 0)
    await page.waitForSelector('[data-dp-release-lines] .ag-row[row-index="0"]')
    await page.screenshot({ path: `${SHOTS}/${dir}-released.png`, fullPage: true })

    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('[data-dp-release-file]').click()])
    check(`${dir} 4 file: the server's name`, download.suggestedFilename() === 'ALL Order_20261204.txt', download.suggestedFilename())
    check(`${dir} 4 file: the bytes unchanged`, readFileSync(await download.path(), 'utf8') === FILE)
    check(`${dir} 7 no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 5. view only
  {
    const { context, page, errors } = await open(dir, ['DemandPlanning:03'])
    await page.goto(`${BASE}/demand-planning/runs/${RUN}/release`)
    await page.waitForSelector('[data-dp-release]')
    await page.waitForTimeout(300)
    check(`${dir} 5 view only: no Preview`, (await page.locator('[data-dp-preview]').count()) === 0)
    check(`${dir} 7 no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 6. unmet demand and the comparison
  {
    const { context, page, errors } = await open(dir, ['DemandPlanning:03'])
    await page.goto(`${BASE}/demand-planning/unmet`)
    for (const grid of ['days', 'items', 'other']) await page.waitForSelector(`[data-dp-unmet-${grid}] .ag-row[row-index="0"]`)
    const items = await page.locator('[data-dp-unmet-items]').innerText()
    check(`${dir} 6 unmet: three tables, the stores hurt named`, items.includes('P740') && items.includes('470035'))
    const other = await page.locator('[data-dp-unmet-other]').innerText()
    check(`${dir} 6 unmet: the other warehouse and a plain reason`, other.includes('BR01') && !other.includes('NoStockAtSupplyingWarehouse'))
    await page.screenshot({ path: `${SHOTS}/${dir}-unmet.png`, fullPage: true })

    await page.goto(`${BASE}/demand-planning/comparison`)
    await page.waitForSelector('[data-dp-comparison-lines] .ag-row[row-index="0"]')
    const t = await page.locator('[data-dp-comparison-totals]').innerText()
    check(`${dir} 6 comparison: totals`, ['617', '600', '590', '20', '4', '3'].every((n) => t.includes(n)), t)
    const first = await page.locator('[data-dp-comparison-lines] .ag-row[row-index="0"]').innerText()
    check(`${dir} 6 comparison: unexplained first`, first.includes('470035'))
    await page.screenshot({ path: `${SHOTS}/${dir}-comparison.png`, fullPage: true })
    check(`${dir} 7 no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
}

await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
