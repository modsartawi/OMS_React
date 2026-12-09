// Pick support case strip + store day drive (spec 5019; oms 1071 / 1072, BackOffice 5025 / 5026).
//
// Drives the REAL app in Chromium against a stub of the wire contract recorded in
// `E:\Projects\spec5019-notes\built.md` ("Built by 5025", "Built by 5026"):
//   GET PickSupport/Resolve?key=                → approval picks (mobile masked) / one delivery
//   GET PickSupport/Delivery/{no}               → a HEALTHY diagnosis whose document holds two units
//   GET PickSupport/Serial?gtin=&serial=        → two lots, two sales (or withheld without the serial grant)
//   GET PickSupport/Document/{no}/Attempts      → a NewPos attempt and a legacy one (revision null)
//   GET PickSupport/Document/{no}/Holds         → a held unit and a stale one, a delivery's steps
//   GET PickSupport/StoreDay?store=&date=&...   → two documents, one VOIDED
// In LTR and RTL it asserts the case strip, the readings, the masked mobile, the store day's params, and no page
// errors; it saves a PNG of each panel to tools/.pick-support-shots.
//
//   1. npx vite --port 5199 --strictPort
//   2. node tools/pick-support-case-drive.mjs
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { permissions } from './permissions-stub.mjs'
const require = createRequire(process.env.PLAYWRIGHT_FROM || import.meta.url)
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5199}`
const SHOTS = 'tools/.pick-support-shots'
mkdirSync(SHOTS, { recursive: true })

const results = []
const check = (name, pass, detail = '') => {
  results.push({ name, pass: !!pass })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`)
}
const envelope = (data) => ({
  status: 200,
  contentType: 'application/json',
  body: JSON.stringify({ statusCode: 200, success: true, message: '', errors: null, serverTime: '2026-12-09 09:41:07', data }),
})

const GTIN = '05712249113810'
const SERIAL = '1751899803373'
const unit = (pickIndex, serialNumber, batchLot) => ({
  pickIndex, pickType: 'SCAN', channel: 'GS1', scannedText: '', barcode: '', gtin: GTIN, serialNumber, batchLot,
  expiryDate: '2027-06-30', overrideReason: '', pickedBy: '1139-ph01', approvedBy: '', pickedAt: '2026-12-01T10:00:00', device: '',
})
const DIAGNOSIS = {
  deliveryNo: '8006777365', orderNo: '1000451111', currentStore: '1139', readyStatus: 'R', closeStatus: '', verdict: 'HEALTHY',
  refusalText: null, storeHistory: [], donorRequests: [], shapes: [], timeline: [], copy: { text: 'x', json: '{}' },
  documents: [
    {
      documentNo: 'PD0001234', sourceType: 'OMS', sourceKey: '8006777365', storeCode: '1139', state: 'OPEN', revision: 3, voidReason: '',
      createdAt: '2026-12-01T09:00:00', createdBy: '1139-ph01', lastPickAt: '2026-12-01T10:00:00', lastPickBy: '1139-ph01',
      confirmedAt: '0001-01-01T00:00:00', confirmedBy: '', consumedByStore: '', consumedByTrx: '', confirmMode: '', picked: 2, required: 2,
      lines: [{ lineNumber: 1, sourceLine: 1, itemNumber: '100200', description: 'RYBELSUS 7MG 30TAB', quantity: 2, uom: 'EA', shortQuantity: 0,
        shortReason: '', isPickable: true, coveredQuantity: 0, owedUnits: 2, coveredUnits: 0, required: 2, picked: 2, state: 'PICKED',
        units: [unit(1, SERIAL, 'VS6RP61'), unit(2, 'SN-OTHER', 'VS6RP61')] }],
    },
  ],
}
const APPROVAL = {
  documentNo: 'PD0009001', sourceType: 'WSFT', sourceKey: 'APR-77120', storeCode: '1139', state: 'VOIDED', voidReason: 'EXPIRED',
  consumedByTrx: '', lastActAt: '2026-12-08T10:00:00', matchedBy: ['APPROVAL', 'MOBILE'], units: [], mayBeReleased: false,
  explanationEn: 'A Wasfaty approval pick at 1139; it has no delivery.', explanationAr: 'تجهيز موافقة وصفتي في 1139؛ لا توصيل له.',
  customerMobile: '********4567',
}
const resolution = (key, over) => ({ key, matched: true, messageEn: null, messageAr: null, deliveries: [], serials: [], ...over })
const RESOLVE = {
  'APR-77120': resolution('APR-77120', { approvalDocuments: [APPROVAL] }),
  '8006777365': resolution('8006777365', {
    deliveries: [{ deliveryNo: '8006777365', orderNo: '1000451111', currentStore: '1139', closeStatus: '', matchedBy: ['DELIVERY'], shapes: [], customerMobile: '' }],
  }),
}
const LIFE = {
  gtin: GTIN, serialNumber: SERIAL, serialWithheld: false, matched: true, messageEn: null, messageAr: null,
  lots: ['VS6RP61', 'VS6RP60'], lotConflict: true, netBalance: 1, newPosNet: 1, newPosUnavailable: false,
  documents: [{ documentNo: 'PD0001234', sourceType: 'OMS', sourceKey: '8006777365', storeCode: '1139', state: 'OPEN', voidReason: '',
    consumedByTrx: '', lineNumber: 1, pickIndex: 1, itemNumber: '100200', gtin: GTIN, batchLot: 'VS6RP61', pickedAt: '2026-12-01T10:00:00' }],
  sales: [
    { source: 'LEDGER', kind: 'SALE', storeCode: '1082', till: '01', transactionId: '108200012345', receiptNumber: '108200012345', lineNumber: 1,
      itemNumber: '100200', gtin: GTIN, lot: 'VS6RP60', status: 'COMPLETED', completed: true, share: 1, pickDocumentNumber: '', at: '2026-11-20T18:00:00' },
    { source: 'NEWPOS', kind: 'SALE', storeCode: '1082', till: 'R2', transactionId: '01JE0000000000000000000000', receiptNumber: '10820000000123',
      lineNumber: 1, itemNumber: '100200', gtin: GTIN, lot: 'VS6RP60', status: 'COMPLETED', completed: true, share: 1, pickDocumentNumber: '', at: '2026-11-20T18:00:00' },
  ],
}
const WITHHELD = { ...LIFE, serialNumber: '', serialWithheld: true, lots: [], lotConflict: false, documents: [], sales: [], netBalance: 0, newPosNet: 0 }
const ATTEMPTS = {
  documentNo: 'PD0001234', total: 2, newPosUnavailable: false,
  attempts: [
    { source: 'LEGACY', transactionId: '113900000077', receiptNumber: '113900000077', storeCode: '1139', registerId: '01', operatorId: 'ph01',
      status: 'COMPLETED', state: '', isReturn: false, revision: null, openedAt: '2026-12-01T11:00:00', completedAt: '2026-12-01T11:02:00',
      units: [{ lineNumber: 1, pickIndex: 1, pickDocumentLine: 1, pickDocumentIndex: 1, gtin: GTIN, serialNumber: SERIAL, serialWithheld: false, lot: 'VS6RP61' }] },
    { source: 'NEWPOS', transactionId: '01JE0000000000000000000099', receiptNumber: '11390000000456', storeCode: '1139', registerId: 'R1',
      operatorId: 'ph02', status: 'VOIDED', state: 'CLOSED', isReturn: false, revision: 3, openedAt: '2026-12-01T12:00:00', completedAt: null, units: [] },
  ],
}
const HOLDS = {
  documentNo: 'PD0001234', sourceType: 'OMS', sourceKey: '8006777365', storeCode: '1139', state: 'OPEN', voidReason: '',
  units: [
    { lineNumber: 1, pickIndex: 1, itemNumber: '100200', gtin: GTIN, serialNumber: SERIAL, serialWithheld: false, batchLot: 'VS6RP61', onDocument: true, held: 1,
      rows: [{ at: '2026-12-01T10:00:00', kind: 'HOLD', quantity: 1, storeCode: '1139', itemNumber: '100200', batch: 'VS6RP61', takeId: 'T1', soldStore: '', soldTrx: '', reason: '' }] },
    { lineNumber: 1, pickIndex: 2, itemNumber: '100200', gtin: GTIN, serialNumber: 'SN-OTHER', serialWithheld: false, batchLot: 'VS6RP61', onDocument: false, held: 1,
      rows: [{ at: '2026-12-01T10:01:00', kind: 'HOLD', quantity: 1, storeCode: '1139', itemNumber: '100200', batch: 'VS6RP61', takeId: 'T2', soldStore: '', soldTrx: '', reason: 'removed by support' }] },
  ],
  deliveries: [{ deliveryNo: '8006777365', deliveryStatus: 'D', closeStatus: '', outForDeliveryAt: '2026-12-01T13:00:00', deliveredAt: '2026-12-01T15:00:00',
    steps: [{ at: '2026-12-01T13:00:00', actionType: 'OFD', by: 'drv01', storeCode: '1139' }] }],
}
const dayRows = [
  { documentNo: 'PD0001234', sourceType: 'OMS', sourceKey: '8006777365', state: 'OPEN', voidReason: '', consumedByTrx: '', revision: 3,
    createdAt: '2026-12-09T09:00:00', lastActAt: '2026-12-09T10:00:00' },
  { documentNo: 'PD0009001', sourceType: 'WSFT', sourceKey: 'APR-77120', state: 'VOIDED', voidReason: 'EXPIRED', consumedByTrx: '', revision: 1,
    createdAt: '2026-12-09T08:00:00', lastActAt: null },
]

const browser = await chromium.launch(process.env.DRIVE_CHANNEL ? { channel: process.env.DRIVE_CHANNEL } : {})

async function open(dir, { serialGrant = true } = {}) {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } })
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
    const p = url.pathname.split('/api/')[1]
    calls.push(p + url.search)
    if (p === 'Auth/Me') return route.fulfill(envelope({ authenticated: true, userId: 'support01', currentStoreCode: 'P001' }))
    if (p === 'Auth/Permissions')
      return route.fulfill(permissions(['DocumentList:03', 'DocumentDetails:03', 'PickSupport:03', ...(serialGrant ? ['PickSupportSerial:03'] : [])]))
    if (p === 'PickSupport/Resolve') return route.fulfill(envelope(RESOLVE[url.searchParams.get('key')] ?? resolution('x', { matched: false, messageEn: 'No.', messageAr: 'لا.' })))
    if (p === 'PickSupport/StuckNow') return route.fulfill(envelope({ total: 0, rows: [] }))
    if (p === 'PickSupport/Delivery/8006777365') return route.fulfill(envelope(DIAGNOSIS))
    if (p === 'PickSupport/Serial') return route.fulfill(envelope(serialGrant ? LIFE : WITHHELD))
    if (/^PickSupport\/Document\/[^/]+\/Attempts$/.test(p)) return route.fulfill(envelope(ATTEMPTS))
    if (/^PickSupport\/Document\/[^/]+\/Holds$/.test(p)) return route.fulfill(envelope(HOLDS))
    if (p === 'PickSupport/StoreDay') {
      const state = url.searchParams.get('state')
      const documents = dayRows.filter((r) => !state || r.state === state)
      return route.fulfill(envelope({ store: url.searchParams.get('store'), date: `${url.searchParams.get('date')}T00:00:00`, source: '', state: state ?? '', total: documents.length, documents }))
    }
    return route.fulfill(envelope([]))
  })
  return { context, page, errors, calls }
}

async function drive(dir) {
  const L = dir
  {
    const { context, page, errors, calls } = await open(dir)
    // 1072: an approval number lists its approval pick, with the masked mobile — not "names no delivery".
    await page.goto(`${BASE}/oms/pick-support?key=APR-77120`)
    await page.locator('[data-ps-approval="PD0009001"]').waitFor({ timeout: 20000 })
    check(`${L}: the key hint is shown`, (await page.locator('[data-ps-key-hint]').count()) === 1)
    check(`${L}: an approval answer lists the approval pick`, (await page.locator('[data-ps-section="list"]').count()) === 0)
    check(`${L}: the mobile is shown as sent (masked)`, (await page.locator('[data-ps-approval="PD0009001"] [data-ps-mobile]').innerText()).includes('********4567'))
    check(`${L}: the APPROVAL kind reads in words`, !(await page.locator('[data-ps-matched-by="APPROVAL"]').innerText()).includes('APPROVAL'))
    await page.screenshot({ path: `${SHOTS}/case-approvals-${dir}.png`, fullPage: true })

    // 1071: Hold ledger from the approval row.
    await page.locator('[data-ps-approval-holds="PD0009001"]').click()
    await page.locator('[data-ps-ledger="PD0001234"]').waitFor({ timeout: 10000 })
    check(`${L}: the row opens Holds for its document`, calls.includes('PickSupport/Document/PD0009001/Holds') && new URL(page.url()).searchParams.get('case') === 'holds')
    check(`${L}: a unit held but off the document is flagged stale`, (await page.locator('[data-ps-ledger-unit="stale"]').count()) === 1)
    check(`${L}: the delivery's status times show`, (await page.locator('[data-ps-ledger-delivery="8006777365"]').count()) === 1)
    await page.screenshot({ path: `${SHOTS}/case-holds-${dir}.png`, fullPage: true })

    // Attempts: legacy revision is the dash, never 0.
    await page.locator('[data-ps-case-tab="attempts"]').click()
    await page.locator('[data-ps-attempt="113900000077"]').waitFor({ timeout: 10000 })
    const legacyRevision = await page.locator('[data-ps-attempt="113900000077"] > td').nth(9).innerText()
    check(`${L}: both attempts listed, total as sent`, (await page.locator('[data-ps-attempt]').count()) === 2 && (await page.locator('[data-ps-attempts-total="2"]').count()) === 1)
    check(`${L}: a legacy attempt's revision reads the dash`, legacyRevision.trim() === '—', legacyRevision)
    await page.screenshot({ path: `${SHOTS}/case-attempts-${dir}.png`, fullPage: true })

    // Serial: from the delivery's case, two lots stand out.
    await page.goto(`${BASE}/oms/pick-support?key=8006777365&case=serial`)
    await page.locator(`[data-ps-life-pick="${SERIAL}"]`).waitFor({ timeout: 10000 })
    check(`${L}: the case offers the diagnosis's serials`, (await page.locator('[data-ps-life-pick]').count()) === 2)
    await page.locator(`[data-ps-life-pick="${SERIAL}"]`).click()
    await page.locator(`[data-ps-life="${SERIAL}"]`).waitFor({ timeout: 10000 })
    check(`${L}: Serial calls the door with GTIN + serial`, calls.includes(`PickSupport/Serial?gtin=${GTIN}&serial=${SERIAL}`))
    check(`${L}: two lots stand out`, (await page.locator('[data-ps-warn="lotConflict"]').count()) === 1 && (await page.locator('[data-ps-life-lots="2"]').count()) === 1)
    check(`${L}: both sales listed; net 1 reads sold`, (await page.locator('[data-ps-life-sale]').count()) === 2 && (await page.locator('[data-ps-life-gone]').count()) === 1)
    await page.screenshot({ path: `${SHOTS}/case-serial-${dir}.png`, fullPage: true })

    // A new key goes back to Diagnosis.
    await page.locator('[data-ps-key]').fill('APR-77120')
    await page.locator('[data-ps-key]').press('Enter')
    await page.locator('[data-ps-approval="PD0009001"]').waitFor({ timeout: 10000 })
    check(`${L}: a new lookup shows its answer on Diagnosis`, new URL(page.url()).searchParams.get('case') === null)

    // 1072: Store day.
    await page.goto(`${BASE}/oms/pick-support?tab=day`)
    await page.locator('[data-ps-day-store]').fill('1139')
    await page.locator('[data-ps-day-show]').click()
    await page.locator('[data-ps-day-row="PD0001234"]').waitFor({ timeout: 10000 })
    const dayCall = calls.find((c) => c.startsWith('PickSupport/StoreDay'))
    check(`${L}: the store day asks for today, local`, /date=\d{4}-\d{2}-\d{2}/.test(dayCall ?? ''), dayCall)
    await page.locator('[data-ps-day-state]').selectOption('VOIDED')
    await page.waitForTimeout(400)
    check(`${L}: the state filter reaches the door`, calls.some((c) => c.startsWith('PickSupport/StoreDay') && c.includes('state=VOIDED')) && (await page.locator('[data-ps-day-row]').count()) === 1)
    await page.screenshot({ path: `${SHOTS}/case-day-${dir}.png`, fullPage: true })
    await page.locator('[data-ps-day-open="PD0009001"]').click()
    await page.locator('[data-ps-approval="PD0009001"]').waitFor({ timeout: 10000 }).catch(() => {})
    const u = new URL(page.url()).searchParams
    check(`${L}: a store-day row opens its document on Search`, u.get('key') === 'PD0009001' && u.get('doc') === 'PD0009001' && u.get('tab') === null)
    check(`${L}: no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
  {
    const { context, page, errors } = await open(dir, { serialGrant: false })
    await page.goto(`${BASE}/oms/pick-support?case=serial&gtin=${GTIN}&serial=${SERIAL}`)
    await page.locator('[data-ps-life-withheld]').waitFor({ timeout: 20000 })
    check(`${L}: without the serial grant Serial draws nothing but the note`, (await page.locator('[data-ps-life]').count()) === 0 && (await page.locator('[data-ps-serials-note]').count()) === 1)
    check(`${L}: no page errors (withheld)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
}

for (const dir of ['ltr', 'rtl']) await drive(dir)
await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
