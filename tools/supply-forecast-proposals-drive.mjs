// Command center: forecast accuracy in the supply room, and proposals marked by their source (oms 1050; BackOffice spec 4791,
// tickets 4795, 4797, 4798, 4799).
//
// Drives the REAL app in Chromium against a STUB of SIS.Api (`CommandCenter/Supply` with and without its `forecast` member,
// `CommandCenter/Supply/Series`, `DemandPlanning/Masters/Changes` and `/Changes/{id}`). In English and Arabic it asserts:
//   1. the supply room with `forecast`: the section, error and bias per speed class over every warehouse and per warehouse,
//      the bias in words ("ordered too much" / "too little"), the 13 weeks behind; speed classes by label, never "grade";
//   2. `forecast` with `available: false`: "not available yet" and no table;
//   3. the route without `forecast` (switched off): no section;
//   4. the change requests list: each proposal marked by its source (cover targets, an event, a promotion) with the bench's
//      score or the factor behind it; a person's request says a person;
//   5. a proposed request's page: what proposed it — the bench table for cover targets, the factor and the promotion's past
//      promotions for a promotion;
//   6. the document's direction; no raw locale key; no page errors. Screenshots in SHOTS.
//
//   1. run the app:  npx vite --port 5250 --strictPort
//   2. PLAYWRIGHT_FROM=E:/Projects/OMS_React/package.json PLAYWRIGHT_CHANNEL=msedge DRIVE_PORT=5250 node tools/supply-forecast-proposals-drive.mjs
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { permissions } from './permissions-stub.mjs'
const require = createRequire(process.env.PLAYWRIGHT_FROM || 'C:/Playground/frontend/package.json')
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5250}`
const SHOTS = 'tools/.supply-forecast-proposals-shots'
mkdirSync(SHOTS, { recursive: true })

const results = []
const check = (name, pass, detail = '') => {
  results.push({ name, pass: !!pass })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`)
}
const envelope = (data, { status = 200, success = true, message = '' } = {}) => ({
  status,
  contentType: 'application/json',
  body: JSON.stringify({ statusCode: status, success, message, errors: [], data }),
})

// ── The supply room ────────────────────────────────────────────────────────────────────────────────────────────────
const REASONS = { Blocked: 0, CountLock: 0, NoStockAnywhere: 2, NoStockAtSupplyingWarehouse: 1, OnExcludedList: 0, SharedShortStock: 0, Unexplained: 0, ZeroedByPercentage: 0 }
const level = (key) => ({
  key, asked: 100, pending: 2, judged: 98, sentInFull: 90, sentReduced: 5, sentDifferentQuantity: 0, notSent: 3, unitsAsked: 1000, unitsPending: 20,
  unitsJudged: 980, unitsSent: 940, linesShare: 0.918367, unitsShare: 0.959184, reasons: REASONS, last28Days: null,
})
const fig = (warehouse, speedClass, category, error, bias, storeItems = 120) => ({
  warehouse, speedClass, category, storeItems, forecastUnits: 1000, soldUnits: error == null ? 0 : 950, absErrorUnits: 180, biasUnits: 50, error, bias,
})
const history = []
for (let i = 0; i < 13; i++) {
  if (i === 2) continue // a week with no stored night
  const d = new Date(Date.UTC(2026, 11, 4) - i * 7 * 86400000).toISOString().slice(0, 10)
  history.push({ night: `${d}T00:00:00`, speedClass: 'fast', error: 0.18 + i / 100, bias: 0.05 - i / 100 })
  history.push({ night: `${d}T00:00:00`, speedClass: 'medium', error: 0.41, bias: -0.08 })
}
const FORECAST = {
  warehouse: '', available: true, night: '2026-12-04T00:00:00', keptSince: '2026-08-01T00:00:00', daysKept: 126, daysNeeded: 28,
  classes: [fig('', 'fast', '', 0.1834, 0.0526, 900), fig('', 'medium', '', 0.412, -0.0815, 600), fig('', 'slow', '', 0.77, 0.0002, 300), fig('', 'new', '', null, null, 4)],
  categories: [fig('', 'fast', 'Skin care', 0.15, 0.04), fig('', 'fast', '', 0.2, 0.0003), fig('', 'medium', 'العناية بالبشرة', 0.38, -0.09)],
  warehouses: [fig('DR01', 'fast', '', 0.17, 0.05), fig('DR01', 'medium', '', 0.4, -0.08), fig('DR02', 'fast', '', 0.2, 0.06), fig('DR02', 'slow', '', 0.8, -0.3)],
  history,
}
const room = (forecast) => ({
  night: '2026-12-04', dataAsOf: '2026-12-04', available: true, band: null, chain: level('all'), warehouses: [level('DR01'), level('DR02')],
  regions: [level('Center')], categories: [level('Skin care')], cards: [], ...(forecast === undefined ? {} : { forecast }),
})

// ── Change requests ────────────────────────────────────────────────────────────────────────────────────────────────
const rule = (kind, value) => ({
  ruleId: '01RULE', kind, storeScope: 'cluster', storeKey: '3', itemScope: 'category', itemKey: 'C12', fromDate: '2026-12-10T00:00:00',
  toDate: '2027-03-09T00:00:00', value, reason: '', origin: 'request', createdBy: 'DP-PROPOSER', addedTime: '2026-12-04T06:00:00', requestId: '',
})
const bench = (over) => ({ method: 'today', storeItems: 30, units: 900, emptyShelfDays: 120, unitsShort: 40, stockUnitsAvg: 300, stockValueAvg: 5200, stockDays: 40.2, ...over })
const request = (id, over) => ({
  requestId: id, changeKind: 'Setting', action: 'add', state: 'waiting', reason: 'Proposed', storesInScope: 4, approver: 'lead', targetRuleId: '',
  endDate: '0001-01-01T00:00:00', createdBy: 'DP-PROPOSER', addedTime: '2026-12-04T06:00:00', decidedBy: '', decidedTime: '0001-01-01T00:00:00',
  refusalReason: '', rules: [rule('CoverDays', 21)], target: null, effect: null, source: '', sourceRef: '', sourceFigures: null, ...over,
})
const REQUESTS = [
  request('01COVER', {
    source: 'cover-targets', sourceRef: 'cover|DR01|C12|3',
    sourceFigures: {
      benchFrom: '2026-09-05T00:00:00', benchTo: '2026-12-03T00:00:00', benchToday: bench({}),
      benchProposed: bench({ method: 'targets', emptyShelfDays: 80, stockDays: 35.5, stockValueAvg: 4800, unitsShort: 22 }),
      benchNote: '28 of 30 store-items replayed (the others were not ordered in the period).', storeItems: 30,
    },
  }),
  request('01EVENT', {
    changeKind: 'Uplift', rules: [rule('Uplift', 25)], source: 'event', sourceRef: 'event|ramadan|2027|C12|3',
    sourceFigures: {
      factor: 1.25, storeItems: 140,
      event: {
        eventKey: 'ramadan', eventName: 'رمضان', eventFrom: '2027-02-08T00:00:00', eventTo: '2027-03-09T00:00:00', lastFrom: '2026-02-18T00:00:00',
        lastTo: '2026-03-19T00:00:00', beforeFrom: '2025-12-24T00:00:00', beforeTo: '2026-02-17T00:00:00', category: 'C12', cluster: 3, stores: 14,
        eventUnits: 5000, eventInStockDays: 4000, beforeUnits: 4000, beforeInStockDays: 4000, outOfStockDays: 120, eventDailySale: 1.25, beforeDailySale: 1,
      },
    },
  }),
  request('01PROMO', {
    changeKind: 'Uplift', rules: [rule('Uplift', -12.5)], source: 'promotion', sourceRef: '4400012',
    sourceFigures: {
      factor: 0.875, storeItems: 60,
      promotion: {
        number: '4400012', name: 'Vitamins 20% off', from: '2026-12-20T00:00:00', to: '2026-12-31T00:00:00', type: 'percent_off', category: 'Vitamins',
        items: 12, stores: 300, allStores: true, upliftPercent: -12.5,
        past: [{ number: '4400001', name: 'Vitamins summer', from: '2026-06-01T00:00:00', to: '2026-06-14T00:00:00', change: -0.125 }],
      },
    },
  }),
  request('01PERSON', { createdBy: 'msartawi', reason: 'Typed by a planner' }),
]

const browser = await chromium.launch(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {})

async function open(dir, { forecast } = {}) {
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
    if (p === 'Auth/Me') return route.fulfill(envelope({ authenticated: true, userId: 'msartawi', currentStoreCode: 'P001' }))
    if (p === 'Auth/Permissions') return route.fulfill(permissions(['Analytics:03', 'DemandPlanning:03', 'DemandPlanningMasters:02'], { commandCenterOn: true }))
    if (p === 'CommandCenter/Supply') return route.fulfill(envelope(room(forecast)))
    if (p === 'CommandCenter/Supply/Series') return route.fulfill(envelope({ by: 'chain', key: '', from: '2026-09-05', to: '2026-12-04', band: null, points: [] }))
    if (p === 'DemandPlanning/Masters/Changes') return route.fulfill(envelope({ total: REQUESTS.length, page: 1, pageSize: 100, requests: REQUESTS }))
    const one = /^DemandPlanning\/Masters\/Changes\/(\w+)$/.exec(p)
    if (one) return route.fulfill(envelope(REQUESTS.find((r) => r.requestId === one[1])))
    return route.fulfill(envelope({}))
  })
  return { context, page, errors }
}

/** Text without the bidi isolates the page puts around each value (`fsi`). */
const plain = (text) => text.replace(/[\u2066-\u2069]/g, '')
const rawKeys = async (page) =>
  plain(await page.locator('body').innerText()).match(/\b(supply\.forecast|changes\.(source|basis|col)|change\.source|bench\.metric)\.[a-zA-Z.-]+/g) ?? []
const isRtl = (page) => page.evaluate(() => [...document.querySelectorAll('[dir]')].some((e) => e.getAttribute('dir') === 'rtl'))

const W = {
  ltr: { over: 'Ordered too much, by 5.3%', under: 'Ordered too little, by 8.2%', daily: 'Daily', notYet: 'not available yet', cover: 'Cover targets', event: 'An event', promotion: 'A planned promotion', person: 'A person', bench: 'Bench: 80 empty-shelf days against 120 today; 35.5 days of stock against 40.2', factorEvent: 'رمضان: factor +25 %', factorPromo: '4400012 Vitamins 20% off: factor -12.5 %', past: '-12.5 % over 2026-06-01 to 2026-06-14' },
  rtl: { over: 'طُلب أكثر من اللازم، بنسبة 5.3%', under: 'طُلب أقل من اللازم، بنسبة 8.2%', daily: 'يومي', notYet: 'غير متاحة بعد', cover: 'أهداف التغطية', event: 'مناسبة', promotion: 'عرض ترويجي مخطط', person: 'شخص', bench: 'منصة الاختبار: 80 يوم رف فارغ مقابل 120 اليوم؛ 35.5 يوم مخزون مقابل 40.2', factorEvent: 'رمضان: المعامل +25 %', factorPromo: '4400012 Vitamins 20% off: المعامل -12.5 %', past: '-12.5 % من 2026-06-01 إلى 2026-06-14' },
}

const SUPPLY = `${BASE}/analytics/command-center/supply`

for (const dir of ['ltr', 'rtl']) {
  console.log(`\n── ${dir.toUpperCase()} ──`)
  const w = W[dir]
  const lang = dir === 'rtl' ? 'ar' : 'en'
  // 1. the section
  {
    const { context, page, errors } = await open(dir, { forecast: FORECAST })
    await page.goto(`${SUPPLY}?lang=${lang}`)
    await page.waitForSelector('[data-cc-supply-section="forecast"]')
    const section = page.locator('[data-cc-supply-section="forecast"]')
    const fast = plain(await section.locator('[data-cc-forecast-chain] [data-cc-forecast-row="fast"]').innerText())
    check(`${dir} 1 fast class over every warehouse: label, code, error, bias in words`, fast.includes(w.daily) && fast.includes('fast') && fast.includes('18.3%') && fast.includes(w.over), fast)
    const medium = plain(await section.locator('[data-cc-forecast-chain] [data-cc-forecast-row="medium"]').innerText())
    check(`${dir} 1 a forecast that ran under reads "too little"`, medium.includes(w.under), medium)
    check(`${dir} 1 per warehouse and class`, (await section.locator('[data-cc-forecast-warehouse]').count()) === 4)
    check(`${dir} 1 13 weeks behind, one a gap`, (await section.locator('[data-cc-forecast-week]').count()) === 13 && (await section.locator('[data-cc-forecast-gap]').count()) === 1)
    check(`${dir} 1 never called a grade or a health class`, !/grade|health|درجة|صحة/i.test(await section.innerText()))
    check(`${dir} 6 the page is ${dir}`, (await isRtl(page)) === (dir === 'rtl'))
    // Every bias cell carries words: no colour carries the meaning alone.
    const biasTexts = await section.locator('[data-cc-forecast-bias]').allInnerTexts()
    check(`${dir} 1 every bias is words`, biasTexts.length > 10 && biasTexts.every((t) => t.trim().length > 0))
    check(`${dir} 6 no raw key (supply)`, (await rawKeys(page)).length === 0, (await rawKeys(page)).join(','))
    await section.screenshot({ path: `${SHOTS}/supply-forecast-${dir}.png` })
    check(`${dir} 6 no page errors (supply)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
  // 2. not available yet
  {
    const { context, page, errors } = await open(dir, { forecast: { ...FORECAST, available: false, night: null, daysKept: 12, keptSince: '2026-11-23T00:00:00', classes: [], categories: [], warehouses: [], history: [] } })
    await page.goto(`${SUPPLY}?lang=${lang}`)
    await page.waitForSelector('[data-cc-supply-section="forecast"]')
    const text = plain(await page.locator('[data-cc-supply-section="forecast"]').innerText())
    check(`${dir} 2 not available yet under 28 days, no table`, text.includes(w.notYet) && (await page.locator('[data-cc-supply-section="forecast"] table').count()) === 0, text)
    check(`${dir} 6 no page errors (not yet)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
  // 2b. a read that failed (spec 4791 review, `readFailed`): "could not be read", never "not available yet", no table
  {
    const { context, page, errors } = await open(dir, { forecast: { ...FORECAST, readFailed: true, available: false, night: null, daysKept: 0, keptSince: null, classes: [], categories: [], warehouses: [], history: [] } })
    await page.goto(`${SUPPLY}?lang=${lang}`)
    await page.waitForSelector('[data-cc-supply-section="forecast"]')
    const section = page.locator('[data-cc-supply-section="forecast"]')
    const text = plain(await section.innerText())
    check(`${dir} 2b a failed read says so, not "not available yet", no table`, (await section.locator('[data-cc-supply-na="forecast-read-failed"]').count()) === 1 && !text.includes(w.notYet) && (await section.locator('table').count()) === 0, text)
    check(`${dir} 6 no page errors (read failed)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
  // 3. the route without forecast
  {
    const { context, page, errors } = await open(dir, { forecast: undefined })
    await page.goto(`${SUPPLY}?lang=${lang}`)
    await page.waitForSelector('[data-cc-supply]')
    check(`${dir} 3 no forecast member: no section`, (await page.locator('[data-cc-supply-section="forecast"]').count()) === 0)
    check(`${dir} 6 no page errors (absent)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
  // 4. the change requests list. The demand-planning pages run in the app's language (English, `lng: 'en'`) laid out in the
  // stored direction; their Arabic words are proven by `proposal-source-i18n.test.ts`, as 1049's are.
  const dp = W.ltr
  {
    const { context, page, errors } = await open(dir)
    await page.goto(`${BASE}/demand-planning/changes`)
    await page.waitForSelector('[data-dp-changes-grid] .ag-row')
    const cell = async (id, col) => plain(await page.locator(`[data-dp-changes-grid] .ag-row[row-id="${id}"] [col-id="${col}"]`).first().innerText())
    check(`${dir} 4 cover targets marked, with the bench's score`, (await cell('01COVER', 'source')) === dp.cover && (await cell('01COVER', 'basis')) === dp.bench, `${await cell('01COVER', 'source')} | ${await cell('01COVER', 'basis')}`)
    check(`${dir} 4 an event marked, with its factor`, (await cell('01EVENT', 'source')) === dp.event && (await cell('01EVENT', 'basis')) === dp.factorEvent, `${await cell('01EVENT', 'source')} | ${await cell('01EVENT', 'basis')}`)
    check(`${dir} 4 a promotion marked, with its factor`, (await cell('01PROMO', 'source')) === dp.promotion && (await cell('01PROMO', 'basis')) === dp.factorPromo, `${await cell('01PROMO', 'source')} | ${await cell('01PROMO', 'basis')}`)
    check(`${dir} 4 a person's request says a person`, (await cell('01PERSON', 'source')) === dp.person && (await cell('01PERSON', 'basis')) === '')
    check(`${dir} 6 the document is ${dir} (list)`, (await page.evaluate(() => document.documentElement.dir || 'ltr')) === dir)
    check(`${dir} 6 no raw key (list)`, (await rawKeys(page)).length === 0, (await rawKeys(page)).join(','))
    await page.screenshot({ path: `${SHOTS}/changes-${dir}.png`, fullPage: true })
    check(`${dir} 6 no page errors (list)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
  // 5. a proposed request's page
  {
    const { context, page, errors } = await open(dir)
    await page.goto(`${BASE}/demand-planning/changes/01COVER`)
    await page.waitForSelector('[data-dp-change-source="cover-targets"]')
    const empty = plain(await page.locator('[data-dp-change-bench-row="emptyShelfDays"]').innerText())
    check(`${dir} 5 cover targets: the bench, today against the proposal`, /120\s+80/.test(empty), empty)
    check(`${dir} 5 the bench note`, (await page.locator('[data-dp-change-bench-note]').count()) === 1)
    await page.screenshot({ path: `${SHOTS}/change-cover-${dir}.png`, fullPage: true })
    await page.goto(`${BASE}/demand-planning/changes/01PROMO`)
    await page.waitForSelector('[data-dp-change-source="promotion"]')
    const past = plain(await page.locator('[data-dp-change-past="4400001"]').innerText())
    check(`${dir} 5 a promotion: its past promotions in percent`, past.includes(dp.past), past)
    await page.goto(`${BASE}/demand-planning/changes/01PERSON`)
    await page.waitForSelector('[data-dp-change="01PERSON"] [data-dp-change-rules]')
    check(`${dir} 5 a person's request: no source section`, (await page.locator('[data-dp-change-source]').count()) === 0)
    check(`${dir} 6 no raw key (request)`, (await rawKeys(page)).length === 0, (await rawKeys(page)).join(','))
    check(`${dir} 6 no page errors (request)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
}

await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
