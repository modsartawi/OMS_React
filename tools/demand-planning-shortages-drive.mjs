// Demand planning — Shortages and Projected stock drive (oms 1023; BackOffice spec 4714, tickets 4722 / 4724).
//
// Drives the REAL app in Chromium against a STUB of SIS.Api's `DemandPlanning/Shortages`, `DemandPlanning/Shortages/Export`
// and `DemandPlanning/Projection` (as `ShortageReads`, `ShortageListWorkbook` and `ProjectionReads` answer them). In LTR and
// RTL it asserts:
//   1. without `DemandPlanning:03`: no Shortages leaf, the denied card on both pages, no shortage or projection call;
//   2. Shortages: the server's order (no delivery expected first, badged), the dates, the stores; no column proposes a
//      quantity to buy;
//   3. the export: a file is saved under the server's name, and it is asked for the warehouse of the list SHOWN — the
//      server's first on open (never ''), the one picked after a change;
//   4. a row opens its item's projection at its warehouse and storage location; the chart draws 28 days and the table
//      under it has 28 rows; hovering a day in the chart shows the same four figures the table row shows (day 0, the
//      delivery day, a short day, the last day); a short day is marked in the table;
//   5. the chart reads in light and dark (its ticks and legend at 4.5:1 or more on the card) and at phone width (no page
//      wider than the screen, the chart inside it); RTL: the document right to left, the value axis on the right;
//      no raw locale key;
//   6. no page errors;
//   7. (review of 1023) the address is the page's: a location picked and an item shown are written to it, Back and Forward
//      show the item and location the address names (the item box too), a warehouse picked is in it and survives a
//      reload, the Shortages leaf stays marked on the projection, the item in the heading is an LTR isolate;
//   8. a route switched off (404): "not switched on", never a red failure banner.
// Screenshots (look at them) in tools/.demand-planning-shortages-shots.
//
//   1. build and serve:  VITE_API_BASE=/api/ npx vite build && npx vite preview --port 5243 --strictPort
//   2. DRIVE_PORT=5243 node tools/demand-planning-shortages-drive.mjs  (PLAYWRIGHT_FROM / PLAYWRIGHT_CHANNEL as in the 1022 drive)
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { permissions } from './permissions-stub.mjs'
const require = createRequire(process.env.PLAYWRIGHT_FROM || 'C:/Playground/frontend/package.json')
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5243}`
const SHOTS = 'tools/.demand-planning-shortages-shots'
mkdirSync(SHOTS, { recursive: true })

const results = []
const check = (name, pass, detail = '') => {
  results.push({ name, pass: !!pass })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`)
}

const envelope = (data, { status = 200 } = {}) => ({
  status,
  contentType: 'application/json',
  body: JSON.stringify({ statusCode: status, success: true, message: '', errors: [], data }),
})

const NONE = '0001-01-01T00:00:00'
const WAREHOUSES = ['AR01', 'C100', 'DR01']
const DAY0 = new Date(2026, 11, 4)
const iso = (i) => {
  const d = new Date(DAY0)
  d.setDate(d.getDate() + i)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const stamp = (i) => `${iso(i)}T00:00:00`

// 28 days at A003: 100 today, 30 drawn each day, 120 arriving on day 5, short from day 9.
function days(stockToday, inbound) {
  let stock = stockToday
  return Array.from({ length: 28 }, (_, i) => {
    const inboundQty = inbound[i] ?? 0
    const drawQty = i % 7 === 6 ? 0 : 30
    const available = stock + inboundQty
    const shortQty = Math.max(0, drawQty - available)
    stock = Math.max(0, available - drawQty)
    return { day: stamp(i), inboundQty, drawQty, stockQty: stock, shortQty }
  })
}
const A003 = days(100, { 5: 120 })
const A001 = days(900, {})
const FIRST_SHORT = A003.findIndex((d) => d.shortQty > 0)
const LOOK_AT = [0, 5, FIRST_SHORT, 27]

const location = (storageLocation, ds, stockToday) => ({
  storageLocation,
  stockToday,
  shortQty: ds.reduce((s, d) => s + d.shortQty, 0),
  firstShortDay: ds.find((d) => d.shortQty > 0)?.day ?? NONE,
  days: ds,
  shortfalls: ds.filter((d) => d.shortQty > 0).slice(0, 3).flatMap((d) => [
    { day: d.day, store: 'T47A', drawQty: 18 },
    { day: d.day, store: 'T47B', drawQty: 12 },
  ]),
  inbound: [
    { document: '4500000012', line: '00010', supplier: '0000100234', supplierName: 'شركة الدواء المتحدة', openQty: 60,
      expectedDate: '2026-11-20T00:00:00', expectedSource: 'planned', isOverdue: true },
    { document: '4500000013', line: '00010', supplier: '0000100234', supplierName: 'شركة الدواء المتحدة', openQty: 120,
      expectedDate: stamp(5), expectedSource: 'measured', isOverdue: false },
  ],
})

const projection = (warehouse, item) => ({
  warehouse, item, itemName: item ? 'حليب نيدو ٤٠٠ غرام' : '', day: stamp(0), builtTime: `${iso(0)}T02:10:00`, builtBy: 'release',
  releaseId: 'REL-0042', status: 'done', error: '', warehouses: WAREHOUSES,
  locations: item === '470036' ? [location('A001', A001, 900), location('A003', A003, 100)] : [],
})

const row = (item, over = {}) => ({
  warehouse: 'AR01', storageLocation: 'A003', item, itemName: `Item ${item}`, stockToday: 100, runsOutOn: stamp(8),
  nextDeliveryOn: stamp(15), noDeliveryExpected: false, nextDocument: '4500000020', nextLine: '00020', nextSupplier: '0000100500',
  nextSupplierName: 'Nahdi Supply', nextQty: 300, overdueQty: 0, daysWithoutStock: 7, shortQty: 150, unitsAffected: 180,
  stores: [{ store: 'T47A', qty: 108, firstDay: stamp(9) }, { store: 'T47B', qty: 72, firstDay: stamp(9) }], ...over,
})
const shortages = (warehouse) => ({
  warehouse, day: stamp(0), builtTime: `${iso(0)}T02:10:00`, builtBy: 'night', releaseId: '', status: 'done', error: '',
  warehouses: WAREHOUSES,
  rows: [
    row('470036', { warehouse, itemName: 'حليب نيدو ٤٠٠ غرام', nextDeliveryOn: NONE, noDeliveryExpected: true, nextDocument: '', nextLine: '',
      nextSupplier: '', nextSupplierName: '', nextQty: 0, overdueQty: 60, daysWithoutStock: 19, unitsAffected: 420 }),
    row('470035', { warehouse, unitsAffected: 180 }),
    row('470099', { warehouse, storageLocation: 'A001', unitsAffected: 40, stores: [{ store: 'T47C', qty: 40, firstDay: stamp(20) }] }),
  ],
})

const browser = await chromium.launch(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {})

async function open(dir, keys, { width = 1600, height = 1100, dark = false, off = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, acceptDownloads: true })
  const page = await context.newPage()
  const errors = []
  const calls = { shortages: [], exports: [], projection: [] }
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && !/status of 4\d\d|ERR_ADDRESS_IN_USE/.test(m.text()) && errors.push(m.text()))
  await page.addInitScript(({ d, dk, wide }) => {
    // An error page (a refused connection, see `go`) has no localStorage: nothing to set there.
    if (!location.origin.startsWith('http')) return
    localStorage.setItem('oms.locale', d === 'rtl' ? 'ar' : 'en')
    localStorage.setItem('oms.railExpanded', String(wide))
    localStorage.setItem('oms.darkMode', String(dk))
  }, { d: dir, dk: dark, wide: width > 900 })
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    const p = url.pathname.split('/api/')[1]
    const w = url.searchParams.get('warehouse') ?? ''
    if (p === 'Auth/Me') return route.fulfill(envelope({ authenticated: true, userId: 'msartawi', currentStoreCode: 'P001' }))
    if (p === 'Auth/Permissions') return route.fulfill(permissions(keys))
    if (off && p.startsWith('DemandPlanning/')) return route.fulfill(envelope(null, { status: 404 }))
    if (p === 'DemandPlanning/Shortages') {
      calls.shortages.push(w)
      return route.fulfill(envelope(shortages(w || 'AR01')))
    }
    if (p === 'DemandPlanning/Shortages/Export') {
      calls.exports.push(w)
      return route.fulfill({
        status: 200,
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        headers: { 'Content-Disposition': `attachment; filename="Shortages ${w} ${iso(0)}.xlsx"` },
        body: Buffer.from('PK\u0003\u0004 stub'),
      })
    }
    if (p === 'DemandPlanning/Projection') {
      calls.projection.push(`${w}|${url.searchParams.get('item') ?? ''}`)
      return route.fulfill(envelope(projection(w || 'AR01', url.searchParams.get('item') ?? '')))
    }
    return route.fulfill(envelope([]))
  })
  return { context, page, errors, calls }
}

/** `page.goto`, again on ERR_ADDRESS_IN_USE: a box short of free ports refuses a connection now and then. */
async function go(page, url) {
  for (let k = 0; ; k++) {
    try {
      return await page.goto(url)
    } catch (e) {
      if (k >= 6 || !/ERR_ADDRESS_IN_USE/.test(String(e))) throw e
      await new Promise((r) => setTimeout(r, 2000))
    }
  }
}

const leaves = (page) => page.locator('nav a[href^="/demand-planning/"]').evaluateAll((els) => els.map((e) => e.getAttribute('href')))
const rawKeys = async (page) => (await page.locator('main').innerText()).match(/\b(supply|shortages|projection)\.[a-zA-Z.]+/g) ?? []
const gridRow = (page, grid, i) => page.locator(`[${grid}] .ag-row[row-index="${i}"]`).first()
const gridCell = (page, grid, i, col) =>
  page.locator(`[${grid}] .ag-row[row-index="${i}"] .ag-cell[col-id="${col}"]`).first().innerText()
/** A cell's or tooltip's number; NaN for an empty cell, so a figure the grid does not draw never passes as 0. */
const n = (s) => {
  const digits = String(s).replace(/[^\d.]/g, '')
  return digits === '' ? NaN : Number(digits)
}

/** The four figures the chart's tooltips show for day `i` (hovering the lower pane: both panes' tooltips follow). */
async function chartFigures(page, i, rtl) {
  const pane = page.locator('[data-dp-chart-pane="flow"] .recharts-cartesian-grid').first()
  const box = await pane.boundingBox()
  const band = box.width / 28
  const slot = rtl ? 27 - i : i
  await page.mouse.move(box.x + band * (slot + 0.5), box.y + box.height / 2)
  await page.waitForTimeout(120)
  const texts = await page.locator('[data-dp-projection-chart] .recharts-tooltip-wrapper').evaluateAll((els) =>
    els.filter((e) => getComputedStyle(e).visibility !== 'hidden').map((e) => e.innerText))
  const all = texts.join('\n')
  const label = (texts[0] ?? '').split('\n')[0].trim()
  const fig = {}
  for (const m of all.matchAll(/^(.+?)\s*:\s*([\d.,]+)\s*$/gm)) fig[m[1].trim()] = n(m[2])
  return { label, fig }
}

/** Scroll the days grid to row `i` and read its cells. */
async function tableFigures(page, i) {
  const grid = page.locator('[data-dp-projection-days]')
  await grid.scrollIntoViewIfNeeded()
  const box = await grid.boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.wheel(0, -5000)
  await page.waitForTimeout(80)
  for (let k = 0; k < 40; k++) {
    const r = page.locator(`[data-dp-projection-days] .ag-row[row-index="${i}"]`).first()
    if (await r.count()) {
      const rb = await r.boundingBox()
      if (rb && rb.y + rb.height <= box.y + box.height && rb.y >= box.y) break
    }
    await page.mouse.wheel(0, 120)
    await page.waitForTimeout(60)
  }
  const read = (c) => gridCell(page, 'data-dp-projection-days', i, c)
  return {
    day: (await read('day')).trim(),
    stock: n(await read('stockQty')),
    inbound: n(await read('inboundQty')),
    draw: n(await read('drawQty')),
    short: n(await read('shortQty')),
  }
}

/** WCAG contrast of an element's SVG fill (or text colour) on the chart card. */
async function inkContrast(page, selector) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel)
    const card = document.querySelector('[data-dp-projection-chart]').closest('section')
    if (!el || !card) return 0
    const parse = (c) => (c.match(/[\d.]+/g) || []).slice(0, 3).map(Number)
    const lum = ([r, g, b]) => {
      const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
    }
    const cs = getComputedStyle(el)
    const ink = parse(el instanceof SVGElement ? cs.fill : cs.color)
    const bg = parse(getComputedStyle(card).backgroundColor)
    const [a, b] = [lum(ink), lum(bg)].sort((x, y) => y - x)
    return (a + 0.05) / (b + 0.05)
  }, selector)
}

for (const dir of ['ltr', 'rtl']) {
  console.log(`\n── ${dir.toUpperCase()} ──`)
  const rtl = dir === 'rtl'

  // 1. denied
  {
    const { context, page, errors, calls } = await open(dir, ['StockHealth:03'])
    for (const path of ['shortages', 'projection']) {
      await go(page, `${BASE}/demand-planning/${path}`)
      await page.waitForLoadState('networkidle')
      check(`${dir} 1 denied ${path}: no leaf`, !(await leaves(page)).some((h) => /shortages|projection/.test(h)))
      check(`${dir} 1 denied ${path}: the denied card`, await page.getByText('No access to demand planning').first().isVisible())
    }
    check(`${dir} 1 denied: no shortage or projection call`, calls.shortages.length + calls.exports.length + calls.projection.length === 0)
    check(`${dir} 6 no page errors (denied)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 2-4. view, desktop, light
  {
    const { context, page, errors, calls } = await open(dir, ['DemandPlanning:03'])
    await go(page, `${BASE}/demand-planning/inbound`)
    await page.locator('nav a[href="/demand-planning/shortages"]').click()
    await page.waitForSelector('[data-dp-shortages-grid] .ag-row[row-index="2"]')
    check(`${dir} 5 the document direction`, (await page.evaluate(() => document.documentElement.dir || 'ltr')) === dir)
    check(`${dir} 2 the Shortages leaf`, (await leaves(page)).includes('/demand-planning/shortages'))
    const order = []
    for (let i = 0; i < 3; i++) order.push(await gridRow(page, 'data-dp-shortages-grid', i).getAttribute('row-id'))
    check(`${dir} 2 the server's order, no delivery expected first`, order.join() === 'A003|470036,A003|470035,A001|470099', order.join())
    check(`${dir} 2 no delivery expected is badged`, (await page.locator('[data-dp-shortages-grid] .ag-row[row-index="0"] [data-dp-no-delivery]').count()) === 1 &&
      (await page.locator('[data-dp-shortages-grid] .ag-row[row-index="1"] [data-dp-no-delivery]').count()) === 0)
    check(`${dir} 2 runs out on, as a date`, (await gridCell(page, 'data-dp-shortages-grid', 1, 'runsOutOn')).trim() === iso(8))
    check(`${dir} 2 next delivery expected on, as a date`, (await gridCell(page, 'data-dp-shortages-grid', 1, 'nextDeliveryOn')).trim() === iso(15))
    const headers = (await page.locator('[data-dp-shortages-grid] .ag-header-cell-text').allInnerTexts()).join(' | ')
    check(`${dir} 2 no column proposes a quantity to buy`, !/suggest|to buy|proposed|مقترح/i.test(headers), headers)
    check(`${dir} 5 shortages: no raw key`, (await rawKeys(page)).length === 0, (await rawKeys(page)).join())
    await page.screenshot({ path: `${SHOTS}/${dir}-shortages.png`, fullPage: true })

    // 3. the export is of the list shown
    let dl = page.waitForEvent('download')
    await page.locator('[data-dp-shortages-export]').click()
    let file = await dl
    check(`${dir} 3 export on open: the warehouse of the list shown, never ''`, calls.shortages[0] === '' && calls.exports.at(-1) === 'AR01', JSON.stringify(calls))
    check(`${dir} 3 the file under the server's name`, file.suggestedFilename() === `Shortages AR01 ${iso(0)}.xlsx`, file.suggestedFilename())
    await page.locator('[data-dp-supply-warehouse]').selectOption('C100')
    await page.waitForFunction(() => document.querySelector('[data-dp-shortages-grid] .ag-row')) // re-read
    await page.waitForTimeout(300)
    dl = page.waitForEvent('download')
    await page.locator('[data-dp-shortages-export]').click()
    file = await dl
    check(`${dir} 3 after picking C100: the export is C100's`, calls.shortages.at(-1) === 'C100' && calls.exports.at(-1) === 'C100', JSON.stringify(calls))
    check(`${dir} 3 and named for it`, file.suggestedFilename() === `Shortages C100 ${iso(0)}.xlsx`, file.suggestedFilename())

    // 4. a row opens the projection at its warehouse and location
    await page.locator('[data-dp-shortages-grid] .ag-row[row-index="0"] .ag-cell[col-id="item"]').first().click()
    await page.waitForSelector('[data-dp-projection-chart] .recharts-cartesian-grid')
    await page.waitForSelector('[data-dp-projection-days] .ag-row[row-index="0"]')
    const url = new URL(page.url())
    check(`${dir} 4 the row opens its item's projection`, url.pathname === '/demand-planning/projection' && url.searchParams.get('item') === '470036' &&
      url.searchParams.get('warehouse') === 'C100' && url.searchParams.get('location') === 'A003', page.url())
    check(`${dir} 4 read for the row's warehouse and item`, calls.projection.at(-1) === 'C100|470036', JSON.stringify(calls.projection))
    check(`${dir} 4 the row's storage location is shown`, (await page.locator('[data-dp-projection-location]').inputValue()) === 'A003')
    check(`${dir} 4 the chart draws 28 days`, (await page.locator('[data-dp-projection-chart]').getAttribute('data-dp-chart-days')) === '28')
    for (const i of LOOK_AT) {
      const table = await tableFigures(page, i)
      await page.locator('[data-dp-projection-chart]').scrollIntoViewIfNeeded()
      const chart = await chartFigures(page, i, rtl)
      // The app runs English in both directions (`lng: 'en'`; `oms.locale` sets the direction): the Arabic file is proven by the i18n tests.
      const series = { stock: 'Stock', inbound: 'Arrives', draw: 'Stores order', short: 'Short' }
      const same = chart.label === table.day && chart.label === iso(i) &&
        ['stock', 'inbound', 'draw', 'short'].every((k) => chart.fig[series[k]] === table[k] && table[k] === { stock: A003[i].stockQty, inbound: A003[i].inboundQty, draw: A003[i].drawQty, short: A003[i].shortQty }[k])
      check(`${dir} 4 day ${i}: the chart and the table show the same figures`, same, `${JSON.stringify(chart)} vs ${JSON.stringify(table)}`)
    }
    await tableFigures(page, FIRST_SHORT)
    check(`${dir} 4 a short day is marked in the table`, (await page.locator(`[data-dp-projection-days] .ag-row[row-index="${FIRST_SHORT}"] [data-dp-short]`).count()) === 1)
    const tickX = await page.evaluate(() => {
      const tick = document.querySelector('[data-dp-chart-pane="flow"] .recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value')
      const grid = document.querySelector('[data-dp-chart-pane="flow"] .recharts-cartesian-grid')
      if (!tick || !grid) return null
      const t = tick.getBoundingClientRect()
      const g = grid.getBoundingClientRect()
      return t.x + t.width / 2 > g.x + g.width / 2
    })
    check(`${dir} 5 the value axis at the reading start`, tickX === rtl, String(tickX))
    check(`${dir} 5 projection: no raw key`, (await rawKeys(page)).length === 0, (await rawKeys(page)).join())
    await page.locator('main').evaluate((m) => m.scrollTo?.(0, 0))
    await page.screenshot({ path: `${SHOTS}/${dir}-projection.png`, fullPage: true })

    // another location is another chart
    await page.locator('[data-dp-projection-location]').selectOption('A001')
    await page.waitForTimeout(200)
    check(`${dir} 4 another location: its own days`, (await tableFigures(page, 0)).stock === A001[0].stockQty)

    // 7. the address is the page's
    const q = () => Object.fromEntries(new URL(page.url()).searchParams)
    const box = page.locator('[data-dp-projection-item]')
    check(`${dir} 7 the location picked is in the address`, q().location === 'A001', page.url())
    check(`${dir} 7 the Shortages leaf stays marked on the projection`,
      (await page.locator('nav a[href="/demand-planning/shortages"]').getAttribute('aria-current')) === 'page')
    check(`${dir} 7 the item in the heading is an LTR isolate`,
      (await page.locator('[data-dp-projection-heading] bdi[dir="ltr"]').first().innerText()) === '470036')
    await box.fill('470035')
    await page.locator('[data-dp-projection-show]').click()
    await page.waitForSelector('[data-dp-projection-none]')
    check(`${dir} 7 a new item shown: in the address, the old location dropped, the warehouse kept`,
      q().item === '470035' && !('location' in q()) && q().warehouse === 'C100', page.url())
    await page.goBack()
    await page.waitForSelector('[data-dp-projection-days] .ag-row[row-index="0"]')
    await page.waitForTimeout(200)
    check(`${dir} 7 Back: the item and location the address names`, q().item === '470036' && q().location === 'A001' &&
      (await box.inputValue()) === '470036' && (await page.locator('[data-dp-projection-location]').inputValue()) === 'A001' &&
      (await tableFigures(page, 0)).stock === A001[0].stockQty, `${page.url()} box=${await box.inputValue()}`)
    await page.goBack()
    await page.waitForTimeout(200)
    check(`${dir} 7 Back again: the row's location`, q().location === 'A003' &&
      (await page.locator('[data-dp-projection-location]').inputValue()) === 'A003' && (await tableFigures(page, 0)).stock === A003[0].stockQty, page.url())
    await page.goForward()
    await page.goForward()
    await page.waitForSelector('[data-dp-projection-none]')
    check(`${dir} 7 Forward: the item typed comes back, in the box too`, q().item === '470035' && (await box.inputValue()) === '470035', page.url())
    await page.locator('[data-dp-supply-warehouse]').selectOption('DR01')
    await page.waitForFunction(() => new URL(location.href).searchParams.get('warehouse') === 'DR01')
    check(`${dir} 7 a warehouse picked is in the address, the item kept`, q().warehouse === 'DR01' && q().item === '470035', page.url())
    await page.reload()
    await page.waitForSelector('[data-dp-projection-none]')
    check(`${dir} 7 a reload keeps the warehouse and item`, (await page.locator('[data-dp-supply-warehouse]').inputValue()) === 'DR01' &&
      calls.projection.at(-1) === 'DR01|470035' && (await box.inputValue()) === '470035', JSON.stringify(calls.projection))
    check(`${dir} 6 no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 8. switched off: "not switched on", never a failure
  {
    const { context, page, errors } = await open(dir, ['DemandPlanning:03'], { off: true })
    for (const path of ['shortages', 'projection?item=470036']) {
      await go(page, `${BASE}/demand-planning/${path}`)
      await page.waitForSelector('[data-dp-supply-off]')
      check(`${dir} 8 ${path.split('?')[0]} off: said, no failure banner`, (await page.getByText('Could not be read').count()) === 0 &&
        (await page.locator('[data-dp-supply-off]').innerText()).length > 10)
    }
    check(`${dir} 6 no page errors`, errors.filter((e) => !/404/.test(e)).length === 0, errors.join(' | '))
    await context.close()
  }

  // 5. light and dark, phone width
  for (const dark of [false, true]) {
    const theme = dark ? 'dark' : 'light'
    for (const [w, h, size] of [[390, 844, 'phone'], [1600, 1100, 'desktop']]) {
      if (!dark && size === 'desktop') continue // the light desktop is the run above
      const { context, page, errors } = await open(dir, ['DemandPlanning:03'], { width: w, height: h, dark })
      await go(page, `${BASE}/demand-planning/projection?warehouse=AR01&item=470036&location=A003`)
      await page.waitForSelector('[data-dp-projection-chart] .recharts-cartesian-grid')
      await page.waitForTimeout(300)
      check(`${dir} 5 ${theme} ${size}: the theme is on`, (await page.evaluate(() => document.documentElement.classList.contains('dark'))) === dark)
      const fit = await page.evaluate(() => {
        const chart = document.querySelector('[data-dp-projection-chart]').getBoundingClientRect()
        return { page: document.documentElement.scrollWidth, screen: window.innerWidth, chartRight: chart.right, chartLeft: chart.left, chartWidth: chart.width }
      })
      check(`${dir} 5 ${theme} ${size}: no page wider than the screen`, fit.page <= fit.screen, JSON.stringify(fit))
      check(`${dir} 5 ${theme} ${size}: the chart inside the screen, drawn`, fit.chartLeft >= 0 && fit.chartRight <= fit.screen && fit.chartWidth > 200, JSON.stringify(fit))
      const ticks = await inkContrast(page, '[data-dp-chart-pane="flow"] .recharts-cartesian-axis-tick-value')
      const legend = await inkContrast(page, '[data-dp-chart-series="stock"]')
      check(`${dir} 5 ${theme} ${size}: ticks and legend read on the card`, ticks >= 4.5 && legend >= 4.5, `ticks ${ticks.toFixed(2)} legend ${legend.toFixed(2)}`)
      await page.screenshot({ path: `${SHOTS}/${dir}-projection-${theme}-${size}.png`, fullPage: true })
      if (size === 'phone') {
        await go(page, `${BASE}/demand-planning/shortages`)
        await page.waitForSelector('[data-dp-shortages-grid] .ag-row[row-index="0"]')
        const wide = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
        check(`${dir} 5 ${theme} phone: shortages no wider than the screen`, wide)
        await page.screenshot({ path: `${SHOTS}/${dir}-shortages-${theme}-phone.png`, fullPage: true })
      }
      check(`${dir} 6 ${theme} ${size}: no page errors`, errors.length === 0, errors.join(' | '))
      await context.close()
    }
  }
}

await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
