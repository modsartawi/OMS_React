// Return pincode drive (BackOffice spec 4536, ticket 4541) — drives the REAL app in Chromium against STUBBED envelopes
// shaped exactly as BackOffice 4540 records them under `## Contract` (`ReturnPincodeWeb/Invoice`, `/Check`, `/Generate`).
//
// ⚠️ Stubbed, not live: it proves the page shows and hides what the contract answers. The ticket's live walk against a
// running SIS.Api (a Cash invoice sent, a legacy-sold insurance invoice refused, after-time hidden without the grant) is
// a separate, manual step.
//
//   1. run the app:  npx vite --port 5199
//   2. node tools/return-pincode-drive.mjs            (DRIVE_SHOTS=<dir> saves a PNG per scenario)
//
// Verifies:
//   1. a Cash invoice inside the window: facts, the green verdict, within time only (no AFTERTIME), the member's mobile
//      prefilled; Send posts the edited mobile and shows the SMS-sent status;
//   2. a legacy-sold insurance invoice: Check's RTP-00008 shown at once with the server's message; Send's 400 shown verbatim;
//   3. with AFTERTIME, an invoice past the window defaults to after time, and Check is asked with `A`;
//   4. an unknown invoice: Load's 400 RTP-00001 shown in words;
//   5. right-to-left: no raw key; the menu leaf hidden without ReturnPincode:03; no page error anywhere.
import { createRequire } from 'node:module'
import { permissions } from './permissions-stub.mjs'
const require = createRequire('C:/Playground/frontend/package.json')
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5199}`
const SHOTS = process.env.DRIVE_SHOTS || ''

const envelope = (data, { status = 200, success = true, message = '', errors = [] } = {}) => ({
  status,
  contentType: 'application/json',
  body: JSON.stringify({ statusCode: status, success, message, errors, data }),
})
const refusal = (code, message) =>
  envelope(null, { status: 400, success: false, message, errors: [{ errorCode: code, internalErrorCode: '', errorMessage: message }] })

const INVOICES = {
  'S101/CASH1': {
    storeCode: 'S101', trxNumber: 'CASH1', documentType: 'Cash', refDocumentType: '', isSalesInvoice: true,
    soldAt: '2026-11-27T10:15:00', hoursSinceSale: 52.25, returnWindowHours: 168, isWithinReturnWindow: true,
    memberMobile: '0559876543', isNewPos: true,
  },
  'S101/INS1': {
    storeCode: 'S101', trxNumber: 'INS1', documentType: 'Insurance', refDocumentType: '', isSalesInvoice: true,
    soldAt: '2026-11-25T09:00:00', hoursSinceSale: 104, returnWindowHours: 168, isWithinReturnWindow: true,
    memberMobile: null, isNewPos: false,
  },
  'S101/OLD1': {
    storeCode: 'S101', trxNumber: 'OLD1', documentType: 'Cash', refDocumentType: '', isSalesInvoice: true,
    soldAt: '2026-11-02T14:30:00', hoursSinceSale: 186, returnWindowHours: 168, isWithinReturnWindow: false,
    memberMobile: '0501112222', isNewPos: true,
  },
}

let grants = ['ReturnPincode:03']
const posted = []

const results = []
const check = (name, pass, detail = '') => {
  results.push(pass)
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`)
}

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(m.text()))

await page.route('**/api/**', async (route) => {
  const url = new URL(route.request().url())
  const path = url.pathname.replace(/^\/api\//, '')
  if (path === 'Auth/Me') return route.fulfill(envelope({ authenticated: true, userId: 'agent1', currentStoreCode: '1001' }))
  if (path === 'Auth/Permissions') return route.fulfill(permissions(grants))
  const inv = path.match(/^ReturnPincodeWeb\/Invoice\/([^/]+)\/([^/]+)$/)
  if (inv) {
    const found = INVOICES[`${decodeURIComponent(inv[1])}/${decodeURIComponent(inv[2])}`]
    return route.fulfill(found ? envelope(found) : refusal('RTP-00001', 'The invoice was not found.'))
  }
  if (path === 'ReturnPincodeWeb/Check' || path === 'ReturnPincodeWeb/Generate') {
    const body = route.request().postDataJSON()
    posted.push({ path, body })
    const refused = body.trxNumber === 'INS1' ? ['RTP-00008', 'The insurance invoice was not sold on NewPos.'] : null
    if (path.endsWith('Check'))
      return route.fulfill(envelope(refused ? { allowed: false, errorCode: refused[0], message: refused[1] } : { allowed: true, errorCode: null, message: null }))
    if (refused) return route.fulfill(refusal(...refused))
    return route.fulfill(envelope({ storeCode: body.storeCode, trxNumber: body.trxNumber, pincode: '482913', mobile: body.mobile, pincodeType: body.pincodeType }))
  }
  return route.fulfill(envelope({}))
})

async function open(locale = 'en') {
  // A language switch writes `oms.locale` and reloads (core/theme/direction): set it on the origin, then load the page.
  await page.goto(`${BASE}/returns/pincode`)
  await page.evaluate((l) => localStorage.setItem('oms.locale', l), locale)
  await page.reload()
  await page.getByTestId('pincode-load').waitFor({ timeout: 30000 })
}
async function load(store, trx) {
  await page.getByTestId('pincode-store').fill(store)
  await page.getByTestId('pincode-trx').fill(trx)
  await page.getByTestId('pincode-load-action').click()
}
// The page isolates interpolated values with FSI…PDI (bidi rule); the assertions read the words around them.
const text = async (id) => (await page.getByTestId(id).innerText()).replace(/[⁦-⁩]/g, '')
const shot = async (name) => SHOTS && page.screenshot({ path: `${SHOTS}/return-pincode-${name}.png`, fullPage: true })

// 1 · Cash inside the window, view right only.
await open()
await load('S101', 'CASH1')
await page.locator('[data-verdict=allowed]').waitFor({ timeout: 10000 })
const facts = await text('pincode-invoice')
check('the facts: doc type, NewPos, mobile, within window', /Cash/.test(facts) && /NewPos/.test(facts) && /0559876543/.test(facts) && /Within the return window/.test(facts), facts.replace(/\s+/g, ' '))
check('the age against the window in days', /2\.2 days since the sale, return window 7 days/.test(await text('pincode-age')), await text('pincode-age'))
const options = await page.getByTestId('pincode-type').locator('option').allInnerTexts()
check('without AFTERTIME only within time is offered', options.length === 1 && options[0] === 'Within time', options.join(','))
check('the mobile is prefilled from the member', (await page.getByTestId('pincode-mobile').inputValue()) === '0559876543')
await shot('1-cash-loaded')
await page.getByTestId('pincode-mobile').fill('0507654321')
await page.getByTestId('pincode-send-action').click()
await page.getByTestId('pincode-sent').waitFor({ timeout: 10000 })
const gen = posted.filter((p) => p.path.endsWith('Generate')).at(-1)
check('Send posts the edited mobile, within time', gen?.body.mobile === '0507654321' && gen?.body.pincodeType === 'I', JSON.stringify(gen?.body))
check('the SMS-sent status names the mobile', /sent by SMS to .*0507654321/.test(await text('pincode-sent')), await text('pincode-sent'))
check('the minted code is shown, to read out by phone', (await text('pincode-code')).trim() === '482913', await text('pincode-code'))
await shot('1-cash-sent')

// 2 · A legacy-sold insurance invoice.
await page.getByRole('button', { name: 'Load another invoice' }).click()
await load('S101', 'INS1')
await page.getByTestId('pincode-verdict').getByRole('alert').waitFor({ timeout: 10000 })
const verdict = await text('pincode-verdict')
check('Check refuses at once, in words, with the server message', /not sold on NewPos/.test(verdict) && /The insurance invoice was not sold on NewPos\./.test(verdict), verdict.replace(/\s+/g, ' '))
check('no member mobile reads in words, the field blank', /No member mobile/.test(await text('pincode-invoice')) && (await page.getByTestId('pincode-mobile').inputValue()) === '')
await page.getByTestId('pincode-mobile').fill('0501234567')
await page.getByTestId('pincode-send-action').click()
await page.waitForTimeout(800)
const alerts = await page.getByRole('alert').allInnerTexts()
check('Send’s refusal is shown verbatim', alerts.length >= 2 && /The insurance invoice was not sold on NewPos\./.test(alerts.at(-1)), alerts.at(-1))
await shot('2-insurance-refused')

// 3 · With AFTERTIME, past the window.
grants = ['ReturnPincode:03', 'ReturnPincode:AFTERTIME']
await open()
await load('S101', 'OLD1')
await page.locator('[data-verdict=allowed]').waitFor({ timeout: 10000 })
check('with AFTERTIME both choices are offered', (await page.getByTestId('pincode-type').locator('option').count()) === 2)
check('past the window it defaults to after time', (await page.getByTestId('pincode-type').inputValue()) === 'A')
const lastCheck = posted.filter((p) => p.path.endsWith('Check')).at(-1)
check('Check is asked with A', lastCheck?.body.pincodeType === 'A' && lastCheck?.body.trxNumber === 'OLD1', JSON.stringify(lastCheck?.body))
await shot('3-after-time')

// 4 · An unknown invoice.
await load('S101', 'NOPE')
await page.getByRole('alert').waitFor({ timeout: 10000 })
check('Load’s RTP-00001 reads in words', /No such invoice at this store/.test((await page.getByRole('alert').allInnerTexts()).join(' ')))

// 5 · Right-to-left, and no grant. The shell's `lng` stays `en` (core/i18n): a stored `ar` turns the page right-to-left;
// the Arabic words themselves are proven by `i18n-keys.test.ts`.
await open('ar')
await load('S101', 'INS1')
await page.getByTestId('pincode-verdict').getByRole('alert').waitFor({ timeout: 10000 })
const body = await page.locator('body').innerText()
const rtl = (await page.evaluate(() => document.documentElement.dir)) === 'rtl'
check('right-to-left: the page draws, no raw key', rtl && !/\b(refusal|verdict|invoice|send|type|load)\.[A-Za-z]/.test(body))
await shot('5-rtl')
grants = ['ParkedReturns:03']
await page.goto(`${BASE}/returns/parked`)
await page.locator('nav a[href]').first().waitFor({ timeout: 30000 })
check('without ReturnPincode:03 the menu has no Return pincode leaf', (await page.locator('a[href="/returns/pincode"]').count()) === 0)

check('no page error', errors.length === 0, errors.join(' | ').slice(0, 300))
await browser.close()
const failed = results.filter((r) => !r).length
console.log(`\n${results.length - failed}/${results.length} passed`)
process.exit(failed ? 1 : 0)
