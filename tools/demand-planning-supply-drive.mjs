// Demand planning — Supplier lead times and Inbound drive (oms 1022; BackOffice spec 4714, tickets 4718 / 4719).
//
// Drives the REAL app in Chromium against a STUB of SIS.Api's `DemandPlanning/LeadTimes` and `DemandPlanning/Inbound`
// (as `LeadTimeReads` and `InboundReads` answer them). In LTR and RTL it asserts:
//   1. without `DemandPlanning:03`: no Suppliers or Inbound leaf, the denied card, no lead-time or inbound call;
//   2. Suppliers: the suppliers slowest first (the server's order), a lead time on fewer than five receipts says which
//      fallback it used (SAP's planned time with its days; "measured on fewer than 5"), a measured one says measured;
//      the newest job's error is shown (the figures are then the last good ones);
//   3. the warehouse picked on Suppliers is the one Inbound opens on (through the MENU, no address parameter), and back
//      through Inbound's own link;
//   4. Inbound: the overdue lines on top, longest overdue first and marked; overdue items first and marked; an item's
//      lines overdue first; each line says which rule gave its expected date, in words;
//   5. RTL: the document lays out right to left; no raw locale key on either page;
//   6. no page errors;
//   7. (review of 1022) the warehouse picked is in the address, and a reload with nothing kept in the session opens on it;
//   8. a route switched off (404): "not switched on", never a red failure banner.
//
//   1. run the app:  npx vite --port 5241 --strictPort
//   2. node tools/demand-planning-supply-drive.mjs   (PLAYWRIGHT_FROM / PLAYWRIGHT_CHANNEL as in demand-planning-runs-drive)
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { permissions } from './permissions-stub.mjs'
const require = createRequire(process.env.PLAYWRIGHT_FROM || 'C:/Playground/frontend/package.json')
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5241}`
const SHOTS = 'tools/.demand-planning-supply-shots'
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
const WAREHOUSES = ['AR01', 'C100', 'DR01']

const supplier = (supplier, supplierName, medianDays, p80Days, receipts, source, over = {}) => ({
  supplier, supplierName, medianDays, p80Days, receipts, lines: receipts + 10, onDateShare: 0.1643, source, plannedDays: 14, items: 7, ...over,
})
const leadTimes = (warehouse) => ({
  warehouse,
  week: '2026-11-29T00:00:00',
  builtTime: '2026-11-30T02:14:05',
  status: warehouse === 'C100' ? 'failed' : 'done',
  error: warehouse === 'C100' ? 'SAP could not be read: HanaException timeout' : '',
  warehouses: WAREHOUSES,
  suppliers: [
    supplier('0000100234', 'شركة الدواء المتحدة', 41.5, 60, 140, 'measured'),
    supplier('0000100999', 'Gulf Pharma Trading', 30, 44, 3, 'planned', { plannedDays: 21 }),
    supplier('0000100500', 'Nahdi Supply', 12, 18, 4, 'measured'),
    supplier('0000100100', 'Fast Medical', 5, 7, 88, 'measured'),
  ],
})

const line = (document, item, over = {}) => ({
  document, line: '00010', supplier: '0000100234', supplierName: 'شركة الدواء المتحدة', storageLocation: 'A003', item,
  itemName: `Item ${item}`, orderedOn: '2026-10-20T00:00:00', orderedQty: 100, receivedQty: 20, openQty: 80,
  sapDate: '2026-11-05T00:00:00', confirmedDate: NONE, expectedDate: '2026-12-20T00:00:00', expectedSource: 'measured',
  leadDays: 19, p80Days: 25, overdueFrom: '2027-01-15T00:00:00', isOverdue: false, ...over,
})
const OVER_SHORT = line('4500000011', '470036', { expectedDate: '2026-11-10T00:00:00', overdueFrom: '2026-11-30T00:00:00', isOverdue: true, expectedSource: 'warehouse' })
const OVER_LONG = line('4500000012', '470036', { expectedDate: '2026-10-30T00:00:00', overdueFrom: '2026-11-20T00:00:00', isOverdue: true, expectedSource: 'planned' })
const inbound = (warehouse) => ({
  warehouse,
  night: '2026-12-04T00:00:00',
  builtTime: '2026-12-04T01:30:00',
  status: 'done',
  error: '',
  warehouses: WAREHOUSES,
  items: [
    { item: '470035', itemName: 'Nido 400g', openQty: 80, nextExpected: '2026-12-08T00:00:00', overdueQty: 0,
      lines: [line('4500000001', '470035', { expectedDate: '2026-12-08T00:00:00', expectedSource: 'confirmation', confirmedDate: '2026-12-08T00:00:00' })] },
    { item: '470036', itemName: 'حليب نيدو ٤٠٠ غرام', openQty: 240, nextExpected: '2026-12-12T00:00:00', overdueQty: 160,
      lines: [OVER_LONG, OVER_SHORT, line('4500000013', '470036', { expectedDate: '2026-12-12T00:00:00' })] },
  ],
  overdue: [OVER_LONG, OVER_SHORT],
})

const browser = await chromium.launch(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {})

async function open(dir, keys, { off = false } = {}) {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1100 } })
  const page = await context.newPage()
  const errors = []
  const calls = { leadTimes: [], inbound: [] }
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && !/status of 4\d\d/.test(m.text()) && errors.push(m.text()))
  await page.addInitScript(({ d }) => {
    localStorage.setItem('oms.locale', d === 'rtl' ? 'ar' : 'en')
    localStorage.setItem('oms.railExpanded', 'true')
  }, { d: dir })
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    const p = url.pathname.split('/api/')[1]
    if (p === 'Auth/Me') return route.fulfill(envelope({ authenticated: true, userId: 'msartawi', currentStoreCode: 'P001' }))
    if (p === 'Auth/Permissions') return route.fulfill(permissions(keys))
    if (off && p.startsWith('DemandPlanning/')) return route.fulfill(envelope(null, { status: 404, success: false, message: 'Not Found' }))
    if (p === 'DemandPlanning/LeadTimes') {
      const w = url.searchParams.get('warehouse') ?? ''
      calls.leadTimes.push(w)
      return route.fulfill(envelope(leadTimes(w || 'AR01')))
    }
    if (p === 'DemandPlanning/Inbound') {
      const w = url.searchParams.get('warehouse') ?? ''
      calls.inbound.push(w)
      return route.fulfill(envelope(inbound(w || 'AR01')))
    }
    return route.fulfill(envelope([]))
  })
  return { context, page, errors, calls }
}

const leaves = (page) => page.locator('nav a[href^="/demand-planning/"]').evaluateAll((els) => els.map((e) => e.getAttribute('href')))
const rawKeys = async (page) => (await page.locator('main').innerText()).match(/\b(supply|suppliers|inbound)\.[a-zA-Z.]+/g) ?? []
const row = (page, grid, i) => page.locator(`[${grid}] .ag-row[row-index="${i}"]`).first()

for (const dir of ['ltr', 'rtl']) {
  console.log(`\n── ${dir.toUpperCase()} ──`)

  // 1. denied
  {
    const { context, page, errors, calls } = await open(dir, ['StockHealth:03'])
    for (const path of ['suppliers', 'inbound']) {
      await page.goto(`${BASE}/demand-planning/${path}`)
      await page.waitForLoadState('networkidle')
      check(`${dir} 1 denied ${path}: no leaf`, !(await leaves(page)).some((h) => /suppliers|inbound/.test(h)))
      check(`${dir} 1 denied ${path}: the denied card`, await page.getByText('No access to demand planning').isVisible())
    }
    check(`${dir} 1 denied: no lead-time or inbound call`, calls.leadTimes.length + calls.inbound.length === 0)
    check(`${dir} 6 no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 2-5. view
  {
    const { context, page, errors, calls } = await open(dir, ['DemandPlanning:03'])
    await page.goto(`${BASE}/demand-planning/suppliers`)
    await page.waitForSelector('[data-dp-suppliers-grid] .ag-row[row-index="3"]')
    check(`${dir} 5 the document direction`, (await page.evaluate(() => document.documentElement.dir || 'ltr')) === dir)
    const leafs = await leaves(page)
    check(`${dir} 2 the two leaves`, leafs.includes('/demand-planning/suppliers') && leafs.includes('/demand-planning/inbound'), leafs.join())
    check(`${dir} 2 first read: the server picks the warehouse`, calls.leadTimes[0] === '', JSON.stringify(calls.leadTimes))
    const order = await page.locator('[data-dp-suppliers-grid] .ag-row').evaluateAll((rs) =>
      rs.sort((a, b) => +a.getAttribute('row-index') - +b.getAttribute('row-index')).map((r) => r.getAttribute('row-id')))
    check(`${dir} 2 slowest first`, order.join() === '0000100234,0000100999,0000100500,0000100100', order.join())
    const sources = await page.locator('[data-dp-lead-source]').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-dp-lead-source')}:${e.textContent}`))
    check(`${dir} 2 planned fallback says SAP's planned time and its days`, sources.some((s) => s.startsWith('planned:') && s.includes('21') && /SAP/.test(s)), sources.join(' | '))
    check(`${dir} 2 few receipts says so`, sources.some((s) => s.startsWith('few:') && s.includes('5')), sources.join(' | '))
    check(`${dir} 2 enough receipts: measured`, sources.filter((s) => s.startsWith('measured:')).length === 2, sources.join(' | '))
    check(`${dir} 2 no job error on a good week`, (await page.locator('[data-dp-supply-error]').count()) === 0)
    check(`${dir} 5 suppliers: no raw key`, (await rawKeys(page)).length === 0, (await rawKeys(page)).join())
    await page.screenshot({ path: `${SHOTS}/${dir}-suppliers.png`, fullPage: true })

    // 3. pick C100 here; Inbound (through the menu) opens on it
    await page.locator('[data-dp-supply-warehouse]').selectOption('C100')
    await page.waitForSelector('[data-dp-supply-error]')
    check(`${dir} 2 the week's error is shown`, (await page.locator('[data-dp-supply-error]').innerText()).includes('HanaException'))
    check(`${dir} 3 C100 read`, calls.leadTimes.at(-1) === 'C100', JSON.stringify(calls.leadTimes))
    // 7. (review of 1022) the pick is in the address: a reload or a shared link keeps it
    check(`${dir} 7 the warehouse picked is in the address`, new URL(page.url()).searchParams.get('warehouse') === 'C100', page.url())
    await page.evaluate(() => sessionStorage.clear())
    await page.reload()
    await page.waitForSelector('[data-dp-suppliers-grid] .ag-row[row-index="0"]')
    check(`${dir} 7 a reload (nothing kept in the session) opens on it`, calls.leadTimes.at(-1) === 'C100' &&
      (await page.locator('[data-dp-supply-warehouse]').inputValue()) === 'C100', JSON.stringify(calls.leadTimes))
    await page.locator('nav a[href="/demand-planning/inbound"]').click()
    await page.waitForSelector('[data-dp-inbound-items] .ag-row[row-index="1"]')
    check(`${dir} 3 Inbound opens on the warehouse picked on Suppliers`, calls.inbound[0] === 'C100', JSON.stringify(calls.inbound))
    check(`${dir} 3 and shows it picked`, (await page.locator('[data-dp-supply-warehouse]').inputValue()) === 'C100')

    // 4. overdue first
    const overdueFirst = row(page, 'data-dp-inbound-overdue', 0)
    check(`${dir} 4 the overdue lines on top, longest overdue first`, (await overdueFirst.getAttribute('row-id')) === '4500000012|00010',
      await overdueFirst.getAttribute('row-id'))
    check(`${dir} 4 the overdue section comes before the items`, await page.evaluate(() => {
      const o = document.querySelector('[data-dp-inbound-overdue]')
      const i = document.querySelector('[data-dp-inbound-items]')
      return !!o && !!i && !!(o.compareDocumentPosition(i) & Node.DOCUMENT_POSITION_FOLLOWING)
    }))
    check(`${dir} 4 an overdue line is marked`, (await overdueFirst.locator('[data-dp-overdue]').count()) === 1)
    const firstItem = row(page, 'data-dp-inbound-items', 0)
    check(`${dir} 4 the overdue item first, marked`, (await firstItem.getAttribute('row-id')) === '470036' && (await firstItem.locator('[data-dp-overdue]').count()) === 1)
    check(`${dir} 4 the other item unmarked`, (await row(page, 'data-dp-inbound-items', 1).locator('[data-dp-overdue]').count()) === 0)
    await firstItem.click()
    await page.waitForSelector('[data-dp-inbound-lines] .ag-row[row-index="2"]')
    const lineIds = []
    for (let i = 0; i < 3; i++) lineIds.push(await row(page, 'data-dp-inbound-lines', i).getAttribute('row-id'))
    check(`${dir} 4 an item's lines overdue first`, lineIds.join() === '4500000012|00010,4500000011|00010,4500000013|00010', lineIds.join())
    const rules = await page.locator('[data-dp-inbound-lines] .ag-cell[col-id="expectedSource"]').allInnerTexts()
    check(`${dir} 4 the rule in words, never the code`, rules.length === 3 && rules.every((r) => r && !/^(planned|warehouse|measured|confirmation)$/.test(r.trim())), rules.join(' | '))
    check(`${dir} 5 inbound: no raw key`, (await rawKeys(page)).length === 0, (await rawKeys(page)).join())
    await page.screenshot({ path: `${SHOTS}/${dir}-inbound.png`, fullPage: true })

    // 3. and back through Inbound's link, picking DR01 on the way
    await page.locator('[data-dp-supply-warehouse]').selectOption('DR01')
    await page.waitForFunction(() => document.querySelector('[data-dp-supply-other]')?.getAttribute('href')?.includes('DR01'))
    await page.locator('[data-dp-supply-other]').click()
    await page.waitForSelector('[data-dp-suppliers-grid] .ag-row[row-index="0"]')
    check(`${dir} 3 back on Suppliers with the warehouse picked on Inbound`, calls.leadTimes.at(-1) === 'DR01' &&
      (await page.locator('[data-dp-supply-warehouse]').inputValue()) === 'DR01', JSON.stringify(calls.leadTimes))
    await page.locator('nav a[href="/demand-planning/inbound"]').click()
    await page.waitForSelector('[data-dp-inbound-items] .ag-row[row-index="0"]')
    check(`${dir} 3 and Inbound again from the menu keeps it`, calls.inbound.at(-1) === 'DR01', JSON.stringify(calls.inbound))
    check(`${dir} 6 no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 8. (review of 1022) a route switched off (404): "not switched on", never a red failure banner
  {
    const { context, page, errors } = await open(dir, ['DemandPlanning:03'], { off: true })
    for (const path of ['suppliers', 'inbound']) {
      await page.goto(`${BASE}/demand-planning/${path}`)
      await page.waitForSelector('[data-dp-supply-off]')
      check(`${dir} 8 ${path} off: said, no failure banner`, (await page.getByText('Could not be read').count()) === 0 &&
        (await page.locator('[data-dp-supply-off]').innerText()).length > 10)
    }
    check(`${dir} 6 no page errors`, errors.filter((e) => !/404/.test(e)).length === 0, errors.join(' | '))
    await context.close()
  }
}

await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
