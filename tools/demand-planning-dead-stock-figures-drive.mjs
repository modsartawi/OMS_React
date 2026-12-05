// Demand planning — dead stock, the figures and the items that sell nowhere: drive (oms 1052; BackOffice spec 4802,
// tickets 4807-4810).
//
// Drives the REAL app in Chromium against a STUB of SIS.Api, in the shape the built backend answers (BackOffice
// `DeadStockLedgerReads`, `DeadStockSellsNowhereReads`, `ProjectionReturns`, `CommandCenterDeadStockEndpoints`). In LTR
// and RTL it asserts:
//   1. the menu offers the four dead-stock pages; the figures: the value, the change, 13 weeks of the ledger each with
//      its eight figures as sent (🚩 entries and exits explain the change), the two measures, the regions; a region
//      opens its stores, a store its own figures and a link to its list; unknown is "not known yet", never 0;
//   2. 🚩 no sideways scroll at 1024 and at 768 wide on the figures (nine-figure values) and on a full page of the list
//      of items that sell nowhere (100 items, long Arabic and English names), an item opened to its holders;
//   3. the items that sell nowhere: 🚩 Mark is absent without the grant and on a row the server says is another
//      manager's; 🚩 a mark cannot be saved without a mark, without a note or with a note over 200 characters; it is saved
//      once (a double click sends once) with the note trimmed, and the row then shows the mark, the note and who made it;
//      a refusal (another manager's category) closes the dialog and reads the list again; the picker, the category and
//      the mark filter ask the server; the workbook is the server's file;
//   4. 🚩 a part that answers 404 is absent: the figures and the list say "switched off"; the store profile's card and
//      the category profile's block are not drawn, and drawn when their routes answer;
//   5. the returns on the Shortages and Projection pages (ticket 4807): shown only while the server says they are on;
//   6. the RTL pass is the page laid out right to left (`oms.locale`); the demand-planning pages run their English words
//      today (the app has no language switch), so the Arabic words are proven by vitest. The command-center pages are
//      driven in Arabic (`?lang=ar`). No page errors.
//
//   1. run the app:  npx vite --port 5239 --strictPort
//   2. PLAYWRIGHT_FROM=E:/Projects/OMS_React/package.json PLAYWRIGHT_CHANNEL=chrome DRIVE_PORT=5239 node tools/demand-planning-dead-stock-figures-drive.mjs
//
// With no server at all: build a copy with the dev API prefix (`MSYS_NO_PATHCONV=1 VITE_API_BASE=/api/ npx vite build
// --outDir <dir>`) and add DRIVE_DIST=<dir>: the drive answers every request from that folder. DRIVE_DIRS=ltr or rtl runs
// one pass.
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { permissions } from './permissions-stub.mjs'
const require = createRequire(process.env.PLAYWRIGHT_FROM || 'C:/Playground/frontend/package.json')
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5239}`
const DIST = process.env.DRIVE_DIST || ''
const SHOTS = 'tools/.demand-planning-dead-stock-shots'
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
const refusal = (code, message) => envelope({ code }, { status: 400, success: false, message, errors: [{ errorCode: code, errorMessage: message, internalErrorCode: '' }] })
/** The framework's own 404 for a route that is not mapped: no envelope, no code. */
const absent = () => ({ status: 404, contentType: 'text/plain', body: '' })

// ── The server's answers ───────────────────────────────────────────────────────────────────────────────────────────

/** 13 weeks whose rows add up: opening + entered - sold - transferred - returned - writtenDown - other = closing. */
function weeks(scale) {
  const out = []
  let opening = 123456789 * scale
  for (let i = 12; i >= 0; i--) {
    const day = new Date(Date.UTC(2026, 11, 4) - i * 7 * 86400000).toISOString().slice(0, 10)
    const w = { entered: 2100000 * scale + i * 1000, sold: 610000 * scale, transferred: 240000 * scale, returned: 980000 * scale, writtenDown: 51000 * scale, other: 26000 * scale + i }
    const closing = opening + w.entered - w.sold - w.transferred - w.returned - w.writtenDown - w.other
    out.push({ weekEnding: `${day}T00:00:00`, nights: i === 12 ? 3 : 7, opening, ...w, closing, hasBaseline: i === 12 })
    opening = closing
  }
  return out
}
const MEASURES = { transferSoldShare: 0.4375, transfersMeasured: 3, transferReceivedQty: 80, transferSoldQty: 35, returnReissuedShare: null, returnsMeasured: 0, returnLinesMeasured: 0, returnReturnedQty: 0, returnReissuedQty: 0 }
function ledger(by, key) {
  const scale = by === 'chain' ? 1 : by === 'region' ? 0.4 : 0.01
  const w = weeks(scale)
  const children =
    by === 'chain'
      ? [
          { key: 'Center', name: 'Center', value: 74000000, lines: 20000, change4w: -600000, entered4w: 5000000, left4w: 5600000 },
          { key: 'Western Region And Makkah', name: 'Western Region And Makkah', value: 51000000, lines: 11000, change4w: 250000, entered4w: 3400000, left4w: 3150000 },
          { key: '', name: '', value: 448500.4, lines: 250, change4w: null, entered4w: 40500, left4w: 32000 },
        ]
      : by === 'region' && !key
        ? [{ key: '1900', name: 'Online store', value: 448500.4, lines: 250, change4w: null, entered4w: 40500, left4w: 32000 }]
        : by === 'region'
        ? [
            { key: '1204', name: 'صيدلية الدواء - الرياض، حي الملقا، طريق أنس بن مالك', value: 1000000, lines: 2900, change4w: 1200, entered4w: 90000, left4w: 88800 },
            { key: '1087', name: 'Riyadh 7, King Abdullah Financial District Branch', value: 51200.25, lines: 120, change4w: null, entered4w: 900, left4w: 0 },
          ]
        : []
  return {
    by, key, name: by === 'store' ? 'صيدلية الدواء - الرياض، حي الملقا' : key, day: '2026-12-04T00:00:00', listDay: '2026-12-05T00:00:00', restricted: false, band: null,
    value: w.at(-1).closing, lines: 31250, units: 96400, change4w: by === 'store' ? null : -5150000 * scale,
    // The night the change is measured from (review F4 c); null whenever the change is.
    referenceDay: by === 'store' ? null : '2026-11-06T00:00:00', writeDownsConfigured: by !== 'region', salesRead: true,
    weeks: w, measures: MEASURES, children,
  }
}

const TOP = {
  day: '2026-12-04T00:00:00', builtOn: '2026-12-05T00:00:00', nightStatus: 'done', nightError: '', minLineValue: 200, transferRouteOn: true, returnsOn: true,
  stopSourceOn: false, canApprove: false, canMark: true, restricted: false, band: null,
}
const NAMES = ['كريم مرطب للبشرة الجافة والحساسة بخلاصة الصبار وزبدة الشيا ٤٠٠ مل عبوة اقتصادية', 'Extra-long-unbroken-product-name-Paracetamol500mgFilmCoatedTablets24sBlisterPack', 'Saline nasal spray']
const snItem = (i, over = {}) => ({
  item: String(100500 + i), itemName: NAMES[i % NAMES.length], category: 'C12', categoryName: 'Face creams and moisturisers', topCategory: 'Skin Care', classB: 'Face',
  manager: 'CM1', managerName: 'Sara Al-Category-Manager', supplier: 'S1', supplierName: 'شركة التوريدات الطبية المتحدة المحدودة', isDiscontinued: i % 7 === 0,
  units: 40 + i, value: 812345.5 - i * 100, isCostMissing: false, stores: 12, warehouses: 2, warehouseUnits: 60, daysSinceLastSale: 140 + i, lastSaleOn: '2026-07-17T00:00:00',
  neverSold: false, mark: '', markId: '', markNote: '', markedBy: '', markedByName: null, markedAt: null, canMark: true, ...over,
})
function book() {
  const items = Array.from({ length: 100 }, (_, i) => snItem(i))
  items[1] = snItem(1, { mark: 'writeoff', markId: 'M1', markNote: 'انتهت صلاحية معظمه، ولا يقبله المورد. '.repeat(4).trim(), markedBy: 'CM1', markedByName: 'Sara Al-Category-Manager', markedAt: '2026-12-03T10:15:00' })
  // Another manager's category: the server says this reader may not mark it.
  items[2] = snItem(2, { manager: 'CM2', managerName: null, canMark: false, daysSinceLastSale: null, lastSaleOn: null, neverSold: true, warehouses: 0, warehouseUnits: 0 })
  // The server will refuse this one: its category got another manager meanwhile.
  items[3] = snItem(3, { itemName: 'Taken over meanwhile' })
  // The server saves this one's mark and answers NO row: the night made a new list current meanwhile (review W-B7).
  items[4] = snItem(4, { itemName: 'Night rebuilt meanwhile' })
  return items
}
const snList = (items, query, canMark) => ({
  ...TOP, canMark, listed: true, warehouseStockRead: true, manager: query.manager || 'CM1', managerName: 'Sara Al-Category-Manager', isMe: !query.manager,
  categoryFilter: query.category, topCategoryFilter: query.topCategory, classBFilter: query.classB, markFilter: query.mark, marks: ['markdown', 'supplier', 'writeoff', 'keep'], noteWidth: 200,
  total: { items: 240, units: 9100, value: 14100500.5, unmarked: 239, unmarkedValue: 13288155 },
  managers: [
    { userId: 'CM1', name: 'Sara Al-Category-Manager', categories: 4, items: 240, units: 9100, value: 14100500.5, unmarked: 239, unmarkedValue: 13288155 },
    { userId: '', name: null, categories: 2, items: 7, units: 30, value: 900, unmarked: 7, unmarkedValue: 900 },
  ],
  categories: [{ category: 'C12', categoryName: 'Face creams and moisturisers', manager: 'CM1', items: 240, units: 9100, value: 14100500.5, unmarked: 239, unmarkedValue: 13288155 }],
  page: query.page, pageSize: 100, items: items.map((i) => ({ ...i, canMark: canMark && i.canMark })),
})
const HOLDERS = (item) => ({
  day: '2026-12-04T00:00:00', item, itemName: NAMES[0], restricted: false, warehouseStockRead: true,
  holders: [
    { kind: 'store', code: '1204', name: 'صيدلية الدواء - الرياض، حي الملقا، طريق أنس بن مالك', region: 'Center', units: 6, value: 121851.83, daysSinceLastSale: 200, route: 'leave', reason: 'sellsnowhere' },
    { kind: 'store', code: '1533', name: 'Jeddah 2, Prince Sultan Road, Al Rawdah District Branch', region: 'West', units: 4, value: 81234.55, daysSinceLastSale: null, route: 'markdown', reason: 'markkeep' },
    { kind: 'warehouse', code: 'C100', name: 'Central warehouse', region: '', units: 60, value: 1218518.25, daysSinceLastSale: null, route: '', reason: '' },
  ],
})

const DAYS = Array.from({ length: 28 }, (_, i) => ({ day: `${new Date(Date.UTC(2026, 11, 5) + i * 86400000).toISOString().slice(0, 10)}T00:00:00`, inboundQty: i === 4 ? 120 : 0, drawQty: 10, stockQty: 100 - i, shortQty: 0, returnQty: i === 1 ? 12 : 0 }))
const projection = (returnsOn) => ({
  warehouse: 'C100', item: '100234', itemName: 'Paracetamol 500 mg', day: '2026-12-05T00:00:00', builtTime: '2026-12-05T03:10:00', builtBy: 'night', releaseId: '', status: 'done', error: '',
  warehouses: ['C100'], returnsOn,
  locations: [{
    storageLocation: 'A001', stockToday: 100, shortQty: 0, firstShortDay: '0001-01-01T00:00:00', days: DAYS, shortfalls: [], inbound: [],
    returnsProposedQty: returnsOn ? 30 : 0,
    returns: returnsOn
      ? [
          { returnId: 'RET1', store: '1204', warehouse: 'C100', storageLocation: 'A001', item: '100234', kind: 'issued', state: 'issued', qty: 12, issuedOn: '2026-12-03T00:00:00', arrivesOn: '2026-12-06T00:00:00', overdueFrom: '2026-12-10T00:00:00', isOverdue: false },
          { returnId: 'RET2', store: '1533', warehouse: 'C100', storageLocation: 'A001', item: '100234', kind: 'proposed', state: 'waiting', qty: 30, issuedOn: null, arrivesOn: null, overdueFrom: null, isOverdue: false },
        ]
      : [],
  }],
})
const shortages = (returnsOn) => ({
  warehouse: 'C100', day: '2026-12-05T00:00:00', builtTime: '2026-12-05T03:10:00', builtBy: 'night', releaseId: '', status: 'done', error: '', warehouses: ['C100'], returnsOn,
  rows: [{
    warehouse: 'C100', storageLocation: 'A001', item: '100234', itemName: 'Paracetamol 500 mg', stockToday: 10, runsOutOn: '2026-12-08T00:00:00', nextDeliveryOn: '0001-01-01T00:00:00',
    noDeliveryExpected: true, nextDocument: '', nextLine: '', nextSupplier: '', nextSupplierName: '', nextQty: 0, overdueQty: 0, daysWithoutStock: 5, shortQty: 40, unitsAffected: 40,
    stores: [{ store: '1204', qty: 40, firstDay: '2026-12-08T00:00:00' }], returnQty: returnsOn ? 12 : 0, proposedReturnQty: returnsOn ? 30 : 0,
  }],
})

const STORE_PROFILE = { store: '1204', peerGroup: '', band: null, periodKind: 'rolling-4-weeks', from: '2026-11-07', to: '2026-12-04', lastYearFrom: '2025-11-08', lastYearTo: '2025-12-05', sections: [] }
const CATEGORY_PROFILE = {
  level: 'top', category: 'Skin Care', classB: '', isUnclassified: false, filter: 'chain', filterKey: '', from: '2026-11-07', to: '2026-12-04', moneyBasis: '', sections: [],
  sales: null, secondLevel: [], productHealth: null, promotion: null, selling: { pharmacies: [], regions: [] }, notAvailable: [],
}
const STORE_CARD = { store: '1204', day: '2026-12-04T00:00:00', value: 1000000.4, lines: 2900, units: 8000, change4w: -3200, referenceDay: '2026-11-06T00:00:00', openTransfers: { trips: 2, rows: 5, value: 1460 }, openReturn: { returnId: 'RET1', state: 'waiting', rows: 12, value: 4300 } }
const CATEGORY_BLOCK = { day: '2026-12-04T00:00:00', listed: true, category: 'Skin Care', classB: '', items: 42, units: 1300, value: 96400.2, unmarked: 30, unmarkedValue: 71000 }

// ── The app ────────────────────────────────────────────────────────────────────────────────────────────────────────

const browser = await chromium.launch(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {})
let last = null

async function open(dir, keys, { user = 'CM1', width = 1500, ledgerOn = true, sellsNowhereOn = true, cardsOn = true, returnsOn = true } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, acceptDownloads: true })
  if (DIST)
    await context.route(`${BASE}/**`, (route) => {
      const path = decodeURIComponent(new URL(route.request().url()).pathname)
      const file = join(DIST, path)
      return route.fulfill({ path: path !== '/' && existsSync(file) && statSync(file).isFile() ? file : join(DIST, 'index.html') })
    })
  const page = await context.newPage()
  const errors = []
  const calls = { ledger: [], list: [], holders: [], marks: [], exports: [], storeCard: 0, categoryBlock: [] }
  const items = book()
  const canMark = keys.includes('DemandPlanningDeadStock:06')
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && !/status of 4\d\d/.test(m.text()) && errors.push(m.text()))
  await page.addInitScript(({ d }) => {
    localStorage.setItem('oms.locale', d === 'rtl' ? 'ar' : 'en')
    localStorage.setItem('oms.railExpanded', 'true')
  }, { d: dir })
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    const p = decodeURIComponent(url.pathname.split('/api/')[1])
    const q = (k) => url.searchParams.get(k) ?? ''
    const method = route.request().method()
    if (p === 'Auth/Me') return route.fulfill(envelope({ authenticated: true, userId: user, currentStoreCode: 'P001' }))
    if (p === 'Auth/Permissions') return route.fulfill(permissions(keys, { commandCenterOn: true }))
    if (p === 'DemandPlanning/DeadStock/Ledger') {
      if (!ledgerOn) return route.fulfill(absent())
      calls.ledger.push({ by: q('by'), key: q('key'), weeks: q('weeks') })
      return route.fulfill(envelope(ledger(q('by') || 'chain', q('key'))))
    }
    if (p.startsWith('DemandPlanning/DeadStock/SellsNowhere')) {
      if (!sellsNowhereOn) return route.fulfill(absent())
      const query = { manager: q('manager'), category: q('category'), topCategory: q('topCategory'), classB: q('classB'), mark: q('mark'), page: Number(q('page') || 1) }
      if (p === 'DemandPlanning/DeadStock/SellsNowhere') {
        calls.list.push({ ...query, pageSize: q('pageSize') })
        return route.fulfill(envelope(snList(items, query, canMark)))
      }
      if (p === 'DemandPlanning/DeadStock/SellsNowhere/Export') {
        calls.exports.push(query)
        return route.fulfill({ status: 200, contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', headers: { 'Content-Disposition': 'attachment; filename="Sells nowhere CM1 2026-12-04.xlsx"' }, body: 'PK-stub' })
      }
      const holders = /^DemandPlanning\/DeadStock\/SellsNowhere\/([^/]+)\/Holders$/.exec(p)
      if (holders) {
        calls.holders.push(holders[1])
        return route.fulfill(envelope(HOLDERS(holders[1])))
      }
      const mark = /^DemandPlanning\/DeadStock\/SellsNowhere\/([^/]+)\/Mark$/.exec(p)
      if (mark && method === 'POST') {
        const body = JSON.parse(route.request().postData() || '{}')
        calls.marks.push({ item: mark[1], body })
        // A slow answer: a double click must still send once.
        await new Promise((r) => setTimeout(r, 300))
        const at = items.findIndex((i) => i.item === mark[1])
        if (items[at]?.itemName === 'Taken over meanwhile') {
          items[at] = { ...items[at], manager: 'CM2', canMark: false }
          return route.fulfill(refusal('DP-DEAD-NOT-YOURS', 'The category has another manager.'))
        }
        const noRow = items[at]?.itemName === 'Night rebuilt meanwhile'
        items[at] = { ...items[at], mark: body.mark, markId: 'M9', markNote: body.note, markedBy: user, markedByName: 'Sara Al-Category-Manager', markedAt: '2026-12-05T11:20:00' }
        return route.fulfill(envelope(noRow ? null : { ...items[at], canMark: true }))
      }
    }
    if (p === 'DemandPlanning/Projection') return route.fulfill(envelope(projection(returnsOn)))
    if (p === 'DemandPlanning/Shortages') return route.fulfill(envelope(shortages(returnsOn)))
    if (p === 'CommandCenter/StoreProfile/1204') return route.fulfill(envelope(STORE_PROFILE))
    if (p === 'CommandCenter/StoreProfile/1204/DeadStock') {
      calls.storeCard++
      return route.fulfill(cardsOn ? envelope(STORE_CARD) : absent())
    }
    if (p === 'CommandCenter/Category') return route.fulfill(envelope(CATEGORY_PROFILE))
    if (p === 'CommandCenter/Category/Skin Care/SellsNowhere') {
      calls.categoryBlock.push(q('classB'))
      return route.fulfill(cardsOn ? envelope(CATEGORY_BLOCK) : absent())
    }
    if (p.startsWith('CommandCenter/')) return route.fulfill(absent())
    return route.fulfill(envelope([]))
  })
  last = { page, errors }
  return { context, page, errors, calls, items }
}

const FIGURES = `${BASE}/demand-planning/dead-stock/figures`
const NOWHERE = `${BASE}/demand-planning/dead-stock/sells-nowhere`
const RAIL = 'nav:not([data-crumb])'
const navLinks = async (page) => page.locator(`${RAIL} a[href^="/demand-planning"]`).evaluateAll((as) => as.map((a) => a.getAttribute('href')))

async function openGroups(page) {
  const top = page.locator(RAIL).locator('button[aria-expanded]', { hasText: /^\s*(Demand planning|تخطيط الطلب)\s*$/i }).first()
  if ((await top.count()) > 0 && (await top.getAttribute('aria-expanded')) === 'false') await top.click({ timeout: 3000 }).catch(() => {})
  await page.waitForTimeout(200)
  const sub = page.locator(`${RAIL} button[aria-expanded="false"][aria-label*="Dead stock"], ${RAIL} button[aria-expanded="false"][aria-label*="المخزون الراكد"]`)
  if ((await sub.count()) > 0) await sub.first().click({ timeout: 3000 }).catch(() => {})
  await page.waitForTimeout(200)
}

/** Nothing scrolls sideways: the document, and every box around `inside` (a table never wider than its place). */
const sideways = (page, inside) =>
  page.evaluate((sel) => {
    const wide = []
    const doc = document.documentElement
    if (doc.scrollWidth > doc.clientWidth + 1) wide.push(`document ${doc.scrollWidth} > ${doc.clientWidth}`)
    for (const start of document.querySelectorAll(sel))
      for (let el = start; el && el !== document.body; el = el.parentElement)
        if (el.scrollWidth > el.clientWidth + 1) wide.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)} ${el.scrollWidth} > ${el.clientWidth}`)
    return [...new Set(wide)]
  }, inside)

const VIEW = ['DemandPlanningDeadStock:01']
const MARKER = [...VIEW, 'DemandPlanningDeadStock:06']
const fmt = (n) => Math.round(n).toLocaleString('en-US')

try {
for (const dir of (process.env.DRIVE_DIRS || 'ltr,rtl').split(',')) {
  console.log(`\n── ${dir.toUpperCase()} ──`)

  // 1. the figures
  {
    const { context, page, errors, calls } = await open(dir, VIEW)
    await page.goto(FIGURES)
    await page.locator('[data-dp-ledger]').waitFor()
    check(`${dir}: page direction`, (await page.evaluate(() => document.documentElement.dir || 'ltr')) === dir)
    await openGroups(page)
    const links = [...new Set(await navLinks(page))]
    check(`${dir}: the menu offers the four dead-stock pages and nothing else of demand planning`,
      JSON.stringify(links) === JSON.stringify(['/demand-planning/dead-stock', '/demand-planning/dead-stock/returns', '/demand-planning/dead-stock/figures', '/demand-planning/dead-stock/sells-nowhere']), JSON.stringify(links))
    check(`${dir}: on the figures only its own leaf is lit`,
      (await page.locator(`${RAIL} a[aria-current="page"]`).evaluateAll((as) => as.map((a) => a.getAttribute('href')))).join() === '/demand-planning/dead-stock/figures')
    check(`${dir}: the ledger is asked for the chain over 13 weeks`, calls.ledger.length === 1 && calls.ledger[0].by === 'chain' && calls.ledger[0].weeks === '13', JSON.stringify(calls.ledger))
    const want = weeks(1)
    check(`${dir}: 13 weeks, the oldest first`, (await page.locator('[data-dp-ledger-week]').count()) === 13 &&
      (await page.locator('[data-dp-ledger-week]').first().getAttribute('data-dp-ledger-week')) === want[0].weekEnding.slice(0, 10) &&
      (await page.locator('[data-dp-ledger-week]').last().getAttribute('data-dp-ledger-week')) === '2026-12-04')
    const cells = await page.locator('[data-dp-ledger-week="2026-12-04"] [data-dp-ledger-cell]').evaluateAll((tds) => tds.map((td) => [td.getAttribute('data-dp-ledger-cell'), td.innerText.trim()]))
    const newest = want.at(-1)
    const sent = ['opening', 'entered', 'sold', 'transferred', 'returned', 'writtenDown', 'other', 'closing'].map((c) => [c, fmt(newest[c])])
    check(`${dir}: 🚩 a week prints its eight figures as the server sent them, in the order of the equation`, JSON.stringify(cells) === JSON.stringify(sent), JSON.stringify(cells))
    // Read back off the SCREEN, the row explains its own change.
    const n = Object.fromEntries(cells.map(([c, v]) => [c, Number(v.replace(/,/g, ''))]))
    check(`${dir}: 🚩 entries and exits explain the change: opening + entered − the five exits = closing, on the screen`,
      n.opening + n.entered - n.sold - n.transferred - n.returned - n.writtenDown - n.other === n.closing, JSON.stringify(n))
    const head = await page.locator('[data-dp-ledger] thead').innerText()
    check(`${dir}: every column is named with its sign, and the equation is said`, /\+ /.test(head) && (head.match(/− /g) ?? []).length === 5 && /= /.test(head) && (await page.locator('[data-dp-figures-weeks]').innerText()).includes('='), head)
    check(`${dir}: a week of three nights and the ledger's first week say so`,
      (await page.locator('[data-dp-ledger-week]').first().locator('[data-dp-ledger-partial]').count()) === 1 && (await page.locator('[data-dp-ledger-week]').first().locator('[data-dp-ledger-baseline]').count()) === 1 && (await page.locator('[data-dp-ledger-partial]').count()) === 1)
    const summary = await page.locator('[data-dp-figures-summary]').innerText()
    check(`${dir}: the value and the change over four weeks, signed`, summary.includes(fmt(newest.closing)) && summary.includes('-5,150,000'), summary)
    check(`${dir}: 🚩 the change says the night it is measured from`, (await page.locator('[data-dp-figures-since]').innerText()).includes('2026-11-06'))
    check(`${dir}: the list newer than the ledger is said`, (await page.locator('[data-dp-figures-note="listAhead"]').count()) === 1 && (await page.locator('[data-dp-figures-note="writeDownsOff"]').count()) === 0)
    const measures = await page.locator('[data-dp-figures-measures]').innerText()
    check(`${dir}: the measures: a share with what it was measured on; nothing measured is said, never 0%`,
      measures.includes('43.8%') && (await page.locator('[data-dp-measure="return"]').innerText()).match(/%/) === null, measures)
    const kids = page.locator('[data-dp-figures-child]')
    check(`${dir}: the regions, the largest value first; the stores with no region are a link too; an unknown change is words`,
      (await kids.count()) === 3 && (await kids.first().getAttribute('data-dp-figures-child')) === 'Center' &&
        (await kids.last().locator('a').getAttribute('href')) === '/demand-planning/dead-stock/figures?by=region&key=' && !/\b0\b/.test((await kids.last().locator('td').nth(2).innerText())))
    await page.screenshot({ path: `${SHOTS}/${dir}-figures.png`, fullPage: true })
    for (const width of [1024, 768]) {
      await page.setViewportSize({ width, height: 900 })
      await page.waitForTimeout(300)
      const wide = await sideways(page, '[data-dp-ledger], [data-dp-figures-children]')
      check(`${dir}: 🚩 no sideways scroll on the figures at ${width}`, wide.length === 0, wide.join(' | '))
      await page.screenshot({ path: `${SHOTS}/${dir}-figures-${width}.png`, fullPage: true })
    }
    await page.setViewportSize({ width: 1500, height: 900 })
    await kids.first().locator('a').click()
    await page.locator('[data-dp-figures="region"] [data-dp-ledger]').waitFor()
    check(`${dir}: a region opens its own figures and lists its stores`, calls.ledger.at(-1).by === 'region' && calls.ledger.at(-1).key === 'Center' && (await page.locator('[data-dp-figures-child="1204"]').count()) === 1 && page.url().includes('by=region'))
    check(`${dir}: the write-down split not set up is said`, (await page.locator('[data-dp-figures-note="writeDownsOff"]').count()) === 1)
    // A region's figures carry halalas (the chain's are whole): each printed week must still add up, on the screen.
    const regionRows = await page.locator('[data-dp-ledger-week]').evaluateAll((trs) =>
      trs.map((tr) => [...tr.querySelectorAll('[data-dp-ledger-cell]')].map((td) => Number(td.innerText.trim().replace(/,/g, '')))))
    const broken = regionRows.filter((r) => r.length !== 8 || r[0] + r[1] - r[2] - r[3] - r[4] - r[5] - r[6] !== r[7])
    check(`${dir}: 🚩 every printed week adds up when the figures have halalas (13 weeks), and none prints -0`,
      regionRows.length === 13 && broken.length === 0 && !/(^|\s)-0(\s|$)/.test(await page.locator('[data-dp-ledger]').innerText()), JSON.stringify(broken.slice(0, 2)))
    await page.locator('[data-dp-figures-child="1204"] a').click()
    await page.locator('[data-dp-figures="store"] [data-dp-ledger]').waitFor()
    check(`${dir}: a store opens its own figures, with a link to its list and the way back to its region`,
      calls.ledger.at(-1).by === 'store' && calls.ledger.at(-1).key === '1204' && (await page.locator('[data-dp-figures-store-list]').getAttribute('href')) === '/demand-planning/dead-stock?store=1204' &&
        (await page.locator('[data-dp-figures-trail] a').last().getAttribute('href')) === '/demand-planning/dead-stock/figures?by=region&key=Center' && (await page.locator('[data-dp-figures-children]').count()) === 0)
    check(`${dir}: 🚩 a change that is not known is words, not 0, and names no night`,
      !/\d/.test(await page.locator('[data-dp-figures-change] dd').innerText()) && (await page.locator('[data-dp-figures-since]').count()) === 0)
    // The stores with no region: their own figures, their stores, and the way back.
    await page.goto(FIGURES)
    await page.locator('[data-dp-figures-child=""] a').click()
    await page.locator('[data-dp-figures="region"] [data-dp-figures-child="1900"]').waitFor()
    check(`${dir}: 🚩 the stores with no region open their own figures and list their stores`,
      calls.ledger.at(-1).by === 'region' && calls.ledger.at(-1).key === '' && /No region|بلا منطقة|بدون منطقة/.test(await page.locator('[data-dp-figures-trail]').innerText()) &&
        (await page.locator('[data-dp-figures-child="1900"] a').getAttribute('href')) === '/demand-planning/dead-stock/figures?by=store&key=1900', page.url())
    await page.setViewportSize({ width: 768, height: 900 })
    await page.waitForTimeout(300)
    const wideStore = await sideways(page, '[data-dp-ledger]')
    check(`${dir}: 🚩 no sideways scroll on a store's figures at 768`, wideStore.length === 0, wideStore.join(' | '))
    check(`${dir}: no page errors (figures)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 2. the items that sell nowhere: a viewer
  {
    const { context, page, errors, calls } = await open(dir, VIEW)
    await page.goto(NOWHERE)
    await page.locator('[data-dp-sn-items]').waitFor()
    check(`${dir}: the list asks for the reader's own, page 1 of 100`, calls.list.length === 1 && calls.list[0].manager === '' && calls.list[0].pageSize === '100', JSON.stringify(calls.list))
    check(`${dir}: a full page of items, in the server's order`, (await page.locator('[data-dp-sn-item]').count()) === 100 && (await page.locator('[data-dp-sn-item]').first().getAttribute('data-dp-sn-item')) === '100500')
    check(`${dir}: 🚩 without the mark grant nobody sees Mark`, (await page.locator('[data-dp-sn-mark-open]').count()) === 0)
    const marked = page.locator('[data-dp-sn-item="100501"]')
    const markedText = await marked.innerText()
    check(`${dir}: 🚩 a mark shows its words, its note and who made it, and when`,
      (await marked.locator('[data-dp-sn-mark="writeoff"]').count()) === 1 && !/writeoff/.test(markedText) && markedText.includes('انتهت صلاحية') && markedText.includes('Sara Al-Category-Manager') && markedText.includes('2026-12-03 10:15'), markedText)
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('[data-dp-sn-export]').click()])
    check(`${dir}: the workbook is the server's file, asked with the list's filters`, download.suggestedFilename() === 'Sells nowhere CM1 2026-12-04.xlsx' && calls.exports.length === 1 && calls.exports[0].manager === '', download.suggestedFilename())
    await page.locator('[data-dp-sn-item="100500"] [data-dp-sn-holders-open]').click()
    await page.locator('[data-dp-sn-holders="100500"]').waitFor()
    check(`${dir}: an item opens to the stores, then the warehouses holding it; the address holds it`,
      calls.holders.join() === '100500' && (await page.locator('[data-dp-sn-holder="store"]').count()) === 2 && (await page.locator('[data-dp-sn-holder="warehouse"]').count()) === 1 && page.url().includes('item=100500') &&
        !/sellsnowhere|markkeep|leave|markdown/.test(await page.locator('[data-dp-sn-holders="100500"]').innerText()))
    await page.screenshot({ path: `${SHOTS}/${dir}-sells-nowhere.png` })
    for (const width of [1024, 768]) {
      await page.setViewportSize({ width, height: 900 })
      await page.waitForTimeout(300)
      const wide = await sideways(page, '[data-dp-sn-items], [data-dp-sn-holders]')
      check(`${dir}: 🚩 no sideways scroll on the items that sell nowhere at ${width} (100 items, long names, holders open)`, wide.length === 0, wide.join(' | '))
      await page.screenshot({ path: `${SHOTS}/${dir}-sells-nowhere-${width}.png` })
    }
    await page.setViewportSize({ width: 1500, height: 900 })
    await page.locator('[data-dp-sn-manager]').selectOption('all')
    await page.waitForTimeout(500)
    check(`${dir}: the picker asks the server for every manager's list, and the address holds it`, calls.list.at(-1).manager === 'all' && page.url().includes('manager=all'), JSON.stringify(calls.list.at(-1)))
    await page.locator('[data-dp-sn-mark-filter]').selectOption('unmarked')
    await page.waitForTimeout(500)
    check(`${dir}: the mark filter asks the server`, calls.list.at(-1).mark === 'unmarked' && calls.list.at(-1).manager === 'all')
    await page.goto(`${NOWHERE}?manager=all&topCategory=Skin+Care&classB=Face`)
    await page.locator('[data-dp-sn-narrowed]').waitFor()
    check(`${dir}: opened from a category profile the list is narrowed to its category, and says so`, calls.list.at(-1).topCategory === 'Skin Care' && calls.list.at(-1).classB === 'Face' && (await page.locator('[data-dp-sn-narrowed]').innerText()).includes('Skin Care'))
    await page.goto(`${NOWHERE}?manager=all&topCategory=%28unclassified%29`)
    await page.locator('[data-dp-sn-narrowed]').waitFor()
    const narrowed = await page.locator('[data-dp-sn-narrowed]').innerText()
    check(`${dir}: 🚩 the items with no category are asked for by the profile's key and named in words, never the raw key`,
      calls.list.at(-1).topCategory === '(unclassified)' && calls.list.at(-1).manager === 'all' && !narrowed.includes('(unclassified)') && /Unclassified|غير مصنّفة/.test(narrowed), narrowed)
    check(`${dir}: no page errors (list, viewer)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 3. the category manager marks
  {
    const { context, page, errors, calls } = await open(dir, MARKER)
    await page.goto(NOWHERE)
    await page.locator('[data-dp-sn-items]').waitFor()
    check(`${dir}: 🚩 Mark shows on the manager's rows and not on a row the server says is another manager's`,
      (await page.locator('[data-dp-sn-item="100500"] [data-dp-sn-mark-open]').count()) === 1 && (await page.locator('[data-dp-sn-item="100502"] [data-dp-sn-mark-open]').count()) === 0 && (await page.locator('[data-dp-sn-mark-open]').count()) === 99)
    await page.locator('[data-dp-sn-item="100500"] [data-dp-sn-mark-open]').click()
    const save = page.locator('[data-dp-sn-mark-save]')
    await save.waitFor()
    await save.click()
    await page.waitForTimeout(300)
    check(`${dir}: 🚩 a mark cannot be saved without a mark: the dialog stays, nothing is sent`, calls.marks.length === 0 && (await page.locator('dialog[open]').count()) === 1 && (await page.locator('dialog[open] [aria-invalid="true"]').count()) >= 1)
    await page.locator('[data-dp-sn-mark-pick]').selectOption('keep')
    await save.click()
    await page.waitForTimeout(300)
    check(`${dir}: 🚩 a mark cannot be saved without a note`, calls.marks.length === 0 && (await page.locator('dialog[open]').count()) === 1)
    await page.locator('[data-dp-sn-mark-note-input]').fill('x'.repeat(201))
    await save.click()
    await page.waitForTimeout(300)
    check(`${dir}: 🚩 a note over 200 characters is not sent`, calls.marks.length === 0 && (await page.locator('dialog[open]').count()) === 1)
    await page.locator('[data-dp-sn-mark-note-input]').fill('  موسمي: يُباع في رمضان  ')
    await save.dblclick()
    await page.locator('[data-dp-sn-item="100500"] [data-dp-sn-mark="keep"]').waitFor()
    check(`${dir}: 🚩 the mark is saved once (a double click sends once), with its note trimmed`,
      calls.marks.length === 1 && calls.marks[0].item === '100500' && calls.marks[0].body.mark === 'keep' && calls.marks[0].body.note === 'موسمي: يُباع في رمضان', JSON.stringify(calls.marks))
    const row = await page.locator('[data-dp-sn-item="100500"]').innerText()
    check(`${dir}: 🚩 the row then shows the mark in words, the note and who made it`, row.includes('موسمي: يُباع في رمضان') && row.includes('Sara Al-Category-Manager') && row.includes('2026-12-05 11:20') && (await page.locator('dialog[open]').count()) === 0, row)
    await page.screenshot({ path: `${SHOTS}/${dir}-marked.png` })
    const before = calls.list.length
    await page.locator('[data-dp-sn-item="100503"] [data-dp-sn-mark-open]').click()
    await page.locator('[data-dp-sn-mark-pick]').selectOption('markdown')
    await page.locator('[data-dp-sn-mark-note-input]').fill('Clear it before the season')
    await save.click()
    await page.locator('[data-dp-sn-item="100503"] [data-dp-sn-mark-open]').waitFor({ state: 'detached' })
    check(`${dir}: a mark the server refuses (another manager's category) closes the dialog, is never sent again, and the list is read again`,
      calls.marks.length === 2 && (await page.locator('dialog[open]').count()) === 0 && calls.list.length > before && (await page.locator('[data-dp-sn-item="100503"] [data-dp-sn-mark="none"]').count()) === 1)
    const reads = calls.list.length
    await page.locator('[data-dp-sn-item="100504"] [data-dp-sn-mark-open]').click()
    await page.locator('[data-dp-sn-mark-pick]').selectOption('supplier')
    await page.locator('[data-dp-sn-mark-note-input]').fill('Back to the supplier')
    await save.click()
    await page.locator('[data-dp-sn-item="100504"] [data-dp-sn-mark="supplier"]').waitFor()
    check(`${dir}: 🚩 a mark answered with no row closes the dialog and reads the list again (the mark shows from the read)`,
      calls.marks.length === 3 && (await page.locator('dialog[open]').count()) === 0 && calls.list.length > reads)
    check(`${dir}: no page errors (marking)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 4. parts that are absent
  {
    const { context, page, errors } = await open(dir, MARKER, { ledgerOn: false, sellsNowhereOn: false })
    await page.goto(FIGURES)
    await page.locator('[data-dp-figures-off]').waitFor()
    check(`${dir}: 🚩 the figures switched off say so and draw nothing else`, (await page.locator('[data-dp-ledger]').count()) === 0 && (await page.locator('[data-dp-figures-summary]').count()) === 0)
    await page.goto(NOWHERE)
    await page.locator('[data-dp-sn-off]').waitFor()
    check(`${dir}: 🚩 the items that sell nowhere switched off say so and draw nothing else`, (await page.locator('[data-dp-sn-items]').count()) === 0 && (await page.locator('[data-dp-sn-export]').count()) === 0)
    check(`${dir}: no page errors (off)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
  {
    const { context, page, calls } = await open(dir, ['DemandPlanningDeadStock:06', 'DemandPlanning:03'])
    await page.goto(NOWHERE)
    await page.waitForTimeout(1200)
    check(`${dir}: without the view grant the list is denied and never read (the mark key alone opens nothing)`, (await page.locator('[data-dp-sn]').count()) === 0 && calls.list.length === 0)
    await context.close()
  }

  // 5. the command center: the store profile's card and the category profile's block (in the page's own language)
  const lang = dir === 'rtl' ? '?lang=ar' : ''
  for (const cardsOn of [true, false]) {
    const { context, page, errors, calls } = await open(dir, ['Analytics:03', ...VIEW], { cardsOn })
    await page.goto(`${BASE}/analytics/command-center/store/1204${lang}`)
    await page.locator('[data-cc-store="1204"]').waitFor()
    await page.waitForTimeout(600)
    if (cardsOn) {
      const card = page.locator('[data-cc-dead-stock="store"]')
      const text = await card.innerText()
      check(`${dir}: the store profile shows the store's dead-stock value, its change and a link to the store's list`,
        text.includes('1,000,000') && text.includes('-3,200') && (await card.locator('[data-cc-dead-stock-link]').getAttribute('href')) === '/demand-planning/dead-stock?store=1204', text)
      check(`${dir}: 🚩 the card's change says the night it is measured from`, (await card.locator('[data-cc-dead-stock-figure="change4w"]').innerText()).includes('2026-11-06'))
      check(`${dir}: the open return is named in words, with a link`, !/\bwaiting\b/.test(text) && (await card.locator('[data-cc-dead-stock-return-link]').getAttribute('href')) === '/demand-planning/dead-stock/returns?return=RET1')
      if (dir === 'rtl') check(`${dir}: the card reads in Arabic on the Arabic page`, /المخزون الراكد/.test(text) && /بانتظار الفرع/.test(text) && !/Dead stock/.test(text), text)
      await page.screenshot({ path: `${SHOTS}/${dir}-store-profile.png`, fullPage: true })
    } else check(`${dir}: 🚩 the store profile's card is absent when its route does not return it`, calls.storeCard >= 1 && (await page.locator('[data-cc-dead-stock]').count()) === 0)
    await page.goto(`${BASE}/analytics/command-center/category/top/${encodeURIComponent('Skin Care')}${lang}`)
    await page.locator('[data-cc-category-level]').waitFor()
    await page.waitForTimeout(600)
    if (cardsOn) {
      const block = page.locator('[data-cc-sells-nowhere]')
      const text = await block.innerText()
      check(`${dir}: the category profile shows its items that sell nowhere and links to the list narrowed to the category`,
        text.includes('42') && text.includes('96,400') && text.includes('71,000') && (await block.locator('[data-cc-sells-nowhere-link]').getAttribute('href')) === '/demand-planning/dead-stock/sells-nowhere?manager=all&topCategory=Skin+Care', text)
      if (dir === 'rtl') check(`${dir}: the block reads in Arabic on the Arabic page`, /لا تُباع في أي فرع/.test(text) && !/Items that sell nowhere/.test(text), text)
    } else check(`${dir}: 🚩 the category profile's block is absent when its route does not return it`, calls.categoryBlock.length >= 1 && (await page.locator('[data-cc-sells-nowhere]').count()) === 0)
    check(`${dir}: no page errors (command center, cards ${cardsOn ? 'on' : 'absent'})`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 6. the returns on the Shortages and Projection pages
  for (const returnsOn of [true, false]) {
    const { context, page, errors } = await open(dir, ['DemandPlanning:03', ...VIEW], { returnsOn })
    await page.goto(`${BASE}/demand-planning/projection?warehouse=C100&item=100234`)
    await page.locator('[data-dp-projection-summary]').waitFor()
    await page.waitForTimeout(600)
    const dayHeads = await page.locator('[data-dp-projection-days] .ag-header-cell').count()
    if (returnsOn) {
      const proposed = await page.locator('[data-dp-projection-returns-proposed]').innerText()
      check(`${dir}: the projection says what is proposed back from stores, and that it is not counted`, proposed.includes('30') && /not counted|غير محسوب/.test(proposed), proposed)
      check(`${dir}: the days gain the returns' own column, and the returns are listed with their kind in words`,
        dayHeads === 6 && (await page.locator('[data-dp-projection-returns] [data-dp-return-kind="issued"]').count()) === 1 && (await page.locator('[data-dp-projection-returns] [data-dp-return-kind="proposed"]').count()) === 1, String(dayHeads))
      await page.locator('[data-dp-projection-returns] [data-dp-return-kind="issued"]').click()
      await page.waitForURL(/dead-stock\/returns\?return=RET1/)
      check(`${dir}: a return's row opens its return`, true)
    } else
      check(`${dir}: 🚩 with returns off the projection shows nothing of them`,
        dayHeads === 5 && (await page.locator('[data-dp-projection-returns-proposed]').count()) === 0 && (await page.locator('[data-dp-projection-returns-section]').count()) === 0, String(dayHeads))
    await page.goto(`${BASE}/demand-planning/shortages?warehouse=C100`)
    await page.locator('[data-dp-shortages-grid] .ag-row').first().waitFor()
    const ids = await page.locator('[data-dp-shortages-grid] .ag-header-cell').evaluateAll((hs) => hs.map((h) => h.getAttribute('col-id')))
    const has = ids.includes('returnQty') || ids.includes('proposedReturnQty')
    // AG Grid draws only the columns in view: ask its column model through the header row's aria count instead.
    const cols = Number(await page.locator('[data-dp-shortages-grid] [role="treegrid"], [data-dp-shortages-grid] [role="grid"]').first().getAttribute('aria-colcount'))
    check(`${dir}: the shortage list ${returnsOn ? 'gains its two return columns' : 'has no return column with returns off'}`, returnsOn ? cols === 16 : cols === 14 && !has, `${cols} columns`)
    check(`${dir}: no page errors (supply pages, returns ${returnsOn ? 'on' : 'off'})`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
}
} catch (e) {
  if (last) {
    await last.page.screenshot({ path: `${SHOTS}/failure-figures.png`, fullPage: true }).catch(() => {})
    console.log(`THREW at ${last.page.url()}
  page errors: ${last.errors.join(' | ') || 'none'}
  page says: ${(await last.page.locator('body').innerText().catch(() => '')).slice(0, 600)}`)
  }
  throw e
}

await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
