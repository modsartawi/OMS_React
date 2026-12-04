// Demand planning — a new store's opening order drive (oms 1037; BackOffice spec 4716, ticket 4742).
//
// Drives the REAL app in a browser against a STUB of SIS.Api's `DemandPlanning/OpeningOrders*` doors. In LTR and RTL it asserts:
//   1. without `DemandPlanningOpening:03`: no Opening orders leaf, the denied card, no opening-order call;
//   2. a store with sales history shows the refusal (`DP-OPEN-HISTORY`), in the page's language, not an empty order;
//   3. a store without one is built; its lines show by category with the days each covers; a quantity that is not whole packs
//      cannot be saved; a whole-pack quantity is saved once;
//   4. chosen lines are released as one part (the ids posted); a released line cannot be chosen for another part; a category
//      is released by its name;
//   5. the part's author does not see Approve; another planner with `:02` approves it, once;
//   6. Finish asks first and says the regular order starts for this store; Yes posts once;
//   7. RTL: the page lays out right to left; 8. no page errors.
//
//   1. run the app:  npx vite --port 5214 --strictPort
//   2. DRIVE_PORT=5214 node tools/demand-planning-opening-drive.mjs
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { permissions } from './permissions-stub.mjs'
const require = createRequire(process.env.PLAYWRIGHT_FROM || 'C:/Playground/frontend/package.json')
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5213}`
const SHOTS = 'tools/.demand-planning-opening-shots'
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
const refused = (code, message) =>
  envelope(null, { status: 400, success: false, message, errors: [{ errorCode: code, internalErrorCode: '', errorMessage: message }] })

const NONE = '0001-01-01T00:00:00'
const ID = '01JDPOPEN00000000000000001'
const RUN = '01JDP4716RUN0000000000009'
const lineOf = (over) => ({
  openingLineId: 'L1', lineNumber: 1, item: '470035', description: 'حليب نيدو ٤٠٠ غرام', category: 'BABY', grade: 1, averageSale: 0.6,
  packSize: 6, proposedQty: 18, qty: 18, removed: false, partOrderId: '', isReleased: false, drawnRunId: '', outcome: '', sentQty: 0, ...over,
})
const partOf = (over) => ({
  extraOrderId: '01JDPXOPART00000000000001', orderType: 'Opening', warehouse: 'DR01', storageLocation: '', state: 'Draft', reasonCode: '',
  reason: 'Opening order of store P900 (cluster C3)', sourceRef: ID, author: 'msartawi', addedTime: '2026-12-04T10:00:00',
  updatedTime: '2026-12-04T10:00:00', approvedBy: '', approvedTime: NONE, cancelledBy: '', cancelledTime: NONE, drawnTime: NONE,
  lineCount: 2, units: 30, drawnLines: 0, lines: [], ...over,
})

/** The stub server's one opening order, changed by the writes it receives. */
function freshOrder() {
  return {
    openingOrderId: ID, store: 'P900', warehouse: 'DR01', cluster: 'C3', coverDays: 30, averageDays: 90, tradingStores: 12, state: 'Open',
    author: 'msartawi', addedTime: '2026-12-04T09:00:00', updatedTime: '2026-12-04T09:00:00', finishedBy: '', finishedTime: NONE,
    lineCount: 6, units: 0, releasedLines: 0, parts: [],
    lines: [
      lineOf({}),
      lineOf({ openingLineId: 'L2', lineNumber: 2, item: '470036', description: 'Pampers size 3, 68 pieces, jumbo pack', averageSale: 0.4, packSize: 4, proposedQty: 12, qty: 12 }),
      lineOf({ openingLineId: 'L3', lineNumber: 3, item: '470037', description: 'Baby wipes', averageSale: 0, packSize: 1, proposedQty: 0, qty: 0 }),
      lineOf({ openingLineId: 'L4', lineNumber: 4, item: '510010', category: 'SKIN', description: 'Cetaphil cleanser 236 ml', grade: 2, averageSale: 0.3, packSize: 3, proposedQty: 9, qty: 9 }),
      lineOf({ openingLineId: 'L5', lineNumber: 5, item: '510011', category: 'SKIN', description: 'Sunscreen SPF 50', grade: 3, averageSale: 0.2, packSize: 2, proposedQty: 6, qty: 6 }),
      lineOf({ openingLineId: 'L6', lineNumber: 6, item: '620001', category: 'VITAMINS', description: 'Vitamin D3 1000 IU', averageSale: 1.1, packSize: 1, proposedQty: 33, qty: 33 }),
    ],
  }
}
const summed = (o) => ({ ...o, units: o.lines.filter((l) => !l.removed).reduce((s, l) => s + l.qty, 0), releasedLines: o.lines.filter((l) => l.isReleased).length })

const browser = await chromium.launch(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {})

async function open(dir, keys, user = 'msartawi', seed = null) {
  const context = await browser.newContext({ viewport: { width: 1500, height: 1000 } })
  const page = await context.newPage()
  const errors = []
  const calls = { opening: 0, generate: [], lines: [], parts: [], approves: 0, finishes: 0 }
  let order = seed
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
    const body = () => JSON.parse(route.request().postData() || '{}')
    if (p === 'Auth/Me') return route.fulfill(envelope({ authenticated: true, userId: user, currentStoreCode: 'P001' }))
    if (p === 'Auth/Permissions') return route.fulfill(permissions(keys))
    if (!p.startsWith('DemandPlanning/OpeningOrders')) return route.fulfill(envelope([]))
    calls.opening++
    const base = `DemandPlanning/OpeningOrders`
    if (p === base && method === 'POST') {
      const b = body()
      calls.generate.push(b)
      if (b.store === 'P001') return route.fulfill(refused('DP-OPEN-HISTORY', `Store P001 has sales history: the regular order orders for it, not an opening order.`))
      order = summed(freshOrder())
      return route.fulfill(envelope(order))
    }
    if (p === base) return route.fulfill(envelope({ total: order ? 1 : 0, page: 1, pageSize: 200, orders: order ? [{ ...order, lines: [], parts: [] }] : [] }))
    if (p === `${base}/${ID}`) return route.fulfill(envelope(order))
    const lineMatch = p.match(/Lines\/([^/]+)$/)
    if (lineMatch && method === 'PUT') {
      const b = body()
      calls.lines.push({ id: lineMatch[1], ...b })
      order = summed({ ...order, lines: order.lines.map((l) => (l.openingLineId === lineMatch[1] ? { ...l, qty: b.qty, removed: b.removed } : l)) })
      return route.fulfill(envelope(order))
    }
    if (p === `${base}/${ID}/Parts`) {
      const b = body()
      calls.parts.push(b)
      const partId = `01JDPXOPART0000000000000${calls.parts.length}`
      const ids = b.lineIds ?? order.lines.filter((l) => l.category === b.category && !l.isReleased && !l.removed && l.qty > 0).map((l) => l.openingLineId)
      const chosen = order.lines.filter((l) => ids.includes(l.openingLineId))
      order = summed({
        ...order,
        lines: order.lines.map((l) => (ids.includes(l.openingLineId) ? { ...l, isReleased: true, partOrderId: partId } : l)),
        parts: [...order.parts, partOf({ extraOrderId: partId, author: user, lineCount: chosen.length, units: chosen.reduce((s, l) => s + l.qty, 0) })],
      })
      return route.fulfill(envelope(order))
    }
    if (p.endsWith('/Approve')) {
      calls.approves++
      const partId = p.split('/Parts/')[1].split('/')[0]
      order = { ...order, parts: order.parts.map((x) => (x.extraOrderId === partId ? { ...x, state: 'Approved', approvedBy: user } : x)) }
      return route.fulfill(envelope(order))
    }
    if (p.endsWith('/Finish')) {
      calls.finishes++
      order = { ...order, state: 'Finished', finishedBy: user, finishedTime: '2026-12-04T12:00:00' }
      return route.fulfill(envelope(order))
    }
    return route.fulfill(envelope(null, { status: 404, success: false }))
  })
  return { context, page, errors, calls, get order() { return order } }
}

const OPENING = `${BASE}/demand-planning/other-orders/opening`
const ENTER = ['DemandPlanningOpening:03', 'DemandPlanningOpening:01', 'DemandPlanningOpening:02']

for (const dir of ['ltr', 'rtl']) {
  console.log(`\n── ${dir.toUpperCase()} ──`)

  // 1. no view grant
  {
    const { context, page, errors, calls } = await open(dir, ['DemandPlanning:03', 'DemandPlanningOtherOrders:03', 'DemandPlanningOpening:01'])
    await page.goto(OPENING)
    await page.waitForTimeout(1200)
    check(`${dir}: without the view grant, no Opening orders leaf`, (await page.locator('nav a[href="/demand-planning/other-orders/opening"]').count()) === 0)
    check(`${dir}: without the view grant, the page is denied and nothing is read`, (await page.locator('[data-dp-open]').count()) === 0 && calls.opening === 0)
    check(`${dir}: no page errors (denied)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 2-4, 6. the planner who builds, changes, releases and finishes
  {
    const s = await open(dir, ENTER)
    const { context, page, errors, calls } = s
    await page.goto(OPENING)
    await page.locator('[data-dp-open-empty]').waitFor()
    await page.locator('nav').getByText('Demand planning', { exact: false }).first().click()
    const sub = page.locator('nav').getByText('Other orders', { exact: true })
    if ((await page.locator('nav a[href="/demand-planning/other-orders/opening"]').count()) === 0 && (await sub.count()) > 0) await sub.first().click()
    check(`${dir}: the Other orders group shows the Opening orders leaf`, (await page.locator('nav a[href="/demand-planning/other-orders/opening"]').count()) === 1)
    check(`${dir}: page direction`, (await page.evaluate(() => document.documentElement.dir || 'ltr')) === dir)

    // 2. sales history: the refusal, not an empty order. (The app runs `lng: 'en'` in both directions, as 1035's drive found;
  //    the Arabic sentences are held by `i18n-keys.test.ts`.)
    await page.locator('[data-dp-open-new]').click()
    await page.locator('[data-dp-open-store]').fill('p001')
    await page.locator('[data-dp-open-wh]').fill('dr01')
    await page.locator('[data-dp-open-build]').click()
    await page.locator('[data-dp-open-refusal="DP-OPEN-HISTORY"]').waitFor()
    const said = await page.locator('[data-dp-open-refusal]').innerText()
    check(`${dir}: 🚩 a store with sales history shows the page's own refusal sentence, and no order`,
      (await page.locator('[data-dp-open-order]').count()) === 0 && said.includes('sales history'), said.replace(/\s+/g, ' '))
    await page.screenshot({ path: `${SHOTS}/${dir}-refused.png`, fullPage: true })

    // 3. a new store is built
    await page.locator('[data-dp-open-store]').fill('p900')
    await page.locator('[data-dp-open-cover]').fill('400')
    check(`${dir}: cover days above 365 cannot be sent`, (await page.locator('[data-dp-open-build]').isDisabled()) && (await page.locator('[data-dp-open-block="cover"]').count()) === 1)
    await page.locator('[data-dp-open-cover]').fill('')
    await page.locator('[data-dp-open-build]').dblclick()
    await page.locator(`[data-dp-open-order="${ID}"]`).waitFor()
    check(`${dir}: built once, store and warehouse upper-cased, empty cover = the setting (0)`,
      calls.generate.length === 2 && JSON.stringify(calls.generate[1]) === JSON.stringify({ store: 'P900', warehouse: 'DR01', coverDays: 0 }), JSON.stringify(calls.generate))
    check(`${dir}: the lines show by category`,
      (await page.locator('[data-dp-open-category]').count()) === 3 && (await page.locator('[data-dp-open-category="BABY"] [data-dp-open-line]').count()) === 3)
    const days = await page.locator('[data-dp-open-line="L1"] td').nth(9).innerText()
    check(`${dir}: each line shows the days its quantity covers (18 at 0.6 a day = 30)`, days.trim() === '30', days)
    // a quantity that is not whole packs
    await page.locator('[data-dp-open-qty="L1"]').fill('20')
    check(`${dir}: a quantity that is not whole packs is named and cannot be saved`,
      (await page.locator('[data-dp-open-qty-block="pack"]').count()) === 1 && (await page.locator('[data-dp-open-save="L1"]').isDisabled()))
    await page.locator('[data-dp-open-qty="L1"]').fill('24')
    await page.locator('[data-dp-open-save="L1"]').click()
    await page.waitForTimeout(400)
    check(`${dir}: a whole-pack quantity is saved once`, calls.lines.length === 1 && calls.lines[0].id === 'L1' && calls.lines[0].qty === 24 && calls.lines[0].removed === false, JSON.stringify(calls.lines))
    check(`${dir}: a line at 0 cannot be chosen`, await page.locator('[data-dp-open-choose="L3"]').isDisabled())
    await page.screenshot({ path: `${SHOTS}/${dir}-order.png`, fullPage: true })

    // 4. chosen lines released as one part; released lines cannot be chosen again
    await page.locator('[data-dp-open-choose="L1"]').check()
    await page.locator('[data-dp-open-choose="L2"]').check()
    await page.locator('[data-dp-open-release-chosen]').click()
    await page.locator('[data-dp-open-part]').first().waitFor()
    check(`${dir}: the chosen lines are released as one part`, calls.parts.length === 1 && JSON.stringify(calls.parts[0]) === JSON.stringify({ lineIds: ['L1', 'L2'] }), JSON.stringify(calls.parts))
    check(`${dir}: 🚩 a released line cannot be chosen for another part, nor its quantity changed`,
      (await page.locator('[data-dp-open-choose="L1"]').isDisabled()) && !(await page.locator('[data-dp-open-choose="L1"]').isChecked()) &&
      (await page.locator('[data-dp-open-qty="L1"]').count()) === 0 && (await page.locator('[data-dp-open-line="L1"] [data-dp-open-where="released"]').count()) === 1)
    check(`${dir}: nothing chosen after the release`, (await page.locator('[data-dp-open-release-chosen]').isDisabled()))
    check(`${dir}: the part's author does not see Approve, and is told another planner approves it`,
      (await page.locator('[data-dp-open-approve]').count()) === 0 && (await page.locator('[data-dp-open-own]').count()) === 1)
    await page.locator('[data-dp-open-release-category="SKIN"]').click()
    await page.waitForTimeout(400)
    check(`${dir}: a category is released by its name`, calls.parts.length === 2 && calls.parts[1].category === 'SKIN', JSON.stringify(calls.parts))
    check(`${dir}: a category with nothing left to release cannot be released again`, await page.locator('[data-dp-open-release-category="SKIN"]').isDisabled())
    await page.screenshot({ path: `${SHOTS}/${dir}-parts.png`, fullPage: true })

    // 6. finish asks first, and says the regular order starts for this store
    await page.locator('[data-dp-open-finish]').click()
    const ask = await page.locator('[data-dp-open-finish-ask]').innerText()
    check(`${dir}: 🚩 Finish asks first, naming the store and the regular order`, calls.finishes === 0 && ask.includes('P900') && ask.includes('regular order'), ask)
    await page.screenshot({ path: `${SHOTS}/${dir}-finish-ask.png`, fullPage: true })
    await page.locator('[data-dp-open-finish-yes]').click()
    await page.locator('[data-dp-open-finished]').waitFor()
    check(`${dir}: Yes finishes it once; the order is read only`,
      calls.finishes === 1 && (await page.locator('[data-dp-open-finish]').count()) === 0 && (await page.locator('[data-dp-open-choose="L6"]').count()) === 0 && (await page.locator('[data-dp-open-qty="L6"]').count()) === 0)
    check(`${dir}: no page errors (planner)`, errors.length === 0, errors.join(' | '))
    await context.close()

    // 5. another planner approves the first part
    const seeded = s.order
    const a = await open(dir, ['DemandPlanningOpening:03', 'DemandPlanningOpening:02'], 'approver', { ...seeded, state: 'Open' })
    await a.page.goto(OPENING)
    await a.page.locator('[data-dp-open-orders] .ag-row').first().waitFor()
    check(`${dir}: a reader without the enter grant has no New opening order`, (await a.page.locator('[data-dp-open-new]').count()) === 0)
    await a.page.locator('[data-dp-open-orders] .ag-row').first().click()
    await a.page.locator('[data-dp-open-approve]').first().waitFor()
    check(`${dir}: without the enter grant no line can be chosen or changed`,
      (await a.page.locator('[data-dp-open-choose]').count()) === 0 && (await a.page.locator('[data-dp-open-qty]').count()) === 0 && (await a.page.locator('[data-dp-open-finish]').count()) === 0)
    await a.page.locator('[data-dp-open-approve]').first().click()
    await a.page.waitForTimeout(500)
    check(`${dir}: another planner approves the part, once`, a.calls.approves === 1)
    await a.page.screenshot({ path: `${SHOTS}/${dir}-approved.png`, fullPage: true })
    check(`${dir}: no page errors (approver)`, a.errors.length === 0, a.errors.join(' | '))
    await a.context.close()
  }
}

await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
