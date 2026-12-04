// Demand planning — Runs drive (oms 1018; BackOffice spec 4700, ticket 4703).
//
// Drives the REAL app in Chromium against a STUB of SIS.Api's `DemandPlanning/*` run doors (as `DemandPlanningRuns` and
// `DemandPlanningWebEndpoints` answer them). In LTR and RTL it asserts:
//   1. without `DemandPlanning:03`: no menu leaf, the denied card, no run call;
//   2. with `:03` only: the day's runs are drawn, and there is no start form;
//   3. with `:06` too: the start form; a pasted list with a closed and an unknown store is refused and the page names
//      the stores the server named, before any run starts;
//   4. a run started: the toast, the run selected, its stores listed;
//   5. progress refreshes without a reload: the open run is re-read until it is done (2 / 4 → 4 / 4, a failed store
//      with its reason);
//   6. RTL: the page lays out right to left (the app's i18n is pinned to English today and `oms.locale = ar` flips only
//      the direction - `@/core/help/help-lang`; the Arabic strings ship complete, held by `i18n-keys.test.ts`);
//   7. no page errors.
//
//   1. run the app:  npx vite --port 5213 --strictPort
//   2. node tools/demand-planning-runs-drive.mjs
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { permissions } from './permissions-stub.mjs'
// PLAYWRIGHT_FROM: a package.json whose node_modules hold playwright, on a box without C:/Playground (e.g. this repo's).
const require = createRequire(process.env.PLAYWRIGHT_FROM || 'C:/Playground/frontend/package.json')
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5213}`
const SHOTS = 'tools/.demand-planning-runs-shots'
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

const refusal = (code, message, stores) =>
  envelope({ code, stores }, { status: 400, success: false, message, errors: [{ errorMessage: message, errorCode: code, internalErrorCode: null }] })

const DAY = new Date()
const pad = (n) => String(n).padStart(2, '0')
const TODAY = `${DAY.getFullYear()}-${pad(DAY.getMonth() + 1)}-${pad(DAY.getDate())}`

const WAREHOUSES = [
  { warehouse: 'DR01', storageLocations: [{ storageLocation: 'A003', description: 'Milk (A003)' }, { storageLocation: 'A004', description: 'Diaper - A004' }] },
  { warehouse: 'C100', storageLocations: [{ storageLocation: 'C101', description: 'Medicine' }] },
]

const runOf = (over) => ({
  runId: '01JDP4700RUN0000000000001',
  day: TODAY,
  orderKind: 'regular',
  warehouse: 'DR01',
  storageLocation: 'A003',
  orderNumber: 'AO000132101',
  startedBy: 'MSARTAWI',
  status: 'running',
  addedTime: `${TODAY}T08:05:13`,
  finishedTime: '0001-01-01T00:00:00',
  storeCount: 4,
  waiting: 2,
  running: 0,
  done: 2,
  failed: 0,
  lines: 151,
  stores: [],
  ...over,
})

const STORES_MID = [
  { store: 'P740', status: 'done', lines: 80, attempts: 1, error: '' },
  { store: '1238', status: 'done', lines: 71, attempts: 1, error: '' },
  { store: '1275', status: 'waiting', lines: 0, attempts: 0, error: '' },
  { store: 'P340', status: 'waiting', lines: 0, attempts: 0, error: '' },
]
const STORES_END = [
  { store: 'P740', status: 'done', lines: 80, attempts: 1, error: '' },
  { store: '1238', status: 'done', lines: 71, attempts: 1, error: '' },
  { store: '1275', status: 'done', lines: 81, attempts: 1, error: '' },
  { store: 'P340', status: 'failed', lines: 0, attempts: 3, error: 'SAP could not be read: HanaException: timeout reading P340' },
]

// PLAYWRIGHT_CHANNEL: an installed browser (msedge, chrome) where Playwright's own Chromium is not downloaded.
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {})

async function open(dir, keys) {
  const context = await browser.newContext({ viewport: { width: 1500, height: 1000 } })
  const page = await context.newPage()
  const errors = []
  const calls = { runs: 0, one: 0, start: 0, bodies: [] }
  let started = false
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
    if (p === 'DemandPlanning/Warehouses') return route.fulfill(envelope(WAREHOUSES))
    if (p === 'DemandPlanning/Runs' && method === 'POST') {
      calls.start++
      const body = JSON.parse(route.request().postData() || '{}')
      calls.bodies.push(body)
      if (body.stores.includes('X999'))
        return route.fulfill(refusal('DP-RUN-CLOSED-STORES', 'These stores are closed to the auto order: X999.', ['X999']))
      started = true
      return route.fulfill(envelope(runOf({ stores: STORES_MID.map((s) => ({ ...s, status: 'waiting', lines: 0 })), done: 0, waiting: 4, lines: 0 })))
    }
    if (p === 'DemandPlanning/Runs') {
      calls.runs++
      if (!started && keys.includes('DemandPlanning:06')) return route.fulfill(envelope([]))
      // the first reads mid-way, then done: progress without a reload
      return route.fulfill(envelope([calls.runs <= 2 ? runOf() : runOf({ status: 'done', done: 3, failed: 1, waiting: 0, lines: 232, finishedTime: `${TODAY}T08:21:40` })]))
    }
    if (p.startsWith('DemandPlanning/Runs/')) {
      calls.one++
      return route.fulfill(envelope(calls.one <= 1 ? runOf({ stores: STORES_MID }) : runOf({ status: 'done', done: 3, failed: 1, waiting: 0, lines: 232, stores: STORES_END })))
    }
    return route.fulfill(envelope([]))
  })
  return { context, page, errors, calls }
}

const leaves = (page) => page.locator('nav a[href^="/demand-planning/"]').evaluateAll((els) => els.map((e) => e.getAttribute('href')))

for (const dir of ['ltr', 'rtl']) {
  console.log(`\n── ${dir.toUpperCase()} ──`)

  // 1. no view grant
  {
    const { context, page, errors, calls } = await open(dir, ['StockHealth:03'])
    await page.goto(`${BASE}/demand-planning/runs`)
    await page.waitForLoadState('networkidle')
    check(`${dir} 1 denied: no leaf`, (await leaves(page)).length === 0)
    check(`${dir} 1 denied: the denied card`, await page.getByText('No access to demand planning').isVisible())
    check(`${dir} 1 denied: no run call`, calls.runs === 0, String(calls.runs))
    check(`${dir} 1 denied: no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 2. view only
  {
    const { context, page, errors } = await open(dir, ['DemandPlanning:03'])
    await page.goto(`${BASE}/demand-planning/runs`)
    await page.waitForSelector('[data-dp-run]')
    check(`${dir} 2 view: the leaf`, (await leaves(page)).includes('/demand-planning/runs'))
    check(`${dir} 2 view: no start form`, (await page.locator('[data-dp-start]').count()) === 0)
    check(`${dir} 2 view: the run row`, (await page.locator('[data-dp-run]').count()) === 1)
    check(`${dir} 2 view: no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 3-6. view and run
  {
    const { context, page, errors, calls } = await open(dir, ['DemandPlanning:03', 'DemandPlanning:06'])
    await page.goto(`${BASE}/demand-planning/runs`)
    await page.waitForSelector('[data-dp-start]')
    check(`${dir} 6 rtl: the document direction`, (await page.evaluate(() => document.documentElement.dir || 'ltr')) === dir)
    check(`${dir} 6 language: the title`, await page.getByRole('heading', { name: 'Demand planning runs' }).first().isVisible())
    check(`${dir} 3 start: Start waits for a warehouse`, await page.locator('[data-dp-start-button]').isDisabled())

    await page.locator('[data-dp-warehouse]').selectOption('DR01')
    await page.locator('[data-dp-sloc]').selectOption('A003')
    await page.locator('[data-dp-stores]').fill('p740, 1238\nX999')
    await page.locator('[data-dp-start-button]').click()
    await page.waitForSelector('[data-dp-refused-stores]')
    check(`${dir} 3 refused: the closed store is named`, (await page.locator('[data-dp-refused-stores] li').allInnerTexts()).join(',') === 'X999')
    check(`${dir} 3 refused: the codes were sent upper-cased, once each`, JSON.stringify(calls.bodies[0]?.stores) === '["P740","1238","X999"]')
    check(`${dir} 3 refused: no run listed`, (await page.locator('[data-dp-run]').count()) === 0)
    await page.screenshot({ path: `${SHOTS}/${dir}-refused.png`, fullPage: true })

    await page.locator('[data-dp-stores]').fill('P740 1238 1275 P340')
    await page.locator('[data-dp-start-button]').click()
    await page.waitForSelector('[data-dp-run-stores]')
    check(`${dir} 4 started: the run is selected and its stores listed`, (await page.locator('[data-dp-store]').count()) === 4)
    check(`${dir} 4 started: the paste is cleared`, (await page.locator('[data-dp-stores]').inputValue()) === '')
    const before = await page.locator('[data-dp-run]').first().innerText()
    check(`${dir} 5 progress: mid-way`, /2\s*\/\s*4/.test(before), before.replace(/\s+/g, ' '))
    await page.screenshot({ path: `${SHOTS}/${dir}-running.png`, fullPage: true })

    await page.waitForFunction(() => /4\s*\/\s*4/.test(document.querySelector('[data-dp-run]')?.textContent ?? ''), null, { timeout: 20000 })
      .catch(() => null)
    const after = await page.locator('[data-dp-run]').first().innerText()
    check(`${dir} 5 progress: done without a reload`, /4\s*\/\s*4/.test(after), after.replace(/\s+/g, ' '))
    await page.waitForFunction(() => document.querySelectorAll('[data-dp-store]')[0]?.textContent?.includes('P340'), null, { timeout: 20000 })
      .catch(() => null)
    const first = await page.locator('[data-dp-store]').first().innerText()
    check(`${dir} 5 progress: the failed store first, with its reason`, first.includes('P340') && first.includes('SAP could not be read'), first.replace(/\s+/g, ' '))
    const polls = calls.runs
    await page.waitForTimeout(6000)
    check(`${dir} 5 progress: polling stops once done`, calls.runs === polls, `${polls} → ${calls.runs}`)
    await page.screenshot({ path: `${SHOTS}/${dir}-done.png`, fullPage: true })
    check(`${dir} 7 no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
}

await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
