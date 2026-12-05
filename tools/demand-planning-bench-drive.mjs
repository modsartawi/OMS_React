// Demand planning — the test bench, the speed classes and the shadow differences (oms 1049; BackOffice spec 4791).
//
// Drives the REAL app in Chromium against a STUB of SIS.Api's spec-4791 doors (`DemandPlanning/Bench/Runs`,
// `DemandPlanning/SpeedClasses`, `DemandPlanning/Forecast/ShadowDifferences`, and "why"'s `DemandPlanning/Masters/Why`). In LTR
// and RTL it asserts:
//   1. the bench says it changes no order, and that deliveries are assumed on time and in full;
//   2. a period before the history is refused with the date the history starts;
//   3. a done run: two methods in one table, the better figure named in words, the goal sentence; by speed class with the
//      class's label and code;
//   4. a store's speed classes;
//   5. "why" with every mode Off shows nothing new (no speed class, no average line, no shelf-minimum line); with the modes on
//      it shows the class, the average used and the days left out, and "ordered to its shelf minimum";
//   6. the Comparison page: both modes' differences with their totals; the route switched off (404): no section;
//   7. RTL: the document lays out right to left; no raw locale key; no page errors. Screenshots in SHOTS.
//
//   1. run the app:  npx vite --port 5249 --strictPort
//   2. PLAYWRIGHT_FROM=E:/Projects/OMS_React/package.json PLAYWRIGHT_CHANNEL=msedge DRIVE_PORT=5249 node tools/demand-planning-bench-drive.mjs
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { permissions } from './permissions-stub.mjs'
const require = createRequire(process.env.PLAYWRIGHT_FROM || 'C:/Playground/frontend/package.json')
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5249}`
const SHOTS = 'tools/.demand-planning-bench-shots'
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

const score = (over) => ({
  method: 'today', speedClass: 'all', category: 'all', storeItems: 40, lines: 60, units: 900, emptyShelfDays: 40, unitsShort: 25,
  soldUnits: 420, stockUnitsAvg: 300, stockValueAvg: 1200, stockDays: 18, ...over,
})
const BENCH_RUN = {
  benchRunId: '01BENCH', warehouse: 'DR01', from: '2026-10-01T00:00:00', to: '2026-10-30T00:00:00', methods: ['today', 'in-stock-days'],
  state: 'done', startedBy: 'msartawi', addedTime: '2026-12-05T08:00:00', finishedTime: '2026-12-05T08:03:00', error: '', attempts: 1,
  salesFrom: '2024-01-01T00:00:00', stockFrom: null, stores: 2, storeItems: 40, days: 30, note: 'Deliveries arrive on time and in full.',
  scores: [
    score({}),
    score({ method: 'in-stock-days', emptyShelfDays: 28, stockValueAvg: 1250.5, stockUnitsAvg: 310, stockDays: 18.6, units: 950, lines: 62 }),
    score({ speedClass: 'fast', category: 'A', emptyShelfDays: 16, soldUnits: 400, stockUnitsAvg: 160, stockValueAvg: 700 }),
    score({ speedClass: 'slow', category: 'A', emptyShelfDays: 24, soldUnits: 20, stockUnitsAvg: 140, stockValueAvg: 500 }),
    score({ method: 'in-stock-days', speedClass: 'fast', category: 'A', emptyShelfDays: 10, soldUnits: 400, stockUnitsAvg: 170, stockValueAvg: 720 }),
    score({ method: 'in-stock-days', speedClass: 'slow', category: 'A', emptyShelfDays: 18, soldUnits: 20, stockUnitsAvg: 140, stockValueAvg: 530.5 }),
  ],
}
const COUNTS = {
  store: 'P001', night: '2026-12-04T00:00:00', items: 10, stockedItems: 7, stockUnits: 50, stockValue: 400,
  classes: ['fast', 'medium', 'slow', 'rare', 'none', 'new'].map((c, i) => ({ speedClass: c, items: i, stockedItems: i, stockUnits: i * 2, stockValue: i * 10 })),
}
const lastLine = (over = {}) => ({
  day: '2026-12-04T00:00:00', orderNumber: 'AO0001', stock: 2, days: 60, soldQty: 90, averageSale: 1.5, safetyDays: 0, minCover: 7,
  coverDays: 14, leadTime: 2, packSize: 1, rounding: 1, quantity: 4, runId: '01RUN', warehouse: 'DR01', reorderPoint: 10, fillUpLevel: 24,
  openOrderMode: 'Off', openOrderQty: 0, desktopQty: 0, reducedQty: 0, outcome: '', reason: '', sapDocument: '', sapQty: 0, deliveryState: '',
  need: 22, issuedQty: 0, receivedQty: 0, owedQty: 0, expectedStatus: '', expectedOn: null, ...over,
})
const why = (on) => ({
  store: 'P001', item: '100200', day: '2026-12-04', category: 'C1', supplier: 'S1', cluster: 2, warehouses: ['DR01'], settings: [],
  block: null, uplift: null, noLineReason: '',
  lastLine: lastLine(
    on
      ? {
          average: { mode: 'Shadow', used: 'desktop', avgDesktop: 1.5, avgInStock: 2, avgUsed: 1.5, desktopDays: 60, inStockDays: 45, daysLeftOut: 15, unitsLeftOut: 0, fellBack: false, qtyDesktop: 4, qtyInStock: 6 },
          shelfMinimum: { mode: 'On', speedClass: 'slow', shelfMinimum: 3, ruleId: '01RULE', qtyAverage: 2, qtyShelfMinimum: 4, orderedToShelfMinimum: true },
        }
      : { average: null, shelfMinimum: null },
  ),
  speedClass: on ? { night: '2026-12-04T00:00:00', store: 'P001', item: '100200', speedClass: 'slow', pattern: 'steady', ratePerDay: 0.05, soldUnits: 6, weeksSold: 4, inStockDays: 120, stockUnits: 2, stockValue: 8, category: 'C1' } : null,
})
const mode = (over) => ({ runId: '01RUN', mode: 'Shadow', lines: 2, unitsToday: 18, unitsNew: 21, higher: 1, lower: 1, failedStores: 0, rows: [
  { store: 'P001', item: '100200', description: 'بنادول ٥٠٠', speedClass: 'slow', qtyToday: 6, qtyNew: 10 },
  { store: 'P002', item: '100201', description: 'Item 100201', speedClass: '', qtyToday: 12, qtyNew: 11 },
], ...over })

const browser = await chromium.launch(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {})

async function open(dir, opts = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && !/status of 4\d\d|ERR_ADDRESS_IN_USE/.test(m.text()) && errors.push(m.text()))
  await page.addInitScript(({ d }) => {
    localStorage.setItem('oms.locale', d === 'rtl' ? 'ar' : 'en')
    localStorage.setItem('oms.railExpanded', 'true')
  }, { d: dir })
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    const p = url.pathname.split('/api/')[1]
    const method = route.request().method()
    if (p === 'Auth/Me') return route.fulfill(envelope({ authenticated: true, userId: 'msartawi', currentStoreCode: 'P001' }))
    if (p === 'Auth/Permissions') return route.fulfill(permissions(['DemandPlanning:03', 'DemandPlanning:06']))
    if (p === 'DemandPlanning/Warehouses') return route.fulfill(envelope([{ warehouse: 'DR01', storageLocations: [] }]))
    if (p === 'DemandPlanning/Bench/Runs' && method === 'POST')
      return route.fulfill(envelope({ code: 'DP-BENCH-HISTORY', historyFrom: '2025-03-01', neededFrom: '2024-10-01', benchRunId: '01REFUSED' }, {
        status: 400, success: false, message: 'The sales history starts on 2025-03-01.',
        errors: [{ errorCode: 'DP-BENCH-HISTORY', internalErrorCode: '', errorMessage: 'The sales history starts on 2025-03-01.' }],
      }))
    if (p === 'DemandPlanning/Bench/Runs') return route.fulfill(envelope([BENCH_RUN]))
    if (p === 'DemandPlanning/Bench/Runs/01BENCH') return route.fulfill(envelope(BENCH_RUN))
    if (p === 'DemandPlanning/SpeedClasses') return route.fulfill(envelope(COUNTS))
    if (p === 'DemandPlanning/Masters/Why') return route.fulfill(envelope(why(!!opts.modesOn)))
    if (p === 'DemandPlanning/Forecast/ShadowDifferences') {
      if (opts.shadowOff) return route.fulfill(envelope(null, { status: 404, success: false, message: 'Not Found' }))
      return route.fulfill(envelope({ warehouse: 'DR01', day: '2026-12-04', average: mode({}), slowItems: mode({ mode: 'On', unitsToday: 2, unitsNew: 10, higher: 2, lower: 0 }) }))
    }
    if (p === 'DemandPlanning/Comparison') return route.fulfill(envelope(null, { status: 400, success: false, message: 'No release', errors: [{ errorCode: 'DP-CMP-NO-RELEASE', errorMessage: 'No release' }] }))
    return route.fulfill(envelope([]))
  })
  return { context, page, errors }
}

/** Text without the bidi isolates the page puts around each value (`fsi`). */
const plain = (text) => text.replace(/[⁦-⁩]/g, '')
const rawKeys = async (page) => (await page.locator('main').innerText()).match(/\b(bench|speedClass|comparison\.shadow|why\.forecast)\.[a-zA-Z.]+/g) ?? []
const isRtl = (page) => page.evaluate(() => document.documentElement.dir === 'rtl')

for (const dir of ['ltr', 'rtl']) {
  console.log(`\n── ${dir.toUpperCase()} ──`)
  {
    const { context, page, errors } = await open(dir)
    await page.goto(`${BASE}/demand-planning/bench`)
    await page.waitForSelector('[data-dp-bench-runs]')
    check(`${dir} 1 the bench says it changes no order`, /changes no order/.test(await page.locator('[data-dp-bench-no-order]').innerText()))
    check(`${dir} 1 deliveries assumed on time and in full`, /on time and in full/.test(await page.locator('[data-dp-bench-assumption]').innerText()))
    check(`${dir} 7 the document is ${dir}`, (await isRtl(page)) === (dir === 'rtl'))

    // 2. a refused period
    await page.locator('[data-dp-bench-warehouse]').selectOption('DR01')
    await page.locator('[data-dp-bench-from]').fill('2024-10-01')
    await page.locator('[data-dp-bench-to]').fill('2024-10-30')
    await page.locator('[data-dp-bench-go]').click()
    await page.waitForFunction(() => /2025-03-01/.test(document.querySelector('[data-dp-bench-start]')?.textContent ?? ''), null, { timeout: 5000 }).catch(() => {})
    const refusedText = plain(await page.locator('[data-dp-bench-start]').innerText())
    check(`${dir} 2 a refused period shows the date the history starts`, /The sales history starts on 2025-03-01; this period needs it from 2024-10-01/.test(refusedText), refusedText.slice(0, 300))

    // 3. a done run
    await page.locator('[data-dp-bench-run="01BENCH"]').click()
    await page.waitForSelector('[data-dp-bench-totals]')
    const heads = await page.locator('[data-dp-bench-totals] thead th').allInnerTexts()
    check(`${dir} 3 two methods in one table`, heads.includes("Today's calculation") && heads.includes('In-stock days'), heads.join(' | '))
    const better = page.locator('[data-dp-bench-totals] [data-dp-bench-row="emptyShelfDays"] [data-dp-bench-better]')
    check(`${dir} 3 the better figure named in words`, (await better.innerText()).trim() === 'In-stock days is better', await better.innerText())
    const value = page.locator('[data-dp-bench-totals] [data-dp-bench-row="stockValueAvg"] [data-dp-bench-better]')
    check(`${dir} 3 less stock value: today's is better there`, (await value.innerText()).trim() === "Today's calculation is better")
    const verdict = plain(await page.locator('[data-dp-bench-verdict]').innerText())
    check(`${dir} 3 the goal sentence`, /In-stock days leaves 12 fewer empty-shelf days than Today's calculation, holding 4.2% more stock value/.test(verdict), verdict)
    const slowRow = page.locator('[data-dp-bench-groups] [data-dp-bench-row="slow"]')
    check(`${dir} 3 by speed class: label and code`, /Monthly\s*\(slow\)/.test(await slowRow.innerText()), await slowRow.innerText())
    await page.screenshot({ path: `${SHOTS}/bench-${dir}.png`, fullPage: true })

    // 4. speed classes
    await page.locator('[data-dp-speed-class-store]').fill('p001')
    await page.getByRole('button', { name: 'Show', exact: true }).click()
    await page.waitForSelector('[data-dp-speed-class-counts]')
    check(`${dir} 4 a store's classes, every class and a total`, (await page.locator('[data-dp-speed-class-counts] tbody tr').count()) === 7)
    check(`${dir} 7 no raw key on the bench`, (await rawKeys(page)).length === 0, (await rawKeys(page)).join(','))
    check(`${dir} 7 no page errors (bench)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
  // 5. why
  for (const on of [false, true]) {
    const { context, page, errors } = await open(dir, { modesOn: on })
    await page.goto(`${BASE}/demand-planning/why?store=P001&item=100200&day=2026-12-04&run=01RUN`)
    await page.waitForSelector('[data-dp-why-steps]')
    const counts = {
      speedClass: await page.locator('[data-dp-why-place] [data-dp-speed-class]').count(),
      average: await page.locator('[data-dp-why-average]').count(),
      shelf: await page.locator('[data-dp-why-shelf]').count(),
    }
    if (!on) check(`${dir} 5 every mode Off: why shows nothing new`, counts.speedClass + counts.average + counts.shelf === 0, JSON.stringify(counts))
    else {
      check(`${dir} 5 modes on: the speed class`, counts.speedClass === 1)
      const avg = plain(await page.locator('[data-dp-why-average]').innerText())
      check(`${dir} 5 modes on: the average used and the days left out`, /desktop's average ordered: 1.5 over 60 days/.test(avg) && /in-stock average would leave out 15 out-of-stock days/.test(avg), avg)
      const shelf = plain(await page.locator('[data-dp-why-shelf]').innerText())
      check(`${dir} 5 modes on: ordered to its shelf minimum`, /Ordered to its shelf minimum of 3/.test(shelf), shelf)
      await page.screenshot({ path: `${SHOTS}/why-${dir}.png`, fullPage: true })
    }
    check(`${dir} 7 no page errors (why ${on ? 'on' : 'off'})`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
  // 6. comparison
  for (const off of [false, true]) {
    const { context, page, errors } = await open(dir, { shadowOff: off })
    await page.goto(`${BASE}/demand-planning/comparison`)
    await page.waitForSelector('[data-dp-comparison]')
    await page.waitForLoadState('networkidle')
    if (off) check(`${dir} 6 the route off: no shadow section`, (await page.locator('[data-dp-shadow-differences]').count()) === 0)
    else {
      check(`${dir} 6 both modes`, (await page.locator('[data-dp-shadow-mode]').count()) === 2)
      const totals = plain(await page.locator('[data-dp-shadow-mode="average"] [data-dp-shadow-totals]').innerText())
      check(`${dir} 6 the totals each way`, /2 lines differ: 18 units today, 21 with the new calculation. 1 higher, 1 lower/.test(totals), totals)
      check(`${dir} 6 the lines`, (await page.locator('[data-dp-shadow-lines="slowItems"] .ag-row').count()) >= 2)
      check(`${dir} 7 no raw key on the comparison`, (await rawKeys(page)).length === 0, (await rawKeys(page)).join(','))
      await page.screenshot({ path: `${SHOTS}/comparison-${dir}.png`, fullPage: true })
    }
    check(`${dir} 7 no page errors (comparison)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
}

await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
