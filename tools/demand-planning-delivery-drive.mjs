// Demand planning — Unmet demand, the delivery side (oms 1021; BackOffice spec 4714, tickets 4720 / 4723).
//
// Drives the REAL app in Chromium against a STUB of SIS.Api's `DemandPlanning/Outcomes` (the day's totals by warehouse,
// `OutcomeReads`) and `DemandPlanning/Outcomes/Lines` (`OutcomeLineReads`). In LTR and RTL it asserts:
//   1. without `DemandPlanning:03`: no Unmet demand leaf, the denied card, no outcome call;
//   2. the totals of a warehouse and day: awaiting + issued + received + issued short + never delivered + not followed yet
//      add up to its lines sent; the never-delivered share;
//   3. unmet demand counts the never-delivered lines and the short part beside the never-sent ones (the server's totals);
//   4. the lines open on Unmet; each unsent or undelivered line says "expected on" with its purchase order, "no delivery
//      expected" or "not within 4 weeks"; nothing on the page says promise or due; the filter and a warehouse click ask again;
//   5. the line route switched off (404): the totals still show, the list says it is off;
//   6. RTL: the document lays out right to left (the app's language stays English, `lng: 'en'`; the Arabic words are
//      proven by `delivery-i18n.test.ts`); no raw locale key; no page errors (the box's ERR_ADDRESS_IN_USE is ignored);
//   7. (review of 1021) the expected date and PO each an LTR isolate, no FSI in a cell, the lines' warehouse isolated;
//   8. the Unmet page's warehouse box reads the lines once typing stops; a new box value forgets the row picked.
//
//   1. run the app:  npx vite --port 5241 --strictPort   (or vite preview with VITE_API_BASE=/api/)
//   2. node tools/demand-planning-delivery-drive.mjs   (PLAYWRIGHT_FROM / PLAYWRIGHT_CHANNEL as in demand-planning-runs-drive)
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { permissions } from './permissions-stub.mjs'
const require = createRequire(process.env.PLAYWRIGHT_FROM || 'C:/Playground/frontend/package.json')
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5241}`
const SHOTS = 'tools/.demand-planning-delivery-shots'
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
const wh = (warehouse, over = {}) => ({
  warehouse, lines: 120, units: 900, pending: 0, sent: 70, sentReduced: 20, sentDifferentQuantity: 10, notSent: 20,
  reasons: { NoStock: 20 }, awaiting: 12, issued: 30, received: 40, issuedShort: 6, notDelivered: 4,
  notDeliveredUnits: 37, shortUnits: 9, unmetLines: 30, unmetUnits: 186, ...over,
})
const outcomeDay = (day) => ({
  day, nightStatus: 'done',
  warehouses: [wh('C100', { sent: 10, sentReduced: 0, sentDifferentQuantity: 0, awaiting: 10, issued: 0, received: 0, issuedShort: 0, notDelivered: 0, notSent: 2, unmetLines: 2, unmetUnits: 5, notDeliveredUnits: 0, shortUnits: 0 }), wh('DR01')],
})
const line = (store, item, over = {}) => ({
  day: '2026-12-02T00:00:00', store, storeName: 'صيدلية الدواء ' + store, item, description: `Item ${item}`, warehouse: 'DR01',
  storageLocation: 'A003', qty: 12, outcome: 'NotSent', reason: 'NoStock', sapDocument: '', sapQty: 0, otherWarehouse: '',
  deliveryState: '', deliveryReason: '', deliveryDocument: '', issuedQty: 0, issuedOn: NONE, receivedQty: 0, receivedOn: NONE,
  expectedStatus: '', expectedOn: NONE, expectedQty: 0, expectedDocument: '', expectedLine: '', isExpectedClosed: false,
  expectedCheckedTime: '2026-12-04T02:00:00', ...over,
})
const LINES = [
  line('P001', '470035', { expectedStatus: 'Expected', expectedOn: '2026-12-09T00:00:00', expectedQty: 12, expectedDocument: '4500000012', expectedLine: '00010' }),
  line('P002', '470036', { outcome: 'Sent', sapDocument: '0080001234', sapQty: 8, deliveryState: 'NotDelivered', deliveryReason: 'NoDeliveryDocument', expectedStatus: 'NoDeliveryExpected', expectedQty: 8 }),
  line('P003', '470037', { outcome: 'SentReduced', sapQty: 6, deliveryState: 'IssuedShort', issuedQty: 4, expectedStatus: 'NotCovered', expectedQty: 6 }),
  line('P004', '470038', { expectedStatus: 'Expected', expectedOn: '2026-12-06T00:00:00', expectedQty: 3, isExpectedClosed: true }),
]

const browser = await chromium.launch(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {})

async function open(dir, keys, opts = {}) {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1100 } })
  const page = await context.newPage()
  const errors = []
  const calls = { day: [], lines: [] }
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && !/status of 4\d\d|ERR_ADDRESS_IN_USE/.test(m.text()) && errors.push(m.text()))
  await page.addInitScript(({ d }) => {
    localStorage.setItem('oms.locale', d === 'rtl' ? 'ar' : 'en')
    localStorage.setItem('oms.railExpanded', 'true')
  }, { d: dir })
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    const p = url.pathname.split('/api/')[1]
    if (p === 'Auth/Me') return route.fulfill(envelope({ authenticated: true, userId: 'msartawi', currentStoreCode: 'P001' }))
    if (p === 'Auth/Permissions') return route.fulfill(permissions(keys))
    if (p === 'DemandPlanning/Outcomes') {
      calls.day.push(url.searchParams.get('day') ?? '')
      return route.fulfill(envelope(outcomeDay(url.searchParams.get('day'))))
    }
    if (p === 'DemandPlanning/Outcomes/Lines') {
      const q = Object.fromEntries(url.searchParams)
      calls.lines.push(q)
      if (opts.linesOff) return route.fulfill(envelope(null, { status: 404, success: false, message: 'Not Found' }))
      const lines = q.state === 'NotDelivered' ? LINES.filter((l) => l.deliveryState === 'NotDelivered') : LINES
      return route.fulfill(envelope({ total: lines.length, page: 1, pageSize: 1000, lines }))
    }
    return route.fulfill(envelope([]))
  })
  return { context, page, errors, calls }
}

const leaves = (page) => page.locator('nav a[href^="/demand-planning/"]').evaluateAll((els) => els.map((e) => e.getAttribute('href')))
const rawKeys = async (page) => (await page.locator('main').innerText()).match(/\b(delivery|unmet)\.[a-zA-Z.]+/g) ?? []
const cell = (page, grid, rowId, col) => page.locator(`[${grid}] .ag-row[row-id="${rowId}"] .ag-cell[col-id="${col}"]`).first()
const cellNum = async (page, grid, rowId, col) => Number((await cell(page, grid, rowId, col).innerText()).replace(/[^0-9.]/g, ''))

for (const dir of ['ltr', 'rtl']) {
  console.log(`\n── ${dir.toUpperCase()} ──`)

  // 1. denied
  {
    const { context, page, errors, calls } = await open(dir, ['StockHealth:03'])
    await page.goto(`${BASE}/demand-planning/unmet`)
    await page.waitForLoadState('networkidle')
    check(`${dir} 1 denied: no Unmet demand leaf`, !(await leaves(page)).some((h) => /unmet/.test(h)))
    check(`${dir} 1 denied: the denied card`, await page.getByText('No access to demand planning').first().isVisible())
    check(`${dir} 1 denied: no outcome call`, calls.day.length + calls.lines.length === 0)
    check(`${dir} 6 no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 2-4, 6. view
  {
    const { context, page, errors, calls } = await open(dir, ['DemandPlanning:03'])
    await page.goto(`${BASE}/demand-planning/unmet`)
    await page.waitForSelector('[data-dp-delivery-totals] .ag-row[row-id="DR01"]')
    await page.waitForSelector('[data-dp-delivery-lines] .ag-row[row-index="3"]')
    check(`${dir} 6 the document direction`, (await page.evaluate(() => document.documentElement.dir || 'ltr')) === dir)
    const T = 'data-dp-delivery-totals'
    const parts = []
    for (const c of ['awaiting', 'issued', 'received', 'issuedShort', 'notDelivered', 'notFollowed']) parts.push(await cellNum(page, T, 'DR01', c))
    const sent = await cellNum(page, T, 'DR01', 'sent')
    check(`${dir} 2 DR01 sent = in full + reduced + different quantity`, sent === 100, String(sent))
    check(`${dir} 2 the five states and not followed yet add up to the lines sent`, parts.reduce((a, b) => a + b, 0) === sent && parts[5] === 8, parts.join('+'))
    check(`${dir} 2 C100 too (all awaiting)`, (await cellNum(page, T, 'C100', 'awaiting')) === 10 && (await cellNum(page, T, 'C100', 'notFollowed')) === 0)
    check(`${dir} 2 the never-delivered share`, (await cell(page, T, 'DR01', 'undeliveredShare').innerText()).includes('4'))
    const unmet = []
    for (const c of ['unmetLines', 'notSent', 'notDelivered', 'issuedShort', 'unmetUnits', 'notSentUnits', 'notDeliveredUnits', 'shortUnits']) unmet.push(await cellNum(page, 'data-dp-delivery-unmet', 'DR01', c))
    check(`${dir} 3 unmet lines 30 = never sent 20 + never delivered 4 + issued short 6`, unmet.slice(0, 4).join() === '30,20,4,6', unmet.join())
    check(`${dir} 3 unmet units 186 = never sent 140 + never delivered 37 + short 9`, unmet.slice(4).join() === '186,140,37,9', unmet.join())
    check(`${dir} 3 the sentence names never delivered beside never sent`, (await page.locator('[data-dp-delivery-unmet-note]').innerText()).length > 20)

    check(`${dir} 4 the lines open on Unmet`, calls.lines[0]?.state === 'Unmet', JSON.stringify(calls.lines[0]))
    const kinds = await page.locator('[data-dp-expected]').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-dp-expected')}:${e.textContent}`))
    const on = kinds.find((k) => k.includes('2026-12-09')) ?? ''
    check(`${dir} 4 expected on a date with its PO`, on.startsWith('on:') && on.includes('4500000012/00010') && /Expected on/.test(on), kinds.join(' | '))
    check(`${dir} 4 no delivery expected`, kinds.some((k) => k.startsWith('none:') && /No delivery expected/.test(k)), kinds.join(' | '))
    check(`${dir} 4 not within 4 weeks`, kinds.some((k) => k.startsWith('notCovered:') && k.includes('4')), kinds.join(' | '))
    check(`${dir} 4 a line sent again says so`, kinds.some((k) => k.includes('2026-12-06') && /Sent again since/.test(k)), kinds.join(' | '))
    // 7. (review of 1021) bidi: the date and the PO each an LTR isolate, no FSI in a cell, the warehouse in the title too
    const onPo = page.locator('[data-dp-expected="on"]').filter({ hasText: '4500000012' }).first()
    const isolates = await onPo.locator('bdi[dir="ltr"]').allInnerTexts()
    const cellText = await page.locator('[data-dp-delivery-lines]').evaluate((g) => g.textContent ?? '')
    check(`${dir} 7 the expected date and PO each in an LTR isolate, no FSI in the cells, no title`,
      isolates.join('|') === '2026-12-09|4500000012/00010' && !/[⁦-⁩]/.test(cellText) && (await onPo.getAttribute('title')) === null, isolates.join('|'))
    const text = await page.locator('main').innerText()
    check(`${dir} 4 nothing says promise or due`, !/promis|\bdue\b|commit|وعد|مستحق|التزام/i.test(text))
    check(`${dir} 4 the never-delivered line shows its delivery state in words`, !/NotDelivered|IssuedShort/.test(await page.locator('[data-dp-delivery-lines]').innerText()))
    check(`${dir} 6 no raw key`, (await rawKeys(page)).length === 0, (await rawKeys(page)).join())
    await page.locator('[data-dp-delivery]').scrollIntoViewIfNeeded()
    await page.screenshot({ path: `${SHOTS}/${dir}-unmet-delivery.png`, fullPage: true })

    await page.locator('[data-dp-delivery-state]').selectOption('NotDelivered')
    await page.waitForFunction(() => document.querySelectorAll('[data-dp-delivery-lines] .ag-row').length === 1)
    check(`${dir} 4 the filter asks the server for that state`, calls.lines.at(-1)?.state === 'NotDelivered', JSON.stringify(calls.lines.at(-1)))
    await cell(page, T, 'DR01', 'warehouse').click()
    await page.waitForFunction(() => document.querySelector('[data-dp-delivery-lines-title]')?.textContent?.includes('DR01'))
    check(`${dir} 4 a warehouse click narrows the lines to it`, calls.lines.at(-1)?.warehouse === 'DR01', JSON.stringify(calls.lines.at(-1)))
    await page.locator('[data-dp-delivery-day]').fill('2026-11-30')
    await page.waitForFunction(() => true)
    await page.waitForTimeout(300)
    check(`${dir} 2 another day asks the server for it`, calls.day.at(-1) === '2026-11-30' && calls.lines.at(-1)?.day === '2026-11-30', JSON.stringify(calls.day))

    check(`${dir} 7 the lines' warehouse is an LTR isolate`, (await page.locator('[data-dp-delivery-lines-title] bdi[dir="ltr"]').innerText()) === 'DR01')

    // 8. (review of 1021) the page's warehouse box reads the lines once typing stops; a new box value forgets the row picked
    const box = page.locator('[data-dp-unmet-warehouse]')
    const before = calls.lines.length
    await box.pressSequentially('c100', { delay: 60 })
    await page.waitForTimeout(900)
    const typed = calls.lines.slice(before).map((c) => c.warehouse ?? '')
    check(`${dir} 8 typing reads the lines once, not per keystroke`, typed.filter((w) => /^(C|C1|C10)$/.test(w)).length === 0 && typed.at(-1) === 'C100', JSON.stringify(typed))
    await box.fill('')
    await page.waitForTimeout(900)
    check(`${dir} 8 a cleared box does not fall back to the row picked before it`, (calls.lines.at(-1)?.warehouse ?? '') === '', JSON.stringify(calls.lines.at(-1)))
    check(`${dir} 6 no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 5. the line route off
  {
    const { context, page, errors } = await open(dir, ['DemandPlanning:03'], { linesOff: true })
    await page.goto(`${BASE}/demand-planning/unmet`)
    await page.waitForSelector('[data-dp-delivery-totals] .ag-row[row-id="DR01"]')
    await page.waitForSelector('[data-dp-delivery-lines-off]')
    check(`${dir} 5 lines off: the totals still show, the list says it is off`, (await page.locator('[data-dp-delivery-lines]').count()) === 0)
    check(`${dir} 6 no page errors`, errors.filter((e) => !/404/.test(e)).length === 0, errors.join(' | '))
    await context.close()
  }
}

await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
