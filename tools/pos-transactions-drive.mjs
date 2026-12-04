// POS transactions drive (oms 1013; BackOffice spec 4695, doors 4696 + 4697 `GET PosTransactionConsole…`).
//
// Drives the REAL app in Chromium against a STUB of the console's doors, serving the ticket's vitest fixtures
// (`src/features/pos/transactions/__fixtures__/door.ts`, bundled to a temp file with rolldown) in the spec's contract:
//   GET Auth/Permissions                    → the screen keys the drive grants (`permissions-stub.mjs`)
//   GET PosTransactionConsole?q=&store=…    → { matchedAs[], truncated, rows[] }
//   GET PosTransactionConsole/{id}          → { header, lines[ {…, conditions[], picks[], ruleUnits[]} ], conditions[], tenders[],
//                                              returns, exchange, audit[], reprints[], coupons[], insurance, deductibleGroups[],
//                                              receipt, integrations }   (1014: the 4698 sections)
//   GET PosTransactionConsole/{id}/Raw      → { tables[] }   (1014, :06)
// In LTR and RTL, at 1440 and 1024 wide, it asserts:
//   1. without the grant: no POS leaf, the denied card, no search call;
//   2. with it: an empty box does not search; a search writes ?q=&store= and asks the door; the Matched as chip; the
//      truncated note; no sideways scroll;
//   3. a row opens the console (layout B): the header card, the timeline pinned at 1440, folded into an Audit tab at 1024;
//      the Lines, Conditions and Tenders tabs open by ?tab=, every line's conditions add up, the lines grid has no
//      sideways scroll; Back returns to the same search; no page errors.
//   4. (1014) Returns on a partly returned sale (left to refund, a card per return), on its return (the original banner)
//      and on an exchange leg (both legs); Insurance only on the insured sale; the Receipt preview and its print history;
//      Integrations with the rule that matched each attempt; Raw only with :06, calling …/Raw when opened; the audit
//      timeline (pinned at 1440, the Audit tab at 1024) filtering by kind and scrolling to an hour; no sideways scroll in
//      any tab.
// 1015 (door 4699, stubbed the same way):
//   GET PosTransactionConsole/{id}          → … + connected[] (sale B's SAP answered `unavailable`)
//   GET PosTransactionConsole/ByDelivery    → the transactions that billed the delivery
//   GET SdDocumentWeb/Delivery/8007012345   → a captured delivery (`.issues/assets/078-document-payloads`), renumbered
//   5. the connected rail on sale B: one card per document, each kind's route, the unreadable SAP greyed with no link, no
//      sideways overflow; insured sale C's Nphies card is a tooltip without `Nphies:03`, a link with it;
//   6. B's delivery card opens the delivery page, whose header carries B's Invoice link back to the console; without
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
const { TRANSACTIONS, byDeliveryAnswer, consoleAnswer, fixture, rawAnswer, searchAnswer } = await import(pathToFileURL(out).href)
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
      const [id, rest] = p.slice('PosTransactionConsole/'.length).split('/')
      const t = TRANSACTIONS.find((x) => x.header.transactionId === id)
      if (t && rest === 'Raw') return route.fulfill(envelope(rawAnswer(t)))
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

    // 5. the connected rail (1015) on sale B
    await page.goto(`${BASE}/pos/transactions/${B.header.transactionId}`)
    await page.locator('[data-pos-connected="rail"]').waitFor({ timeout: 10000 })
    const served = consoleAnswer(B, ['sap']).connected
    check(`${dir}@${width} 5 one card per connected document`, (await page.locator('[data-connected-kind]').count()) === served.length, `${served.length}`)
    const hrefOf = async (kind) => page.locator(`[data-connected-kind="${kind}"] a`).first().getAttribute('href')
    check(`${dir}@${width} 5 the returns open inside the console`, (await hrefOf('return')) === `/pos/transactions/${fixture('D').header.transactionId}`)
    check(`${dir}@${width} 5 the delivery and the order open their OMS pages`, (await hrefOf('delivery')) === `/oms/delivery/${DELIVERY_NO}` && (await hrefOf('order')) === `/oms/document/${B.order.orderNo}`)
    check(`${dir}@${width} 5 the shadow trx opens Retail Invoice`, (await hrefOf('shadow')) === `/reports/invoice?store=P001&trx=${B.header.receiptNumber}`)
    const sap = page.locator('[data-connected-kind="sap"]')
    check(
      `${dir}@${width} 5 the unreadable SAP is greyed, says so, and links nowhere`,
      (await sap.getAttribute('data-unavailable')) === 'yes' && (await sap.locator('a').count()) === 0 && (dir === 'rtl' || (await sap.innerText()).includes('could not be read')),
    )
    check(`${dir}@${width} 5 the shift has no link`, (await page.locator('[data-connected-kind="shift"] a').count()) === 0)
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
    check(`${dir}@${width} 5 no card runs out of the rail`, overflow.length === 0, JSON.stringify(overflow))
    await page.screenshot({ path: `${SHOTS}/${dir}-${width}-rail-B.png`, fullPage: true })

    await page.goto(`${BASE}/pos/transactions/${C.header.transactionId}`)
    await page.locator('[data-connected-kind="nphies"]').waitFor({ timeout: 10000 })
    const hint = await page.locator('[data-connected-kind="nphies"] [data-testid="pos-connected-hint"]').getAttribute('title')
    check(`${dir}@${width} 5 Nphies without the grant: a tooltip naming the authorization, no link`, (hint ?? '').includes('230045871') && (await page.locator('[data-connected-kind="nphies"] a').count()) === 0, hint)
    check(`${dir}@${width} 5 insurance opens the insurance invoices`, (await hrefOf('insurance')) === '/insurance/invoices?q=230045871')
    await page.screenshot({ path: `${SHOTS}/${dir}-${width}-rail-C.png`, fullPage: true })

    // 6. from B's delivery card to the delivery page, and back by its Invoice link
    await page.goto(`${BASE}/pos/transactions/${B.header.transactionId}`)
    await page.locator('[data-connected-kind="delivery"] a').click()
    await page.locator('[data-pos-invoice]').first().waitFor({ timeout: 20000 })
    check(`${dir}@${width} 6 the delivery page opened`, new URL(page.url()).pathname === `/oms/delivery/${DELIVERY_NO}`)
    const inv = page.locator('[data-pos-invoice]')
    check(
      `${dir}@${width} 6 the delivery shows Invoice, to the transaction that billed it`,
      (await inv.count()) === 1 && (await inv.getAttribute('href')) === `/pos/transactions/${B.header.transactionId}` && (dir === 'rtl' || (await inv.innerText()).includes('Invoice')),
    )
    check(`${dir}@${width} 6 the door was asked by delivery number`, calls.some((c) => c.p === 'PosTransactionConsole/ByDelivery' && c.q.get('deliveryNo') === DELIVERY_NO))
    await page.screenshot({ path: `${SHOTS}/${dir}-${width}-delivery-invoice.png` })
    await inv.click()
    await page.locator('[data-pos-header]').waitFor({ timeout: 10000 })
    check(`${dir}@${width} 6 Invoice opens the console on B`, (await page.locator('[data-pos-header]').innerText()).includes(B.header.receiptNumber))

    check(`${dir}@${width} no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  {
    // 5/6 by grant: Nphies:03 opens the undispense page; without PosTransactionConsole:03 the delivery page shows no Invoice.
    const withNphies = await open(dir, ['PosTransactionConsole:03', 'DocumentDetails:03', 'Nphies:03'], 1440)
    await withNphies.page.goto(`${BASE}/pos/transactions/${C.header.transactionId}`)
    await withNphies.page.locator('[data-connected-kind="nphies"] a').waitFor({ timeout: 10000 })
    check(`${dir} 5 Nphies with the grant: the undispense page`, (await withNphies.page.locator('[data-connected-kind="nphies"] a').getAttribute('href')) === '/nphies/undispense?authId=230045871')
    await withNphies.context.close()

    const noConsole = await open(dir, ['DocumentDetails:03'], 1440)
    await noConsole.page.goto(`${BASE}/oms/delivery/${DELIVERY_NO}`)
    await noConsole.page.locator('[data-now-step]').waitFor({ timeout: 20000 })
    await noConsole.page.waitForTimeout(500)
    check(`${dir} 6 without PosTransactionConsole:03: no Invoice, no ByDelivery call`, (await noConsole.page.locator('[data-pos-invoice]').count()) === 0 && !noConsole.calls.some((c) => c.p === 'PosTransactionConsole/ByDelivery'))
    await noConsole.context.close()
  }
}

// 4. ticket 1014: the new tabs and the timeline, opened by address.
const panelFits = (page) =>
  page.evaluate(() => {
    const p = document.querySelector('[data-tab-panel]')
    const over = [...p.querySelectorAll('table, [data-receipt], ol, details')].filter((e) => e.getBoundingClientRect().right > p.getBoundingClientRect().right + 1 || e.getBoundingClientRect().left < p.getBoundingClientRect().left - 1)
    return p.scrollWidth <= p.clientWidth + 1 && over.length === 0
  })
const ID = (k) => fixture(k).header.transactionId
for (const dir of ['ltr', 'rtl']) {
  for (const width of [1440, 1024]) {
    const tag = `${dir}@${width} 4`
    const { context, page, errors, calls } = await open(dir, ['PosTransactionConsole:03', 'PosTransactionConsole:06'], width)
    const go = async (k, tab) => {
      await page.goto(`${BASE}/pos/transactions/${ID(k)}?tab=${tab}`)
      await page.locator(`[data-tab-panel="${tab}"]`).waitFor({ timeout: 10000 })
    }

    await go('B', 'returns')
    await page.locator('[data-left-to-refund]').first().waitFor({ timeout: 5000 })
    const left = await page.locator('[data-left-line]').evaluateAll((rows) => rows.map((r) => `${r.getAttribute('data-left-line')}:${r.getAttribute('data-left')}`))
    // The delivery fee (line 5) is a service line: nothing to refund (4698's item-line rule).
    check(`${tag} returns on a sale: left to refund per item line`, left.join(' ') === '1:2 2:0 3:0 4:1', left.join(' '))
    check(`${tag} returns on a sale: a card per return`, (await page.locator('[data-return-card]').count()) === 2)
    check(`${tag} returns: no sideways scroll`, await panelFits(page))
    await page.screenshot({ path: `${SHOTS}/${dir}-${width}-returns-sale.png`, fullPage: true })

    await go('D', 'returns')
    check(`${tag} returns on a return: the original banner`, (await page.locator(`[data-original-banner="${ID('B')}"]`).count()) === 1)
    await page.screenshot({ path: `${SHOTS}/${dir}-${width}-returns-return.png`, fullPage: true })
    await page.locator(`[data-original-banner] a`).first().click()
    await page.waitForURL((u) => u.pathname.endsWith(ID('B')), { timeout: 5000 })
    check(`${tag} the banner opens the original`, new URL(page.url()).pathname.endsWith(ID('B')))

    await go('EXR', 'returns')
    const legs = await page.locator('[data-exchange-leg]').evaluateAll((e) => e.map((x) => x.getAttribute('data-exchange-leg')))
    check(`${tag} an exchange shows both legs`, legs.join(' ') === 'ExchangeReturn ExchangeSale', legs.join(' '))
    await page.screenshot({ path: `${SHOTS}/${dir}-${width}-returns-exchange.png`, fullPage: true })

    await go('A', 'overview')
    check(`${tag} no Insurance tab on an uninsured sale`, (await page.locator('[data-tab="insurance"]').count()) === 0)
    check(`${tag} the Raw tab shows with :06`, (await page.locator('[data-tab="raw"]').count()) === 1)
    await go('C', 'insurance')
    check(`${tag} insurance: the medicines group is capped`, (await page.locator('[data-group="MED"][data-capped="yes"]').count()) === 1)
    check(`${tag} insurance: no sideways scroll`, await panelFits(page))
    await page.screenshot({ path: `${SHOTS}/${dir}-${width}-insurance.png`, fullPage: true })

    await go('C', 'lines')
    await page.locator('[data-line-detail]').waitFor({ timeout: 5000 })
    check(`${tag} lines: the open line's picks and insurance split`, (await page.locator('[data-line-picks="3"]').count()) === 1 && (await page.locator('[data-line-insurance]').count()) === 1)
    check(`${tag} lines: no sideways scroll`, await panelFits(page))
    await page.screenshot({ path: `${SHOTS}/${dir}-${width}-lines-insured.png`, fullPage: true })

    await go('A', 'receipt')
    check(`${tag} receipt: the preview and the print history (original + 1 copy)`, (await page.locator('[data-receipt]').count()) === 1 && (await page.locator('[data-print-history="2"]').count()) === 1)
    check(`${tag} receipt: no sideways scroll`, await panelFits(page))
    await page.screenshot({ path: `${SHOTS}/${dir}-${width}-receipt.png`, fullPage: true })

    await go('F', 'integrations')
    const rules = await page.locator('[data-matched-by]').evaluateAll((e) => [...new Set(e.map((x) => x.getAttribute('data-matched-by')))])
    // The voided call-center pickup: 4 attempts by its receipt, and its 3 OMS callbacks by the submission reference.
    check(`${tag} integrations: every attempt says its rule`, (await page.locator('[data-attempt]').count()) === 7 && rules.join() === 'receipt,submissionReference', rules.join())
    check(`${tag} integrations: no sideways scroll`, await panelFits(page))
    await page.screenshot({ path: `${SHOTS}/${dir}-${width}-integrations.png`, fullPage: true })

    const before = calls.filter((c) => c.p.endsWith('/Raw')).length
    await go('A', 'raw')
    await page.locator('[data-raw-tables]').waitFor({ timeout: 5000 })
    check(`${tag} raw: opening it calls …/Raw once`, calls.filter((c) => c.p.endsWith('/Raw')).length === before + 1)
    check(`${tag} raw: table by table`, (await page.locator('[data-raw-table]').count()) === 18)
    check(`${tag} raw: no sideways scroll`, await panelFits(page))
    await page.screenshot({ path: `${SHOTS}/${dir}-${width}-raw.png`, fullPage: true })

    // The timeline: pinned at 1440, the Audit tab at 1024.
    if (width >= 1280) {
      await go('F', 'overview')
    } else {
      await go('F', 'audit')
    }
    const audit = page.locator('[data-audit]').first()
    await audit.waitFor({ timeout: 5000 })
    check(`${tag} the timeline is ${width >= 1280 ? 'pinned' : 'the Audit tab'}`, (await audit.getAttribute('data-audit')) === (width >= 1280 ? 'pinned' : 'tab'))
    check(`${tag} timeline: sixteen events`, (await page.locator('[data-audit-events]').getAttribute('data-audit-events')) === '16')
    await page.locator('[data-audit-filter="supervisor"]').click()
    check(`${tag} timeline: the supervisor chip keeps five`, (await page.locator('[data-audit-events]').getAttribute('data-audit-events')) === '5')
    await page.locator('[data-audit-filter="money"]').click()
    check(`${tag} timeline: the money chip keeps three`, (await page.locator('[data-audit-events]').getAttribute('data-audit-events')) === '3')
    await page.locator('[data-hour="9"]').click()
    check(`${tag} timeline: an hour is marked and its first event carries it`, (await page.locator('[data-hour="9"][aria-pressed="true"]').count()) === 1 && (await page.locator('[data-audit-hour="9"]').count()) === 1)
    await page.screenshot({ path: `${SHOTS}/${dir}-${width}-timeline.png`, fullPage: true })
    check(`${tag} no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()

    // Without :06 there is no Raw tab, and ?tab=raw falls back to Overview without calling the door.
    {
      const { context, page, calls } = await open(dir, ['PosTransactionConsole:03'], width)
      await page.goto(`${BASE}/pos/transactions/${ID('A')}?tab=raw`)
      await page.locator('[data-tab-panel="overview"]').waitFor({ timeout: 10000 })
      check(`${tag} without :06: no Raw tab, no …/Raw call`, (await page.locator('[data-tab="raw"]').count()) === 0 && !calls.some((c) => c.p.endsWith('/Raw')))
      await context.close()
    }
  }
}

await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
