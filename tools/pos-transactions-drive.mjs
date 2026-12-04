// POS transactions drive (oms 1013; BackOffice spec 4695, doors 4696 + 4697 `GET PosTransactionConsole…`).
//
// Drives the REAL app in Chromium against a STUB of the console's doors, serving the ticket's vitest fixtures
// (`src/features/pos/transactions/__fixtures__/door.ts`, bundled to a temp file with rolldown) in the spec's contract:
//   GET Auth/Permissions                    → the screen keys the drive grants (`permissions-stub.mjs`)
//   GET PosTransactionConsole?q=&store=…    → { matchedAs[], truncated, rows[] }
//   GET PosTransactionConsole/{id}          → { header, lines[ {…, conditions[]} ], conditions[], tenders[] }
// In LTR and RTL, at 1440 and 1024 wide, it asserts:
//   1. without the grant: no POS leaf, the denied card, no search call;
//   2. with it: an empty box does not search; a search writes ?q=&store= and asks the door; the Matched as chip; the
//      truncated note; no sideways scroll;
//   3. a row opens the console (layout B): the header card, the timeline pinned at 1440, folded into an Audit tab at 1024;
//      the Lines, Conditions and Tenders tabs open by ?tab=, every line's conditions add up, the lines grid has no
//      sideways scroll; Back returns to the same search; no page errors.
// 1015 (door 4699, stubbed the same way):
//   GET PosTransactionConsole/{id}          → … + connected[] (sale B's SAP answered `unavailable`)
//   GET PosTransactionConsole/ByDelivery    → the transactions that billed the delivery
//   GET SdDocumentWeb/Delivery/8007012345   → a captured delivery (`.issues/assets/078-document-payloads`), renumbered
//   4. the connected rail on sale B: one card per document, each kind's route, the unreadable SAP greyed with no link, no
//      sideways overflow; insured sale C's Nphies card is a tooltip without `Nphies:03`, a link with it;
//   5. B's delivery card opens the delivery page, whose header carries B's Invoice link back to the console; without
//      `PosTransactionConsole:03` the delivery page neither asks nor shows it.
// It saves a screenshot of each state to `tools/.pos-transactions-shots/`.
//
//   1. run the app:  npx vite --port 5216 --strictPort
//   2. DRIVE_PORT=5216 node tools/pos-transactions-drive.mjs
import { createRequire } from 'node:module'
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { permissions } from './permissions-stub.mjs'
const require = createRequire('C:/Playground/frontend/package.json')
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5216}`
const SHOTS = 'tools/.pos-transactions-shots'
mkdirSync(SHOTS, { recursive: true })

const out = join(mkdtempSync(join(tmpdir(), 'pos-trx-drive-')), 'door.mjs')
execFileSync(process.execPath, ['node_modules/rolldown/bin/cli.mjs', 'src/features/pos/transactions/__fixtures__/door.ts', '--format', 'esm', '--file', out], { stdio: 'inherit' })
const { TRANSACTIONS, byDeliveryAnswer, consoleAnswer, fixture, searchAnswer } = await import(pathToFileURL(out).href)
const B = fixture('B')
const C = fixture('C')
/** Sale B is served with its SAP source unreadable (4699: `state: "unavailable"`, never a failed console). */
const UNAVAILABLE = { [B.header.transactionId]: ['sap'] }
const DELIVERY_NO = B.order.deliveryNo
const DELIVERY = { ...JSON.parse(readFileSync('.issues/assets/078-document-payloads/8000000253-delivery.json', 'utf8')).data, documentNo: DELIVERY_NO }

const results = []
const check = (name, pass, detail = '') => {
  results.push({ name, pass: !!pass })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`)
}
const envelope = (data) => ({ status: 200, contentType: 'application/json', body: JSON.stringify({ statusCode: 200, success: true, message: '', errors: [], data }) })

const MOBILE_ROWS = ['B', 'D', 'EXR', 'EXS', 'A', 'G', 'F'].map(fixture)
const browser = await chromium.launch()

async function open(dir, keys, width) {
  const context = await browser.newContext({ viewport: { width, height: 900 } })
  const page = await context.newPage()
  const errors = []
  const calls = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && !/status of 4\d\d/.test(m.text()) && errors.push(m.text()))
  await page.addInitScript((d) => {
    localStorage.setItem('oms.locale', d === 'rtl' ? 'ar' : 'en')
    localStorage.setItem('oms.railExpanded', 'true')
  }, dir)
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    const p = decodeURIComponent(url.pathname.split('/api/')[1])
    calls.push({ p, q: url.searchParams })
    if (p === 'Auth/Me') return route.fulfill(envelope({ authenticated: true, userId: 'msartawi', currentStoreCode: 'P001' }))
    if (p === 'Auth/Permissions') return route.fulfill(permissions(['DocumentList:03', ...keys]))
    if (p === 'PosTransactionConsole') return route.fulfill(envelope(searchAnswer(MOBILE_ROWS, ['mobile'], url.searchParams.get('q') === '0551234567')))
    if (p === 'PosTransactionConsole/ByDelivery') return route.fulfill(envelope(byDeliveryAnswer(url.searchParams.get('deliveryNo'))))
    if (p.startsWith('PosTransactionConsole/')) {
      const t = TRANSACTIONS.find((x) => x.header.transactionId === p.slice('PosTransactionConsole/'.length))
      return t ? route.fulfill(envelope(consoleAnswer(t, UNAVAILABLE[t.header.transactionId] ?? []))) : route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ statusCode: 404, success: false, message: 'No such transaction.', errors: [] }) })
    }
    if (/^SdDocumentWeb\/(Document|Delivery)\/\d+$/.test(p)) return route.fulfill(envelope(p.endsWith('/' + DELIVERY_NO) ? DELIVERY : null))
    return route.fulfill(envelope([]))
  })
  return { context, page, errors, calls }
}

const noSideways = (page, sel) =>
  page.evaluate((s) => {
    const g = document.querySelector(s)
    const header = g.querySelector('.ag-header')
    const cols = [...g.querySelectorAll('.ag-header-cell')].reduce((n, c) => n + c.getBoundingClientRect().width, 0)
    const vp = g.querySelector('.ag-body-horizontal-scroll-viewport')
    return cols <= header.clientWidth + 1 && (!vp || vp.scrollWidth <= vp.clientWidth + 1)
  }, sel)

for (const dir of ['ltr', 'rtl']) {
  {
    const { context, page, calls } = await open(dir, ['Nphies:03'], 1440)
    await page.goto(`${BASE}/pos/transactions?q=0551234567`)
    await page.locator('[role="alert"]').waitFor({ timeout: 10000 })
    check(`${dir} 1 no grant: denied, no search`, !calls.some((c) => c.p === 'PosTransactionConsole'))
    check(`${dir} 1 no grant: no leaf`, (await page.locator('a[href="/pos/transactions"]').count()) === 0)
    await context.close()
  }

  for (const width of [1440, 1024]) {
    const { context, page, errors, calls } = await open(dir, ['PosTransactionConsole:03', 'DocumentDetails:03'], width)
    await page.goto(`${BASE}/pos/transactions`)
    await page.locator('[data-testid="pos-trx-prompt"]').waitFor({ timeout: 10000 })
    // The rail collapses to icons on a narrow screen, so the leaf is read where it is drawn as a link.
    if (width >= 1280) check(`${dir}@${width} 2 the leaf shows`, (await page.locator('a[href="/pos/transactions"]').count()) > 0)
    check(`${dir}@${width} 2 an empty box: submit disabled, no call`, (await page.locator('[data-testid="pos-trx-submit"]').isDisabled()) && !calls.some((c) => c.p === 'PosTransactionConsole'))
    await page.locator('[data-testid="pos-trx-q"]').fill(' 0551234567 ')
    await page.locator('[data-testid="pos-trx-store"]').fill('1208')
    await page.locator('[data-testid="pos-trx-submit"]').click()
    await page.locator('[data-testid="pos-trx-grid"] .ag-row').first().waitFor({ timeout: 10000 })
    const u = new URL(page.url())
    check(`${dir}@${width} 2 the URL holds q and store`, u.searchParams.get('q') === '0551234567' && u.searchParams.get('store') === '1208', u.search)
    const c = calls.find((x) => x.p === 'PosTransactionConsole')
    check(`${dir}@${width} 2 the door asked q and store`, c?.q.get('q') === '0551234567' && c?.q.get('store') === '1208', c?.q.toString())
    const chip = await page.locator('[data-testid="pos-trx-matched-as"]').innerText()
    check(`${dir}@${width} 2 the Matched as chip`, dir === 'ltr' ? chip.includes('Matched as: mobile') : chip.length > 3, chip)
    check(`${dir}@${width} 2 the truncated note`, (await page.locator('[data-testid="pos-trx-truncated"]').count()) === 1)
    check(`${dir}@${width} 2 seven rows`, (await page.locator('[data-testid="pos-trx-grid"] .ag-row').count()) === 7)
    check(`${dir}@${width} 2 no sideways scroll`, await noSideways(page, '[data-testid="pos-trx-grid"]'))
    const clipped = await page.evaluate(() =>
      [...document.querySelectorAll('[data-testid="pos-trx-grid"] .ag-cell, [data-testid="pos-trx-grid"] .ag-header-cell-text')]
        .filter((c) => !c.querySelector('.truncate') && c.scrollWidth > c.clientWidth + 1)
        .map((c) => c.textContent.trim()),
    )
    check(`${dir}@${width} 2 no badge or header is clipped`, clipped.length === 0, JSON.stringify(clipped))
    const spill = await page.evaluate(() =>
      [...document.querySelectorAll('[data-testid="pos-trx-grid"] .ag-cell')].flatMap((cell) => {
        const box = cell.getBoundingClientRect()
        return [...cell.querySelectorAll('.rounded-full')]
          .filter((b) => {
            const r = b.getBoundingClientRect()
            return r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1
          })
          .map((b) => b.textContent.trim())
      }),
    )
    check(`${dir}@${width} 2 every badge sits inside its cell`, spill.length === 0, JSON.stringify(spill))
    await page.screenshot({ path: `${SHOTS}/${dir}-${width}-search.png` })

    // 3. open the sale A (receipt 1208-0003-104417)
    await page.locator('[data-testid="pos-trx-grid"] .ag-row', { hasText: '1208-0003-104417' }).first().click()
    await page.locator('[data-pos-header]').waitFor({ timeout: 10000 })
    const head = await page.locator('[data-pos-header]').innerText()
    check(`${dir}@${width} 3 the header card`, head.includes('1208-0003-104417') && head.includes('0551234567'), head.replace(/\s+/g, ' ').slice(0, 120))
    const timeline = await page.locator('[data-layout="B"]').getAttribute('data-timeline')
    check(`${dir}@${width} 3 the timeline ${width >= 1280 ? 'pinned' : 'folded into a tab'}`, timeline === (width >= 1280 ? 'column' : 'tab') && (await page.locator('[data-tab="audit"]').count()) === (width >= 1280 ? 0 : 1), timeline)
    await page.screenshot({ path: `${SHOTS}/${dir}-${width}-overview.png`, fullPage: true })

    await page.locator('[data-tab="lines"]').click()
    await page.locator('[data-testid="pos-trx-lines"] .ag-row').first().waitFor({ timeout: 5000 })
    check(`${dir}@${width} 3 ?tab=lines`, new URL(page.url()).searchParams.get('tab') === 'lines')
    check(`${dir}@${width} 3 lines: no sideways scroll`, await noSideways(page, '[data-testid="pos-trx-lines"]'))
    const clippedHeads = await page.evaluate(() => [...document.querySelectorAll('[data-testid="pos-trx-lines"] .ag-header-cell-text')].filter((c) => c.scrollWidth > c.clientWidth + 1).map((c) => c.textContent.trim()))
    check(`${dir}@${width} 3 lines: no header is clipped`, clippedHeads.length === 0, JSON.stringify(clippedHeads))
    check(`${dir}@${width} 3 lines: the open line's conditions add up`, (await page.locator('[data-adds-up="yes"]').count()) === 1)
    await page.screenshot({ path: `${SHOTS}/${dir}-${width}-lines.png`, fullPage: true })

    await page.locator('[data-tab="conditions"]').click()
    await page.locator('[data-tab-panel="conditions"] [data-adds-up]').first().waitFor({ timeout: 5000 })
    check(`${dir}@${width} 3 conditions: every line adds up`, (await page.locator('[data-adds-up="no"]').count()) === 0 && (await page.locator('[data-adds-up="yes"]').count()) === fixture('A').lines.length)
    await page.screenshot({ path: `${SHOTS}/${dir}-${width}-conditions.png`, fullPage: true })

    await page.locator('[data-tab="tenders"]').click()
    await page.locator('[data-tender]').first().waitFor({ timeout: 5000 })
    check(`${dir}@${width} 3 tenders: one card per tender`, (await page.locator('[data-tender]').count()) === fixture('A').tenders.length)
    await page.screenshot({ path: `${SHOTS}/${dir}-${width}-tenders.png`, fullPage: true })

    await page.locator('[data-testid="pos-trx-back"]').click()
    await page.locator('[data-testid="pos-trx-grid"] .ag-row').first().waitFor({ timeout: 10000 })
    const back = new URL(page.url())
    check(`${dir}@${width} 3 Back returns to the same search`, back.pathname === '/pos/transactions' && back.searchParams.get('q') === '0551234567', back.search)

    // 4. the connected rail (1015) on sale B
    await page.goto(`${BASE}/pos/transactions/${B.header.transactionId}`)
    await page.locator('[data-pos-connected="rail"]').waitFor({ timeout: 10000 })
    const served = consoleAnswer(B, ['sap']).connected
    check(`${dir}@${width} 4 one card per connected document`, (await page.locator('[data-connected-kind]').count()) === served.length, `${served.length}`)
    const hrefOf = async (kind) => page.locator(`[data-connected-kind="${kind}"] a`).first().getAttribute('href')
    check(`${dir}@${width} 4 the returns open inside the console`, (await hrefOf('return')) === `/pos/transactions/${fixture('D').header.transactionId}`)
    check(`${dir}@${width} 4 the delivery and the order open their OMS pages`, (await hrefOf('delivery')) === `/oms/delivery/${DELIVERY_NO}` && (await hrefOf('order')) === `/oms/document/${B.order.orderNo}`)
    check(`${dir}@${width} 4 the shadow trx opens Retail Invoice`, (await hrefOf('shadow')) === `/reports/invoice?store=P001&trx=${B.header.receiptNumber}`)
    const sap = page.locator('[data-connected-kind="sap"]')
    check(
      `${dir}@${width} 4 the unreadable SAP is greyed, says so, and links nowhere`,
      (await sap.getAttribute('data-unavailable')) === 'yes' && (await sap.locator('a').count()) === 0 && (dir === 'rtl' || (await sap.innerText()).includes('could not be read')),
    )
    check(`${dir}@${width} 4 the shift has no link`, (await page.locator('[data-connected-kind="shift"] a').count()) === 0)
    const overflow = await page.evaluate(() => {
      const rail = document.querySelector('[data-pos-connected]')
      const box = rail.getBoundingClientRect()
      return [...rail.querySelectorAll('[data-connected-kind]')]
        .filter((c) => {
          const r = c.getBoundingClientRect()
          const out = (el) => {
            const b = el.getBoundingClientRect()
            return b.left < r.left - 1 || b.right > r.right + 1
          }
          // the card itself, and its kind word and state badge, each whole inside it
          return c.scrollWidth > c.clientWidth + 1 || r.left < box.left - 1 || r.right > box.right + 1 || [...c.querySelectorAll('[data-connected-state] > span, [data-connected-word]')].some(out)
        })
        .map((c) => c.getAttribute('data-connected-kind'))
    })
    check(`${dir}@${width} 4 no card runs out of the rail`, overflow.length === 0, JSON.stringify(overflow))
    await page.screenshot({ path: `${SHOTS}/${dir}-${width}-rail-B.png`, fullPage: true })

    await page.goto(`${BASE}/pos/transactions/${C.header.transactionId}`)
    await page.locator('[data-connected-kind="nphies"]').waitFor({ timeout: 10000 })
    const hint = await page.locator('[data-connected-kind="nphies"] [data-testid="pos-connected-hint"]').getAttribute('title')
    check(`${dir}@${width} 4 Nphies without the grant: a tooltip naming the authorization, no link`, (hint ?? '').includes('230045871') && (await page.locator('[data-connected-kind="nphies"] a').count()) === 0, hint)
    check(`${dir}@${width} 4 insurance opens the insurance invoices`, (await hrefOf('insurance')) === '/insurance/invoices?q=230045871')
    await page.screenshot({ path: `${SHOTS}/${dir}-${width}-rail-C.png`, fullPage: true })

    // 5. from B's delivery card to the delivery page, and back by its Invoice link
    await page.goto(`${BASE}/pos/transactions/${B.header.transactionId}`)
    await page.locator('[data-connected-kind="delivery"] a').click()
    await page.locator('[data-pos-invoice]').first().waitFor({ timeout: 20000 })
    check(`${dir}@${width} 5 the delivery page opened`, new URL(page.url()).pathname === `/oms/delivery/${DELIVERY_NO}`)
    const inv = page.locator('[data-pos-invoice]')
    check(
      `${dir}@${width} 5 the delivery shows Invoice, to the transaction that billed it`,
      (await inv.count()) === 1 && (await inv.getAttribute('href')) === `/pos/transactions/${B.header.transactionId}` && (dir === 'rtl' || (await inv.innerText()).includes('Invoice')),
    )
    check(`${dir}@${width} 5 the door was asked by delivery number`, calls.some((c) => c.p === 'PosTransactionConsole/ByDelivery' && c.q.get('deliveryNo') === DELIVERY_NO))
    await page.screenshot({ path: `${SHOTS}/${dir}-${width}-delivery-invoice.png` })
    await inv.click()
    await page.locator('[data-pos-header]').waitFor({ timeout: 10000 })
    check(`${dir}@${width} 5 Invoice opens the console on B`, (await page.locator('[data-pos-header]').innerText()).includes(B.header.receiptNumber))

    check(`${dir}@${width} no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  {
    // 4/5 by grant: Nphies:03 opens the undispense page; without PosTransactionConsole:03 the delivery page shows no Invoice.
    const withNphies = await open(dir, ['PosTransactionConsole:03', 'DocumentDetails:03', 'Nphies:03'], 1440)
    await withNphies.page.goto(`${BASE}/pos/transactions/${C.header.transactionId}`)
    await withNphies.page.locator('[data-connected-kind="nphies"] a').waitFor({ timeout: 10000 })
    check(`${dir} 4 Nphies with the grant: the undispense page`, (await withNphies.page.locator('[data-connected-kind="nphies"] a').getAttribute('href')) === '/nphies/undispense?authId=230045871')
    await withNphies.context.close()

    const noConsole = await open(dir, ['DocumentDetails:03'], 1440)
    await noConsole.page.goto(`${BASE}/oms/delivery/${DELIVERY_NO}`)
    await noConsole.page.locator('[data-now-step]').waitFor({ timeout: 20000 })
    await noConsole.page.waitForTimeout(500)
    check(`${dir} 5 without PosTransactionConsole:03: no Invoice, no ByDelivery call`, (await noConsole.page.locator('[data-pos-invoice]').count()) === 0 && !noConsole.calls.some((c) => c.p === 'PosTransactionConsole/ByDelivery'))
    await noConsole.context.close()
  }
}

await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
