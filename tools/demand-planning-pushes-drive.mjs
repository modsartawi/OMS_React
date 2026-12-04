// Demand planning — the Pushes page drive (oms 1036; BackOffice spec 4716, tickets 4740 / 4741 / 4744).
//
// Drives the REAL app in a browser against a STUB of SIS.Api's `DemandPlanning/Pushes*` doors. In LTR and RTL it asserts:
//   1. without `DemandPlanningPushes:03`: no Pushes leaf, the denied card, no push call;
//   2. the priority line says pushes come last when stock is short (also on a release that names its own order);
//   3. a plan is checked store by store: the tiles equal the sums of the stub's rows (stores, stores that get it, stores
//      skipped, units), one grid row per store and item, each skipped/reduced row names the guard;
//   4. a guard turned off is named on the form, and the request carries it; Ask for approval saves once (double click);
//      the author sees no Approve and is told another planner approves;
//   5. an upload with unknown stores or items names its rows and saves nothing;
//   6. the approver sees the guard turned off BEFORE Approve, and approves once; a plan in progress shows its drawn stores;
//   7. the Measured tab lists earlier pushes with the share sold and the reading;
//   8. RTL lays out right to left; no page errors.
//
//   1. run the app:  npx vite --port 5216 --strictPort
//   2. DRIVE_PORT=5216 node tools/demand-planning-pushes-drive.mjs
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { permissions } from './permissions-stub.mjs'
const require = createRequire(process.env.PLAYWRIGHT_FROM || 'C:/Playground/frontend/package.json')
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5216}`
const SHOTS = 'tools/.demand-planning-pushes-shots'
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
const refused = (code, message, data = null) =>
  envelope(data, { status: 400, success: false, message, errors: [{ errorCode: code, internalErrorCode: '', errorMessage: message }] })

const NONE = '0001-01-01T00:00:00'
const PLAN = '01JDPPUSH0000000000000001'
const RUN = '01JDP4716RUN0000000000009'

// The guards' view of a plan of 2 items x 4 stores, worked by hand: S101 gets both (24 + 12); S102 is above the ceiling
// (44 days) for both; S103 is blocked for the first item and gets the second (12); S104 is reduced to its shelf room (10)
// for the first and gets the second (12). Stores 4, getting 3 (S101, S103, S104), skipped 1 (S102), units 70, planned 144.
const checkOf = (store, item, plannedQty, over = {}) => ({
  store, item, plannedQty, stock: 0, onTheWay: 0, averageSale: 1.2, daysOfCover: 0, shelfMax: 0, qty: plannedQty, outcome: 'Sent',
  reason: '', checkedTime: '2026-12-04T10:00:00', ...over,
})
const CHECKS = [
  checkOf('S101', '108810', 24),
  checkOf('S101', '108811', 12),
  checkOf('S102', '108810', 24, { stock: 53, averageSale: 1.2, daysOfCover: 44.17, qty: 0, outcome: 'Skipped', reason: 'PushCoverAboveCeiling' }),
  checkOf('S102', '108811', 12, { stock: 40, averageSale: 0.9, daysOfCover: 44.44, qty: 0, outcome: 'Skipped', reason: 'PushCoverAboveCeiling' }),
  checkOf('S103', '108810', 24, { qty: 0, outcome: 'Skipped', reason: 'PushBlocked' }),
  checkOf('S103', '108811', 12),
  checkOf('S104', '108810', 24, { stock: 8, shelfMax: 18, qty: 10, outcome: 'SentDifferentQuantity', reason: 'PushShelfMaximum' }),
  checkOf('S104', '108811', 12, { averageSale: 0 , daysOfCover: null }),
]
const EXPECT = { stores: 4, getting: 3, skipped: 1, units: 70 }

const LINES_TEXT = CHECKS.map((c) => `${c.store}\t${c.item}\t${c.plannedQty}`).join('\n')

function planFrom(body, { id = PLAN, author = 'msartawi', state = 'Draft', drawn = 0 } = {}) {
  const off = []
  if (body.guards && !body.guards.skipBlocked) off.push('Blocked')
  if (body.guards && !body.guards.skipAboveCover) off.push('Cover')
  if (body.guards && !body.guards.shelfMaximum) off.push('Shelf')
  const stores = [...new Set(CHECKS.map((c) => c.store))].map((store, i) => ({
    store, region: i % 2 ? 'East' : 'Center', units: 36, sentQty: i < drawn ? 36 : 0, drawn: i < drawn, waveCodes: i < drawn ? 'W49' : '',
    releaseDay: i < drawn ? '2026-12-05T00:00:00' : NONE,
    lines: CHECKS.filter((c) => c.store === store).map((c, j) => ({
      extraLineId: `${store}-${j}`, item: c.item, description: j ? 'Sunscreen SPF 30 لوشن' : 'Sunscreen SPF 50+ 200 ml', qty: c.plannedQty,
      drawnRunId: i < drawn ? RUN : '', drawnReleaseId: i < drawn ? 'REL1' : '', drawnTime: i < drawn ? '2026-12-05T06:00:00' : NONE,
      waveCode: i < drawn ? 'W49' : '', releaseDay: i < drawn ? '2026-12-05T00:00:00' : NONE,
      outcome: i < drawn ? (c.outcome === 'Skipped' ? 'Skipped' : 'Sent') : '', reason: i < drawn ? c.reason : '', sentQty: i < drawn ? c.qty : 0, check: c,
    })),
  }))
  return {
    pushPlanId: id, extraOrderId: 'XO1', name: body.name, basis: body.basis, rule: body.rule, warehouse: body.warehouse, storageLocation: '',
    reason: body.reason, state, author, addedTime: '2026-12-04T10:00:00', updatedTime: '2026-12-04T10:00:00',
    approvedBy: state === 'Draft' ? '' : 'approver', approvedTime: state === 'Draft' ? NONE : '2026-12-04T11:00:00', cancelledBy: '', cancelledTime: NONE,
    drawnTime: NONE, storeCount: 4, drawnStores: drawn, lineCount: 8, units: 144, drawnLines: drawn * 2,
    items: [
      { item: '108810', description: 'Sunscreen SPF 50+ 200 ml', qty: 24, packs: 0, stores: 4, units: 96, shelfMax: 18 },
      { item: '108811', description: 'Sunscreen SPF 30 لوشن', qty: 12, packs: 0, stores: 4, units: 48, shelfMax: 0 },
    ],
    guards: body.guards, guardsOff: off, stores,
  }
}

const MEASURES = {
  total: 2, page: 1, pageSize: 200, threshold: 0.5, status: 'done', error: '',
  plans: [
    { pushPlanId: 'M1', extraOrderId: 'X1', name: 'Winter cough range', warehouse: 'C200', state: 'Drawn', approvedTime: '2026-09-01T10:00:00',
      drawnTime: '2026-09-02T06:00:00', measuredTime: '2026-11-08T02:00:00', measureWeek: '2026-11-08T00:00:00', measureFrom: '2026-09-04T00:00:00',
      measureTo: '2026-10-29T00:00:00', stores: 212, unitsSent: 9600, unitsSold: 6816, share: 0.71, reading: 'Sold' },
    { pushPlanId: 'M2', extraOrderId: 'X2', name: 'Hair care promotion', warehouse: 'C200', state: 'Drawn', approvedTime: '2026-09-08T10:00:00',
      drawnTime: '2026-09-09T06:00:00', measuredTime: '2026-11-15T02:00:00', measureWeek: '2026-11-15T00:00:00', measureFrom: '2026-09-11T00:00:00',
      measureTo: '2026-11-05T00:00:00', stores: 180, unitsSent: 14200, unitsSold: 4828, share: 0.34, reading: 'OnShelf' },
  ],
}

const browser = await chromium.launch(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {})

async function open(dir, keys, user = 'msartawi', seed = null) {
  const context = await browser.newContext({ viewport: { width: 1500, height: 1000 } })
  const page = await context.newPage()
  const errors = []
  const calls = { pushes: 0, resolve: [], create: [], uploads: 0, approves: 0 }
  let plan = seed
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
    if (!p.startsWith('DemandPlanning/Pushes')) return route.fulfill(envelope([]))
    calls.pushes++
    const base = 'DemandPlanning/Pushes'
    if (p === `${base}/Measures`) return route.fulfill(envelope(MEASURES))
    if (p === `${base}/Matrix`) return route.fulfill(envelope({ copy: null, clusters: [1, 2, 3, 4, 5, 6], regions: ['Center', 'East'] }))
    if (p === `${base}/Resolve`) {
      calls.resolve.push(body())
      return route.fulfill(envelope({ lines: CHECKS.map((c) => ({ store: c.store, item: c.item, qty: c.plannedQty })), storeCount: 4, itemCount: 2, units: 144,
        matrixNight: NONE, guards: body().guards, checks: CHECKS }))
    }
    if (p === `${base}/Upload`) {
      calls.uploads++
      return route.fulfill(refused('DP-PUSH-UPLOAD', 'The file has 2 rows that cannot be read.', {
        code: 'DP-PUSH-UPLOAD',
        rows: [
          { row: 3, field: 'store', value: 'X999', message: 'Unknown store X999' },
          { row: 7, field: 'item', value: '4242', message: 'Unknown item 4242' },
        ],
      }))
    }
    if (p === base && method === 'POST') {
      const b = body()
      calls.create.push(b)
      plan = planFrom(b, { author: user })
      return route.fulfill(envelope(plan))
    }
    if (p === base) return route.fulfill(envelope({ total: plan ? 1 : 0, page: 1, pageSize: 200, plans: plan ? [{ ...plan, items: [], stores: [] }] : [] }))
    if (p === `${base}/${PLAN}`) return route.fulfill(envelope(plan))
    if (p === `${base}/${PLAN}/Approve`) {
      calls.approves++
      plan = { ...plan, state: 'Approved', approvedBy: user, approvedTime: '2026-12-04T12:00:00' }
      return route.fulfill(envelope(plan))
    }
    return route.fulfill(envelope(null, { status: 404, success: false }))
  })
  return { context, page, errors, calls, get plan() { return plan } }
}

const PUSHES = `${BASE}/demand-planning/other-orders/pushes`
const LEAF = 'nav a[href="/demand-planning/other-orders/pushes"]'
const tileValue = async (page, name) => Number(await page.locator(`[data-dp-push-tile="${name}"] [data-dp-push-tile-value]`).getAttribute('data-dp-push-tile-value'))

for (const dir of ['ltr', 'rtl']) {
  console.log(`\n── ${dir.toUpperCase()} ──`)

  // 1. no view grant
  {
    const { context, page, errors, calls } = await open(dir, ['DemandPlanning:03', 'DemandPlanningOtherOrders:03', 'DemandPlanningPushes:01', 'DemandPlanningPushes:02'])
    await page.goto(PUSHES)
    await page.waitForTimeout(1200)
    check(`${dir}: without the view grant, no Pushes leaf`, (await page.locator(LEAF).count()) === 0)
    check(`${dir}: without the view grant, the page is denied and nothing is read`, (await page.locator('[data-dp-push]').count()) === 0 && calls.pushes === 0)
    check(`${dir}: no page errors (denied)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 2-5. the planner
  let saved = null
  {
    const s = await open(dir, ['DemandPlanningPushes:03', 'DemandPlanningPushes:01'])
    const { context, page, errors, calls } = s
    await page.goto(PUSHES)
    await page.locator('[data-dp-push-empty]').waitFor()
    await page.locator('nav').getByText('Demand planning', { exact: false }).first().click()
    const sub = page.locator('nav').getByText('Other orders', { exact: true })
    if ((await page.locator(LEAF).count()) === 0 && (await sub.count()) > 0) await sub.first().click()
    check(`${dir}: the Other orders group shows the Pushes leaf`, (await page.locator(LEAF).count()) === 1)
    check(`${dir}: page direction`, (await page.evaluate(() => document.documentElement.dir || 'ltr')) === dir)
    const priority = page.locator('[data-dp-priority]')
    // The tiers are bidi-isolated (FSI…PDI) so an Arabic tier reads whole: strip the marks before reading the sentence.
    const line = (await priority.innerText()).replace(/[⁦-⁩]/g, '')
    check(`${dir}: 🚩 the priority line says pushes come last when stock is short`,
      (await priority.getAttribute('data-dp-priority')) === 'Urgent,Opening,Regular,Push' && /short/.test(line) && /pushes\.$/.test(line.trim()), line)

    // 3. checked store by store
    await page.locator('[data-dp-push-tab="new"]').click()
    await page.locator('[data-dp-push-name]').fill('Sunscreen launch, winter')
    await page.locator('[data-dp-push-wh]').fill('c200')
    await page.locator('[data-dp-push-lines]').fill(LINES_TEXT)
    await page.locator('[data-dp-push-preview]').click()
    await page.locator('[data-dp-push-totals]').waitFor()
    await page.locator('[data-dp-push-preview-grid] .ag-row').first().waitFor()
    const tiles = { stores: await tileValue(page, 'stores'), getting: await tileValue(page, 'getting'), skipped: await tileValue(page, 'skipped'), units: await tileValue(page, 'units') }
    check(`${dir}: 🚩 the totals above the table equal the rows under it (worked by hand: 4 / 3 / 1 / 70)`, JSON.stringify(tiles) === JSON.stringify(EXPECT), JSON.stringify(tiles))
    check(`${dir}: one row per store and item`, Number(await page.locator('[data-dp-push-preview-rows]').getAttribute('data-dp-push-preview-rows')) === CHECKS.length)
    const resultText = await page.locator('[data-dp-push-preview-grid]').innerText()
    check(`${dir}: each skipped or reduced row names its guard`,
      /cover ceiling/.test(resultText) && /blocked/.test(resultText) && /shelf maximum/.test(resultText), '')
    check(`${dir}: the preview read the typed lines, the guards on by default`,
      calls.resolve.length === 1 && calls.resolve[0].lines.length === 8 && calls.resolve[0].warehouse === 'C200' && calls.resolve[0].guards.skipAboveCover === true)
    await page.screenshot({ path: `${SHOTS}/${dir}-preview.png`, fullPage: true })

    // 4. a guard off, then saved once
    await page.locator('[data-dp-push-guard="Cover"]').uncheck()
    check(`${dir}: a guard turned off is named on the form, and the preview is marked stale`,
      (await page.locator('[data-dp-push-form-off="Cover"]').count()) === 1 && (await page.locator('[data-dp-push-stale]').count()) === 1)
    await page.locator('[data-dp-push-save]').dblclick()
    await page.locator(`[data-dp-push-plan="${PLAN}"]`).waitFor()
    check(`${dir}: Ask for approval saves once, the guard off in the request`,
      calls.create.length === 1 && calls.create[0].guards.skipAboveCover === false && calls.create[0].guards.skipBlocked === true, JSON.stringify(calls.create.map((c) => c.guards)))
    check(`${dir}: the author sees no Approve, and is told another planner approves`,
      (await page.locator('[data-dp-push-approve]').count()) === 0 && (await page.locator('[data-dp-push-own]').count()) === 1)
    await page.screenshot({ path: `${SHOTS}/${dir}-saved.png`, fullPage: true })
    saved = s.plan

    // 5. an upload with unknown stores and items
    await page.locator('[data-dp-push-tab="new"]').click()
    await page.locator('[data-dp-push-name]').fill('From a file')
    await page.locator('[data-dp-push-wh]').fill('C200')
    await page.locator('[data-dp-push-basis="Upload"]').check()
    await page.locator('[data-dp-push-file]').setInputFiles({ name: 'plan.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from('PK fake') })
    await page.locator('[data-dp-push-upload-refusal]').waitFor()
    const rowsShown = await page.locator('[data-dp-push-upload-row]').evaluateAll((els) => els.map((e) => e.getAttribute('data-dp-push-upload-row')))
    const refusalText = await page.locator('[data-dp-push-upload-refusal]').innerText()
    check(`${dir}: 🚩 an upload with unknown stores or items names the rows`,
      JSON.stringify(rowsShown) === '["3","7"]' && refusalText.includes('X999') && refusalText.includes('4242'), JSON.stringify(rowsShown))
    check(`${dir}: 🚩 …and saves nothing (Ask for approval stays closed, no plan posted)`,
      calls.uploads === 1 && calls.create.length === 1 && (await page.locator('[data-dp-push-save]').isDisabled()) && (await page.locator('[data-dp-push-block="upload"]').count()) === 1)
    await page.screenshot({ path: `${SHOTS}/${dir}-upload-refused.png`, fullPage: true })
    check(`${dir}: no page errors (planner)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 6. another planner approves; the guard off is shown before Approve
  {
    const a = await open(dir, ['DemandPlanningPushes:03', 'DemandPlanningPushes:02'], 'approver', saved)
    await a.page.goto(PUSHES)
    check(`${dir}: a reader without the plan grant has no Plan a push tab`, (await a.page.locator('[data-dp-push-tab="new"]').count()) === 0)
    await a.page.locator('[data-dp-push-plans] .ag-row').first().waitFor()
    await a.page.locator('[data-dp-push-plans] .ag-row').first().click()
    await a.page.locator('[data-dp-push-approve]').waitFor()
    const warnBeforeApprove = await a.page.evaluate(() => {
      const warn = document.querySelector('[data-dp-push-guards-off]')
      const approve = document.querySelector('[data-dp-push-approve]')
      return !!warn && !!approve && warn.getAttribute('data-dp-push-guards-off') === 'Cover' && warn.getBoundingClientRect().height > 0
    })
    const warnText = await a.page.locator('[data-dp-push-guards-off]').innerText()
    check(`${dir}: 🚩 a guard turned off is shown to the approver before Approve`, warnBeforeApprove && /cover ceiling/.test(warnText), warnText)
    await a.page.screenshot({ path: `${SHOTS}/${dir}-approver.png`, fullPage: true })
    await a.page.locator('[data-dp-push-approve]').dblclick()
    await a.page.waitForTimeout(600)
    check(`${dir}: the approver approves once`, a.calls.approves === 1 && (await a.page.locator('[data-dp-push-approve]').count()) === 0, String(a.calls.approves))
    check(`${dir}: no page errors (approver)`, a.errors.length === 0, a.errors.join(' | '))
    await a.context.close()
  }

  // 6b. a plan in progress, and 7. the measured tab
  {
    const body = { name: 'Sunscreen launch, winter', basis: 'Lines', rule: null, warehouse: 'C200', reason: '', guards: { skipBlocked: true, skipAboveCover: true, coverCeilingDays: 30, shelfMaximum: true } }
    const r = await open(dir, ['DemandPlanningPushes:03'], 'reader', planFrom(body, { state: 'Approved', drawn: 2 }))
    await r.page.goto(PUSHES)
    await r.page.locator('[data-dp-push-plans] .ag-row').first().waitFor()
    const listText = await r.page.locator('[data-dp-push-plans]').innerText()
    check(`${dir}: the list shows a plan in progress as stores drawn`, /2 of 4 stores drawn/.test(listText), listText.replace(/\s+/g, ' ').slice(0, 160))
    await r.page.locator('[data-dp-push-plans] .ag-row').first().click()
    await r.page.locator('[data-dp-push-progress]').waitFor()
    check(`${dir}: the plan says how many stores are drawn`, (await r.page.locator('[data-dp-push-progress]').getAttribute('data-dp-push-progress')) === '2/4')
    check(`${dir}: drawn lines name their release, the rest wait for the store's next release`,
      (await r.page.locator('[data-dp-push-release="drawn"]').count()) === 4 && (await r.page.locator('[data-dp-push-release="waiting"]').count()) === 4)
    check(`${dir}: all guards on: no warning, the ceiling named`, (await r.page.locator('[data-dp-push-guards-off]').count()) === 0 && (await r.page.locator('[data-dp-push-guards-on]').count()) === 1)
    await r.page.screenshot({ path: `${SHOTS}/${dir}-in-progress.png`, fullPage: true })
    await r.page.locator('[data-dp-push-tab="measured"]').click()
    await r.page.locator('[data-dp-push-measured-grid] .ag-row').first().waitFor()
    const measured = await r.page.locator('[data-dp-push-measured-grid]').innerText()
    check(`${dir}: the Measured tab lists earlier pushes with the share sold and the reading`,
      measured.includes('Winter cough range') && measured.includes('71%') && measured.includes('34%') && /Mostly still on the shelf/.test(measured), '')
    await r.page.screenshot({ path: `${SHOTS}/${dir}-measured.png`, fullPage: true })
    check(`${dir}: no page errors (reader)`, r.errors.length === 0, r.errors.join(' | '))
    await r.context.close()
  }
}

await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
