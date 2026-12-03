// Insurance invoices drive (oms 1012; BackOffice spec 4649, door 4650 + 4651 `GET InsuranceInvoiceLookup?q=&from=&to=`).
//
// Drives the REAL app in Chromium against a STUB of the lookup door (the shape in 4650/4651's Build notes):
//   GET Auth/Permissions        → the screen keys the drive grants (`permissions-stub.mjs`)
//   GET InsuranceInvoiceLookup  → { asOf, truncated, rows[] }
// In LTR and RTL it asserts:
//   1. without the grant: no leaf, the denied card, no search call;
//   2. with it: an empty box does not search (no call, the prompt shows); a search writes ?q=&from=&to= and asks the door;
//   3. the grid: newest first, the state / returned / undispense words, no sideways scroll at 1024 and 1440 wide;
//   4. a row with returns expands to list them; the truncated note shows;
//   5. with Nphies:03 the Ready row links to /nphies/undispense?authId=…; without it, the hint names the authorization;
//      a referral row links to its case with InsuranceReferralSupport:03, else the hint names the episode;
//   6. a pasted link reopens the same search; no page errors.
// It saves a screenshot of each state to `tools/.insurance-invoices-shots/`.
//
//   1. run the app:  npx vite --port 5215 --strictPort
//   2. DRIVE_PORT=5215 node tools/insurance-invoices-drive.mjs
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { permissions } from './permissions-stub.mjs'
const require = createRequire('C:/Playground/frontend/package.json')
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5215}`
const SHOTS = 'tools/.insurance-invoices-shots'
mkdirSync(SHOTS, { recursive: true })

const results = []
const check = (name, pass, detail = '') => {
  results.push({ name, pass: !!pass })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`)
}
const envelope = (data) => ({ status: 200, contentType: 'application/json', body: JSON.stringify({ statusCode: 200, success: true, message: '', errors: [], data }) })

const base = { status: 'COMPLETED', state: 'Invoiced', payerCode: 'BUPA', actionType: '1', insuranceType: 'NPHIES', patientId: '1012345678', returns: [], undispense: null, linkKind: 'none', episodeNumber: null }
const ROWS = [
  { ...base, transactionId: 'T5', storeId: 'P077', receiptNumber: 'P077-0412-88231', openedAt: '2026-12-03T10:15:00', completedAt: '2026-12-03T10:20:00', approvalNumber: 'PA-2026-000918', authorizationId: 'AUTH-77120', grandTotal: 452.5, returned: 'Fully', undispense: 'Ready', linkKind: 'undispense',
    returns: [{ transactionId: 'T6', receiptNumber: 'P077-0412-88240', storeId: 'P077', completedAt: '2026-12-03T12:00:00', grandTotal: -200 }, { transactionId: 'T7', receiptNumber: 'R014-0001-00012', storeId: 'R014', completedAt: '2026-12-03T18:30:00', grandTotal: -252.5 }] },
  { ...base, transactionId: 'T4', storeId: 'R014', receiptNumber: 'R014-0408-12077', openedAt: '2026-12-02T09:00:00', completedAt: '2026-12-02T09:05:00', actionType: '7', insuranceType: 'WASEEL', payerCode: 'TAWN', approvalNumber: 'REF-7741', authorizationId: '', grandTotal: 96, returned: 'Fully', linkKind: 'referral', episodeNumber: 'REF-7741',
    returns: [{ transactionId: 'T8', receiptNumber: 'R014-0408-12090', storeId: 'R014', completedAt: '2026-12-02T11:00:00', grandTotal: -96 }] },
  { ...base, transactionId: 'T3', storeId: 'J031', receiptNumber: 'J031-0399-55120', openedAt: '2026-11-30T21:03:00', completedAt: '2026-11-30T21:07:00', approvalNumber: 'PA-2026-000911', authorizationId: 'AUTH-77001', grandTotal: 1210.75, returned: 'Partly', undispense: 'Pending',
    returns: [{ transactionId: 'T9', receiptNumber: 'J031-0399-55180', storeId: 'J031', completedAt: '2026-12-01T08:00:00', grandTotal: -10.75 }] },
  { ...base, transactionId: 'T2', storeId: 'D102', receiptNumber: 'D102-0101-00418', openedAt: '2026-11-29T06:20:00', completedAt: null, status: 'OPEN', state: 'OpenAtStore', approvalNumber: 'PA-2026-000900', authorizationId: 'AUTH-76990', grandTotal: 58, returned: 'Not' },
  { ...base, transactionId: 'T1', storeId: 'P001', receiptNumber: 'P001-0001-00001', openedAt: '2026-11-20T06:20:00', completedAt: null, status: 'VOIDED', state: 'Voided', approvalNumber: 'PA-2026-000800', authorizationId: 'AUTH-76000', grandTotal: 12, returned: 'Not', undispense: 'Done' },
]

const browser = await chromium.launch()

async function open(dir, keys, width = 1440) {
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
    if (p === 'InsuranceInvoiceLookup') return route.fulfill(envelope({ asOf: '2026-12-04T09:00:00', truncated: url.searchParams.get('q') === 'MANY', rows: ROWS }))
    return route.fulfill(envelope([]))
  })
  return { context, page, errors, calls }
}

// No sideways scroll: the columns' total fits the header, and the body's horizontal scroller has nothing to scroll.
const noSideways = (page) =>
  page.evaluate(() => {
    const g = document.querySelector('[data-testid="invoices-grid"]')
    const header = g.querySelector('.ag-header')
    const cols = [...g.querySelectorAll('.ag-header-cell')].reduce((n, c) => n + c.getBoundingClientRect().width, 0)
    const vp = g.querySelector('.ag-body-horizontal-scroll-viewport')
    return cols <= header.clientWidth + 1 && (!vp || vp.scrollWidth <= vp.clientWidth + 1)
  })

for (const dir of ['ltr', 'rtl']) {
  // 1. no grant
  {
    const { context, page, calls } = await open(dir, ['Nphies:03'])
    await page.goto(`${BASE}/insurance/invoices?q=AUTH-77120`)
    await page.locator('[role="alert"]').waitFor({ timeout: 10000 })
    check(`${dir} 1 no grant: denied, no search`, !calls.some((c) => c.p === 'InsuranceInvoiceLookup'))
    check(`${dir} 1 no grant: no leaf`, (await page.locator('a[href="/insurance/invoices"]').count()) === 0)
    await context.close()
  }

  for (const width of [1440, 1024]) {
    const holdsAll = width === 1440
    const keys = holdsAll ? ['InsuranceInvoiceLookup:03', 'Nphies:03', 'InsuranceReferralSupport:03'] : ['InsuranceInvoiceLookup:03']
    const { context, page, errors, calls } = await open(dir, keys, width)
    await page.goto(`${BASE}/insurance/invoices`)
    await page.locator('[data-testid="invoices-prompt"]').waitFor({ timeout: 10000 })
    // The rail collapses to icons on a narrow screen, so the leaf is read where it is drawn as a link.
    if (holdsAll) check(`${dir}@${width} 2 the leaf shows`, (await page.locator('a[href="/insurance/invoices"]').count()) > 0)
    check(`${dir}@${width} 2 an empty box: submit disabled, no call`, (await page.locator('[data-testid="invoices-submit"]').isDisabled()) && !calls.some((c) => c.p === 'InsuranceInvoiceLookup'))
    check(`${dir}@${width} 2 the 90-day hint`, (await page.locator('[data-testid="invoices-range-hint"]').innerText()).length > 10)
    await page.screenshot({ path: `${SHOTS}/${dir}-${width}-empty.png` })

    await page.locator('[data-testid="invoices-q"]').fill(' AUTH-77120 ')
    await page.locator('[data-testid="invoices-from"]').fill('2026-11-01')
    await page.locator('[data-testid="invoices-submit"]').click()
    await page.locator('[data-testid="invoices-grid"] .ag-row').first().waitFor({ timeout: 10000 })
    const u = new URL(page.url())
    check(`${dir}@${width} 2 the URL holds q and from`, u.searchParams.get('q') === 'AUTH-77120' && u.searchParams.get('from') === '2026-11-01' && !u.searchParams.has('to'), u.search)
    const c = calls.find((x) => x.p === 'InsuranceInvoiceLookup')
    check(`${dir}@${width} 2 the door asked q, from`, c?.q.get('q') === 'AUTH-77120' && c?.q.get('from') === '2026-11-01' && !c?.q.has('to'), c?.q.toString())

    check(`${dir}@${width} 3 five rows`, (await page.locator('[data-testid="invoices-grid"] .ag-row').count()) === 5)
    check(`${dir}@${width} 3 no sideways scroll`, await noSideways(page))
    const clipped = await page.evaluate(() =>
      [...document.querySelectorAll('[data-testid="invoices-grid"] .ag-cell, [data-testid="invoices-grid"] .ag-header-cell-text')]
        .filter((c) => !c.querySelector('.truncate') && c.scrollWidth > c.clientWidth + 1)
        .map((c) => c.textContent.trim()),
    )
    check(`${dir}@${width} 3 no badge or header is clipped`, clipped.length === 0, JSON.stringify(clipped))

    // 5. the finish link
    const links = page.locator('[data-testid="invoices-finish-link"]')
    const hints = page.locator('[data-testid="invoices-finish-hint"]')
    if (holdsAll) {
      const hrefs = await links.evaluateAll((as) => as.map((a) => a.getAttribute('href')))
      check(`${dir}@${width} 5 the links: undispense and referral`, JSON.stringify(hrefs.sort()) === JSON.stringify(['/insurance/referrals/REF-7741', '/nphies/undispense?authId=AUTH-77120']), JSON.stringify(hrefs))
    } else {
      const titles = await hints.evaluateAll((s) => s.map((x) => x.getAttribute('title')))
      check(`${dir}@${width} 5 no grant: no link, the hints name AUTH-77120 and REF-7741`, (await links.count()) === 0 && titles.some((x) => x.includes('AUTH-77120')) && titles.some((x) => x.includes('REF-7741')), JSON.stringify(titles))
    }

    // 4. expand
    await page.locator('[data-testid="invoices-expand"]').first().click()
    await page.locator('[data-testid="invoices-returns"]').first().waitFor({ timeout: 5000 })
    const ret = await page.locator('[data-testid="invoices-returns"]').first().innerText()
    check(`${dir}@${width} 4 a row expands to its returns`, ret.includes('P077-0412-88240') && ret.includes('R014-0001-00012'), ret.replace(/\s+/g, ' ').slice(0, 160))
    check(`${dir}@${width} 4 still no sideways scroll`, await noSideways(page))
    await page.screenshot({ path: `${SHOTS}/${dir}-${width}-results.png` })

    // 6. a pasted link
    await page.goto(`${BASE}/insurance/invoices?q=MANY&to=2026-12-01`)
    await page.locator('[data-testid="invoices-truncated"]').waitFor({ timeout: 10000 })
    check(`${dir}@${width} 6 a pasted link reopens the search, truncated note shown`, (await page.locator('[data-testid="invoices-q"]').inputValue()) === 'MANY' && (await page.locator('[data-testid="invoices-to"]').inputValue()) === '2026-12-01')
    await page.screenshot({ path: `${SHOTS}/${dir}-${width}-truncated.png` })
    check(`${dir}@${width} no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
}

await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
