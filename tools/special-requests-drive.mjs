// Special requests drive (oms 1047, BackOffice spec 4780) — drives the REAL app in Chromium against STUBBED envelopes shaped
// as BackOffice 4781-4786 send them (`SpecialRequests/Access`, the list, one request, HandOver). Stubbed: the assertions are
// about specific states (an arrived request among others, a refused line, a receipt refused) a live door will not produce on
// demand; the live walk against a local SIS.Api is the ticket's separate "Done when".
//
// Verifies ticket 1047's screen proof:
//   1. the store's list puts the 'arrived, call the customer' request first;
//   2. a refused line shows its reason;
//   3. the hand-over refuses a receipt that does not hold the item, with the server's message;
//   4. the mobile is masked for a reader who does not raise for the store (view-all only), and that reader has no action;
//   5. Arabic is right to left;
//   6. at a store's small screen (360 and 768 px wide) nothing scrolls sideways, in English and Arabic, on all three pages;
//   7. no raw t() key, no page error.
//
//   1. run the app:  npx vite --port 5199
//   2. node tools/special-requests-drive.mjs        (SHOTS=<dir> saves a screenshot of each surface, never into the repo)
import { createRequire } from 'node:module'
import { permissions } from './permissions-stub.mjs'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5199}`
const SHOTS = process.env.SHOTS || ''

const results = []
const check = (name, pass, detail = '') => {
  results.push({ name, pass })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`)
}

const envelope = (data, { status = 200, success = true, message = '', errors = [] } = {}) => ({
  status,
  contentType: 'application/json',
  body: JSON.stringify({ statusCode: status, success, message, errors, data }),
})

const NONE = '0001-01-01T00:00:00'
const line = (over = {}) => ({
  lineId: 'L1', lineNumber: 1, item: '100234', description: 'FreeStyle Libre 2 sensor 14 days', qty: 3, state: 'Supply', stateTime: '2026-12-01T09:00:00',
  urgentRequestId: '', stateReason: '', warehouse: '', storageLocation: '', approvedQty: 0, expectedOn: NONE, refusalReason: '', issuedOn: NONE,
  arrivedOn: NONE, collectedTrxNumber: '', collectedValue: 0, collectedOn: NONE, collectedBy: '', ...over,
})
const request = (over = {}) => ({
  requestId: 'R1', store: 'P101', storeName: 'Olaya Main Street Pharmacy', kind: 'Cash', state: 'Supply', stateTime: '2026-12-01T09:00:00',
  customerName: 'عبدالرحمن بن عبدالعزيز بن عبدالله الطويل', customerMobile: '0551234567', mobileMasked: false, customerMasked: false,
  note: 'The customer will come after 5 pm; call before sending anything. '.repeat(3), raisedBy: 'pharm1', raisedTime: '2026-12-01T09:00:00',
  closedTime: NONE, oldNumber: '', lines: [line()], arrived: false, events: [], ...over,
})
const ROWS = [
  request({ requestId: 'R-NEW' }),
  request({
    requestId: 'R-REFUSED', kind: 'Insurance',
    lines: [line({ state: 'Refused', stateReason: 'UrgentRefused', refusalReason: 'Discontinued by the supplier, no replacement this quarter' }), line({ lineId: 'L2', lineNumber: 2, item: '', description: 'Accu-Chek Guide test strips, the 50 pack the customer always buys', state: 'WaitingForStock', stateReason: 'Described' })],
    events: [
      { lineId: '', kind: 'Raised', fromState: '', toState: 'Insurance', note: '', by: 'pharm1', time: '2026-12-01T09:00:00' },
      { lineId: 'L1', kind: 'Moved', fromState: 'Supply', toState: 'Refused', note: 'Discontinued by the supplier, no replacement this quarter', by: 'planner2', time: '2026-12-02T10:00:00' },
    ],
  }),
  request({ requestId: 'R-ARRIVED', arrived: true, lines: [line({ state: 'Arrived', approvedQty: 3, arrivedOn: '2026-12-04T00:00:00' }), line({ lineId: 'L2', lineNumber: 2, item: '100235', state: 'Arrived', arrivedOn: '2026-12-04T00:00:00' })] }),
  request({ requestId: 'R-CLOSED', state: 'Closed', lines: [line({ state: 'Collected', collectedOn: '2026-11-20T12:00:00', collectedTrxNumber: '000123' })] }),
]
const MASKED = ROWS.map((r) => ({ ...r, customerName: 'عبدالرحمن ب. ع.', customerMobile: '******4567', mobileMasked: true, customerMasked: true }))

const STORE_USER = { canRaise: true, canViewAll: false, canListInsurance: false, canAnswerInsurance: false, canListPurchasing: false, canAnswerPurchasing: false, stores: ['P101'] }
const VIEW_ALL = { ...STORE_USER, canRaise: false, canViewAll: true, stores: [] }

let who = 'store'

async function run() {
  // DRIVE_CHANNEL=chrome|msedge uses an installed browser when Playwright's own is not downloaded.
  const browser = await chromium.launch(process.env.DRIVE_CHANNEL ? { channel: process.env.DRIVE_CHANNEL } : {})
  const results360 = []
  for (const width of [1366, 768, 360]) {
    const page = await browser.newPage({ viewport: { width, height: 800 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(m.text()))
    await page.route('**/api/**', async (route) => {
      const path = route.request().url().split('/api/')[1].split('?')[0]
      const store = who === 'store'
      if (path === 'Auth/Me') return route.fulfill(envelope({ authenticated: true, userId: 'pharm1', currentStoreCode: 'P101' }))
      if (path === 'Auth/Permissions')
        return route.fulfill(permissions(store ? ['SpecialRequests:01', 'Attachments:03:SPECIAL_REQUEST'] : ['SpecialRequests:03'], { fileServerReady: true }))
      if (path === 'SpecialRequests/Access') return route.fulfill(envelope(store ? STORE_USER : VIEW_ALL))
      if (path === 'SpecialRequests') return route.fulfill(envelope(store ? ROWS : MASKED))
      if (path === 'SpecialRequests/R-ARRIVED/HandOver')
        return route.fulfill(
          envelope(null, {
            status: 400, success: false, message: 'Receipt 000999 at P101 holds none of the items waiting for this customer.',
            errors: [{ errorCode: 'SR-RECEIPT-ITEM', internalErrorCode: '', errorMessage: 'Receipt 000999 at P101 holds none of the items waiting for this customer.' }],
          }),
        )
      if (path.startsWith('SpecialRequests/')) {
        const id = decodeURIComponent(path.slice('SpecialRequests/'.length))
        const found = (store ? ROWS : MASKED).find((r) => r.requestId === id)
        return route.fulfill(envelope(found ?? null))
      }
      if (path === 'AttachmentWeb/ByOwner') return route.fulfill(envelope([]))
      return route.fulfill(envelope({}))
    })
    await page.goto(BASE + '/login')
    await page.waitForLoadState('networkidle')

    const shot = async (name) => SHOTS && page.screenshot({ path: `${SHOTS}/1047-${width}-${name}.png`, fullPage: true })
    const noSideways = async (where) => {
      const m = await page.evaluate(() => {
        const el = document.querySelector('[data-sr-page]')
        const doc = document.scrollingElement
        return { page: el ? el.scrollWidth - el.clientWidth : -1, doc: doc.scrollWidth - doc.clientWidth }
      })
      check(`${width}px ${where} — no sideways scroll`, m.page === 0 && m.doc <= 0, JSON.stringify(m))
    }
    const noRawKeys = async (where) => {
      const raw = (await page.locator('body').innerText()).match(/\b(store|line|state|raise|request|handOver|cancel|event|reason|documents|kind)\.[a-zA-Z]+\b/g) ?? []
      check(`${width}px ${where} — no raw t() key`, raw.length === 0, raw.join(', '))
    }

    for (const lang of ['en', 'ar']) {
      who = 'store'
      const q = lang === 'ar' ? '?lang=ar' : ''
      await page.goto(`${BASE}/special-requests/store${q}`)
      await page.waitForSelector('[data-sr-request]')
      const order = await page.locator('[data-sr-request]').evaluateAll((els) => els.map((e) => e.getAttribute('data-sr-request')))
      check(`${width}px ${lang} list — the arrived request is first`, order[0] === 'R-ARRIVED', order.join(','))
      if (lang === 'ar') check(`${width}px ar — right to left`, (await page.locator('[data-sr-page]').getAttribute('dir')) === 'rtl')
      await noSideways(`${lang} list`)
      await noRawKeys(`${lang} list`)
      await shot(`${lang}-list`)

      await page.goto(`${BASE}/special-requests/requests/R-REFUSED${q}`)
      await page.waitForSelector('[data-sr-line]')
      const reason = await page.locator('[data-sr-line="L1"] [data-sr-reason]').innerText()
      check(`${width}px ${lang} request — a refused line shows its reason`, reason.includes('Discontinued by the supplier'), reason)
      await noSideways(`${lang} request`)
      await noRawKeys(`${lang} request`)
      await shot(`${lang}-request`)

      await page.goto(`${BASE}/special-requests/requests/R-ARRIVED${q}`)
      await page.waitForSelector('[data-sr-handover]')
      await page.locator('[data-sr-handover-receipt]').fill('000999')
      await page.locator('[data-sr-handover-send]').click()
      const alert = page.locator('[data-sr-handover] [role="alert"]')
      await alert.waitFor()
      const text = await alert.innerText()
      check(`${width}px ${lang} hand-over — refused with the server's message`, text.includes('Receipt 000999 at P101 holds none of the items'), text.replace(/\s+/g, ' '))
      await noSideways(`${lang} hand-over refused`)
      await shot(`${lang}-handover-refused`)

      await page.goto(`${BASE}/special-requests/store/new${q}`)
      await page.waitForSelector('[data-sr-raise-form]')
      await noSideways(`${lang} raise form`)
      await noRawKeys(`${lang} raise form`)
      await shot(`${lang}-raise`)

      who = 'viewAll'
      await page.goto(`${BASE}/special-requests/requests/R-ARRIVED${q}`)
      await page.waitForSelector('[data-sr-header]')
      const body = await page.locator('[data-sr-page]').innerText()
      check(
        `${width}px ${lang} view-all — the mobile masked, no action`,
        body.includes('******4567') && !body.includes('0551234567') && (await page.locator('[data-sr-handover]').count()) === 0,
      )
      await shot(`${lang}-masked`)
    }
    check(`${width}px — no page error`, errors.length === 0, errors.slice(0, 3).join(' | '))
    results360.push(width)
    await page.close()
  }
  await browser.close()
  const failed = results.filter((r) => !r.pass)
  console.log(`\n${results.length - failed.length}/${results.length} passed`)
  process.exit(failed.length ? 1 : 0)
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
