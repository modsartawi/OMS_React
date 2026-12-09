// Pick support repairs + DELIVERED_NOT_INVOICED drive (spec 5019; oms 1074 / 1075 / 1076, BackOffice 5020 / 5021 / 5024).
//
// Drives the REAL app in Chromium against a stub of the wire contract recorded in
// `E:\Projects\spec5019-notes\built.md` ("Built by 5020", "5021", "5024"):
//   GET  PickSupport/Resolve?key=                               → an approval pick VOIDED DELIVERED_UNSOLD / one delivery
//   GET  PickSupport/Delivery/{no}                              → an OPEN OMS document with two units / a DNI card
//   GET  PickSupport/StuckNow                                   → a delivery-keyed DNI row and a document-keyed one
//   POST PickSupport/Document/{no}/Unvoid                       → refused PICK-00242 for ref CMP-SOLD, else done
//   POST PickSupport/Document/{no}/Unit/{l}/{i}/SwapSerial      → done, hold moved
// In LTR and RTL it asserts the menu's gating and entries, each dialog's contract (reason + ref, one send, the server's
// code and sentence on refusal, the store's words on success), the GS kept through a REAL clipboard paste and sent, a
// lost separator never sent, Stuck now's DNI rows, and the DNI card without Apply fix; no page errors. PNGs go to
// tools/.pick-support-shots.
//
//   1. npx vite --port 5199 --strictPort
//   2. DRIVE_CHANNEL=chrome node tools/pick-support-repair-drive.mjs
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
const refused = (code, message) => ({
  status: 400,
  contentType: 'application/json',
  body: JSON.stringify({ statusCode: 400, success: false, message, errors: [{ errorCode: code, internalErrorCode: '', errorMessage: message }], data: null }),
})

const GS = '\u001d'
const GTIN = '05712249113810'
const SCAN = `01${GTIN}21SN5024NEW${GS}17${'280630'}10T5024`
const unit = (pickIndex, serialNumber) => ({
  pickIndex, pickType: 'SCAN', channel: 'GS1', scannedText: '', barcode: '', gtin: GTIN, serialNumber, batchLot: 'VS6RP61',
  expiryDate: '2027-06-30', overrideReason: '', pickedBy: '1139-ph01', approvedBy: '', pickedAt: '2026-12-01T10:00:00', device: '',
})
const omsDocument = {
  documentNo: 'PD0001234', sourceType: 'OMS', sourceKey: '8006777365', storeCode: '1139', state: 'OPEN', revision: 3, voidReason: '',
  createdAt: '2026-12-01T09:00:00', createdBy: '1139-ph01', lastPickAt: '2026-12-01T10:00:00', lastPickBy: '1139-ph01',
  confirmedAt: '0001-01-01T00:00:00', confirmedBy: '', consumedByStore: '', consumedByTrx: '', confirmMode: '', picked: 2, required: 2,
  lines: [{ lineNumber: 1, sourceLine: 1, itemNumber: '100200', description: 'RYBELSUS 7MG 30TAB', quantity: 2, uom: 'EA', shortQuantity: 0,
    shortReason: '', isPickable: true, coveredQuantity: 0, owedUnits: 2, coveredUnits: 0, required: 2, picked: 2, state: 'PICKED',
    units: [unit(1, '1751899803373'), { ...unit(2, 'SN-OTHER'), serialWaived: true }] }],
}
const diagnosis = (deliveryNo, over = {}) => ({
  deliveryNo, orderNo: '1000451111', currentStore: '1139', readyStatus: 'R', closeStatus: '', verdict: 'HEALTHY',
  refusalText: null, storeHistory: [], donorRequests: [], shapes: [], timeline: [], copy: { text: 'x', json: '{}' },
  documents: [omsDocument], ...over,
})
const DNI_CARD = {
  shape: 'DELIVERED_NOT_INVOICED',
  explanationEn: 'Delivery 8006777999 was delivered on 2026-12-01 but its pick PD0007777 was never invoiced.',
  explanationAr: 'سُلّم التوصيل 8006777999 في 2026-12-01 لكن تجهيزه PD0007777 لم يُفوتر.',
  fixEn: 'Invoice it at the till: the invoice consumes the pick.', fixAr: 'أصدر الفاتورة على نقطة البيع: الفاتورة تستهلك التجهيز.',
  tellTheStoreEn: '', tellTheStoreAr: '', requests: [],
  documents: [{ documentNo: 'PD0007777', storeCode: '1139', state: 'COMPLETE', action: 'INVOICE_AT_TILL' }],
}
const APPROVAL = {
  documentNo: 'PD0009001', sourceType: 'WSFT', sourceKey: 'APR-77120', storeCode: '1139', state: 'VOIDED', voidReason: 'DELIVERED_UNSOLD',
  consumedByTrx: '', lastActAt: '2026-12-08T10:00:00', matchedBy: ['APPROVAL'], mayBeReleased: false,
  units: [{ lineNumber: 1, pickIndex: 1, gtin: GTIN, serialNumber: '1751899803373', serialWithheld: false, hold: 'NONE', explanationEn: '', explanationAr: '' }],
  explanationEn: 'A Wasfaty approval pick at 1139, voided delivered-unsold.', explanationAr: 'تجهيز موافقة وصفتي في 1139، أُبطل كمُسلَّم غير مُباع.',
  customerMobile: '',
}
const resolution = (key, over) => ({ key, matched: true, messageEn: null, messageAr: null, deliveries: [], serials: [], ...over })
const RESOLVE = {
  'APR-77120': resolution('APR-77120', { approvalDocuments: [APPROVAL] }),
  PD0009001: resolution('PD0009001', { approvalDocuments: [APPROVAL] }),
  '8006777365': resolution('8006777365', {
    deliveries: [{ deliveryNo: '8006777365', orderNo: '1000451111', currentStore: '1139', closeStatus: '', matchedBy: ['DELIVERY'], shapes: [], customerMobile: '' }],
  }),
  '8006777999': resolution('8006777999', {
    deliveries: [{ deliveryNo: '8006777999', orderNo: '1000459999', currentStore: '1139', closeStatus: '', matchedBy: ['DELIVERY'], shapes: ['DELIVERED_NOT_INVOICED'], customerMobile: '' }],
  }),
}
const CENSUS = {
  total: 2,
  rows: [
    { deliveryNo: '8006777999', orderNo: '1000459999', currentStore: '1139', shape: 'DELIVERED_NOT_INVOICED', since: '2026-12-06T10:00:00',
      documentNo: 'PD0007777', sourceType: 'OMS', sourceKey: '8006777999' },
    { deliveryNo: '', orderNo: '', currentStore: '1139', shape: 'DELIVERED_NOT_INVOICED', since: '2026-12-07T10:00:00',
      documentNo: 'PD0009001', sourceType: 'WSFT', sourceKey: 'APR-77120' },
  ],
}
const repairResult = (repair, over) => ({
  repair, documentNo: 'PD0009001', stateBefore: 'VOIDED', voidReasonBefore: 'DELIVERED_UNSOLD', state: 'COMPLETE', revision: 4,
  delivered: true, holdsTaken: 0, tellTheStoreEn: 'Store 1139: invoice approval APR-77120 at the till.',
  tellTheStoreAr: 'الفرع 1139: أصدر فاتورة الموافقة APR-77120 على نقطة البيع.', document: null, swap: null, ...over,
})

const browser = await chromium.launch(process.env.DRIVE_CHANNEL ? { channel: process.env.DRIVE_CHANNEL } : {})

async function open(dir, { repair = true } = {}) {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE })
  const page = await context.newPage()
  const errors = []
  const posts = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && !/status of 4\d\d/.test(m.text()) && errors.push(m.text()))
  await page.addInitScript((d) => {
    localStorage.setItem('oms.locale', d === 'rtl' ? 'ar' : 'en')
    localStorage.setItem('oms.railExpanded', 'true')
  }, dir)
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    const p = url.pathname.split('/api/')[1]
    if (p === 'Auth/Me') return route.fulfill(envelope({ authenticated: true, userId: 'support01', currentStoreCode: 'P001' }))
    if (p === 'Auth/Permissions')
      return route.fulfill(permissions(['DocumentList:03', 'PickSupport:03', 'PickSupport:06', 'PickSupportSerial:03', ...(repair ? ['PickSupportRepair:06'] : [])]))
    if (p === 'PickSupport/Resolve') return route.fulfill(envelope(RESOLVE[url.searchParams.get('key')] ?? resolution('x', { matched: false, messageEn: 'No.', messageAr: 'لا.' })))
    if (p === 'PickSupport/StuckNow') return route.fulfill(envelope(CENSUS))
    if (p === 'PickSupport/Delivery/8006777365') return route.fulfill(envelope(diagnosis('8006777365')))
    if (p === 'PickSupport/Delivery/8006777999') return route.fulfill(envelope(diagnosis('8006777999', { verdict: 'STUCK', shapes: [DNI_CARD] })))
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON()
      posts.push({ path: p, body })
      if (p === 'PickSupport/Document/PD0009001/Unvoid') {
        if (body.complaintRef === 'CMP-SOLD')
          return route.fulfill(refused('PICK-00242', 'Picking document PD0009001: line 1 unit 1 serial 1751899803373 sold on 1082/01/108200012345 - nothing was changed'))
        return route.fulfill(envelope(repairResult('UNVOID')))
      }
      if (p === 'PickSupport/Document/PD0001234/Unit/1/2/SwapSerial')
        return route.fulfill(envelope(repairResult('SWAP_SERIAL', {
          documentNo: 'PD0001234', stateBefore: 'OPEN', voidReasonBefore: '', state: 'OPEN', delivered: false, holdsTaken: 1,
          tellTheStoreEn: 'Picking document PD0001234 at store 1139: line 1 unit 2 now records the box of lot T5024, expiry 2028-06-30.',
          tellTheStoreAr: 'مستند التجهيز PD0001234 في الفرع 1139: السطر 1 الوحدة 2 تسجل الآن العبوة من التشغيلة T5024.',
          swap: { lineNumber: 1, pickIndex: 2, gtinBefore: GTIN, serialBefore: 'SN-OTHER', batchLotBefore: 'VS6RP61', expiryDateBefore: '2027-06-30',
            gtin: GTIN, serialNumber: 'SN5024NEW', batchLot: 'T5024', expiryDate: '280630', holdMoved: true },
        })))
    }
    return route.fulfill(envelope([]))
  })
  return { context, page, errors, posts }
}

async function drive(dir) {
  const L = dir
  {
    // No PickSupportRepair:06: no menu anywhere.
    const { context, page, errors } = await open(dir, { repair: false })
    await page.goto(`${BASE}/oms/pick-support?key=APR-77120`)
    await page.locator('[data-ps-approval="PD0009001"]').waitFor({ timeout: 20000 })
    check(`${L}: without the repair grant, no Repair menu`, (await page.locator('[data-ps-repair-open]').count()) === 0)
    check(`${L}: no page errors (no grant)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
  {
    const { context, page, errors, posts } = await open(dir)
    // 1074: the approval row's menu: Unvoid offered, Swap serial disabled with why.
    await page.goto(`${BASE}/oms/pick-support?key=APR-77120`)
    await page.locator('[data-ps-repair-open="PD0009001"]').click()
    await page.locator('[data-ps-repair-item="unvoid"]').waitFor({ timeout: 10000 })
    check(`${L}: Unvoid is offered on a delivered-unsold void`, await page.locator('[data-ps-repair-item="unvoid"]').isEnabled())
    check(`${L}: Swap serial is listed disabled, with why`,
      (await page.locator('[data-ps-repair-item="swapSerial"]').isDisabled()) && (await page.locator('[data-ps-repair-entry="swapSerial"][data-ps-repair-why="notLive"]').count()) === 1)
    await page.screenshot({ path: `${SHOTS}/repair-menu-${dir}.png`, fullPage: true })
    await page.locator('[data-ps-repair-item="unvoid"]').click()
    const dialog = page.locator('[data-ps-repair-dialog="unvoid"]')
    await dialog.waitFor({ timeout: 10000 })
    const confirm = page.locator('[data-ps-repair-confirm]')
    check(`${L}: Confirm is off without a reason and a reference`, await confirm.isDisabled())
    await page.locator('[data-ps-repair-reason]').fill('Delivered 01-12, the sweep voided it before the invoice')
    check(`${L}: Confirm is still off with the reason alone`, await confirm.isDisabled())
    await page.locator('[data-ps-repair-reference]').fill('CMP-SOLD')
    await confirm.click()
    await page.locator('[data-ps-repair-error="PICK-00242"]').waitFor({ timeout: 10000 })
    const banner = await page.locator('[data-ps-repair-error="PICK-00242"]').innerText()
    check(`${L}: a refusal shows the PICK code and the server's sentence`, banner.includes('PICK-00242') && banner.includes('sold on 1082'), banner)
    check(`${L}: a moved-on refusal offers Refresh, no second press`,
      (await page.locator('[data-ps-repair-refresh]').count()) === 1 && (await confirm.isDisabled()))
    await page.screenshot({ path: `${SHOTS}/repair-unvoid-refused-${dir}.png`, fullPage: true })
    await page.locator('[data-ps-repair-cancel]').click()
    await page.locator('[data-ps-repair-open="PD0009001"]').click()
    await page.locator('[data-ps-repair-item="unvoid"]').click()
    await page.locator('[data-ps-repair-reason]').fill('  Delivered 01-12, the sweep voided it before the invoice ')
    await page.locator('[data-ps-repair-reference]').fill(' CMP-2026-12-0091 ')
    await page.locator('[data-ps-repair-confirm]').dblclick()
    await page.locator('[data-ps-repair-done]').waitFor({ timeout: 10000 })
    const unvoids = posts.filter((x) => x.path.endsWith('/Unvoid'))
    check(`${L}: one send, the body trimmed: reason + complaintRef only`,
      unvoids.length === 2 && JSON.stringify(unvoids[1].body) === JSON.stringify({ reason: 'Delivered 01-12, the sweep voided it before the invoice', complaintRef: 'CMP-2026-12-0091' }),
      JSON.stringify(unvoids.map((x) => x.body)))
    check(`${L}: done shows VOIDED → COMPLETE, delivered, the store's words`,
      (await page.locator('[data-ps-repair-state-change="VOIDED>COMPLETE"]').count()) === 1
      && (await page.locator('[data-ps-repair-holds="delivered"]').count()) === 1
      && (await page.locator('[data-ps-tell-copy]').count()) === 2)
    await page.screenshot({ path: `${SHOTS}/repair-unvoid-done-${dir}.png`, fullPage: true })
    await page.locator('[data-ps-repair-close]').click()

    // 1076: Swap serial from the diagnosis's document, through a REAL clipboard paste.
    await page.goto(`${BASE}/oms/pick-support?key=8006777365`)
    await page.locator('[data-ps-document="PD0001234"] summary').click()
    // Review: a waived unit says so beside its serial; the other does not.
    await page.locator('[data-ps-units="1"]').waitFor({ timeout: 10000 })
    check(`${L}: the waived unit carries the serial-waived badge, only it`,
      (await page.locator('[data-ps-units="1"] [data-ps-serial-waived]').count()) === 1)
    await page.locator('[data-ps-repair-open="PD0001234"]').click()
    check(`${L}: on an OPEN document Unvoid is disabled, Swap serial offered`,
      (await page.locator('[data-ps-repair-item="unvoid"]').isDisabled()) && (await page.locator('[data-ps-repair-item="swapSerial"]').isEnabled()))
    await page.locator('[data-ps-repair-item="swapSerial"]').click()
    await page.locator('[data-ps-repair-dialog="swapSerial"]').waitFor({ timeout: 10000 })
    await page.locator('[data-ps-swap-unit]').selectOption('1/2')
    // A paste that lost its GS: refused here, never sent.
    await page.locator('[data-ps-swap-paste]').fill(SCAN.replace(GS, ''))
    await page.locator('[data-ps-repair-reason]').fill('Wrong box recorded at pick')
    await page.locator('[data-ps-repair-reference]').fill('CMP-2026-12-0092')
    check(`${L}: a lost separator is named and Confirm stays off`,
      (await page.locator('[data-ps-swap-problem="separatorLost"]').count()) === 1 && (await page.locator('[data-ps-repair-confirm]').isDisabled()))
    await page.locator('[data-ps-swap-paste]').fill('')
    await page.locator('[data-ps-swap-paste]').focus()
    await page.evaluate((text) => navigator.clipboard.writeText(text), SCAN)
    await page.keyboard.press('Control+V')
    const value = await page.locator('[data-ps-swap-paste]').inputValue()
    check(`${L}: a browser paste keeps the GS in the box`, value === SCAN, JSON.stringify(value))
    check(`${L}: the preview shows the separator and the box as read`,
      (await page.locator('[data-ps-swap-shown]').innerText()).includes('⟨GS⟩')
      && (await page.locator('[data-ps-swap-read-serial]').innerText()).includes('SN5024NEW')
      && (await page.locator('[data-ps-swap-sends="scan"]').count()) === 1)
    await page.screenshot({ path: `${SHOTS}/repair-swap-form-${dir}.png`, fullPage: true })
    await page.locator('[data-ps-repair-confirm]').click()
    await page.locator('[data-ps-repair-done]').waitFor({ timeout: 10000 })
    const swaps = posts.filter((x) => x.path.endsWith('/SwapSerial'))
    check(`${L}: the swap reaches the unit's door with the GS kept in scannedText`,
      swaps.length === 1 && swaps[0].path === 'PickSupport/Document/PD0001234/Unit/1/2/SwapSerial' && swaps[0].body.scannedText === SCAN
      && swaps[0].body.scannedText.includes('\u001d') && swaps[0].body.reason === 'Wrong box recorded at pick',
      JSON.stringify(swaps.map((x) => x.body)))
    check(`${L}: done shows the box before and after, and the hold moved`,
      (await page.locator('[data-ps-repair-swap] tr').count()) === 3 && (await page.locator('[data-ps-repair-hold-moved="yes"]').count()) === 1)
    await page.screenshot({ path: `${SHOTS}/repair-swap-done-${dir}.png`, fullPage: true })
    await page.locator('[data-ps-repair-close]').click()

    // 1075: Stuck now's DNI rows; the approval row opens its document.
    await page.goto(`${BASE}/oms/pick-support?tab=stuck`)
    await page.locator('[data-ps-census-explain="DELIVERED_NOT_INVOICED"]').waitFor({ timeout: 10000 })
    check(`${L}: Stuck now explains DELIVERED_NOT_INVOICED once and labels its rows`,
      (await page.locator('[data-ps-census-explain]').count()) === 1 && (await page.locator('[data-ps-census-shape-cell="DELIVERED_NOT_INVOICED"]').count()) === 2)
    check(`${L}: both DNI rows listed (two documents, one shape)`, (await page.locator('[data-ps-census-open]').count()) === 2)
    await page.screenshot({ path: `${SHOTS}/repair-stuck-dni-${dir}.png`, fullPage: true })
    await page.locator('[data-ps-census-open="PD0009001"][data-ps-census-open-kind="document"]').click()
    await page.locator('[data-ps-approval="PD0009001"]').waitFor({ timeout: 10000 })
    check(`${L}: the approval DNI row opens its document on Search`, new URL(page.url()).searchParams.get('key') === 'PD0009001')
    await page.goto(`${BASE}/oms/pick-support?tab=stuck`)
    await page.locator('[data-ps-census-open="8006777999"][data-ps-census-open-kind="delivery"]').click()
    await page.locator('[data-ps-card="DELIVERED_NOT_INVOICED"]').waitFor({ timeout: 10000 })
    check(`${L}: the DNI card has its label, no Apply fix, and says invoice at the till`,
      (await page.locator('[data-ps-card="DELIVERED_NOT_INVOICED"] [data-ps-shape-label]').count()) === 1
      && (await page.locator('[data-ps-apply-fix]').count()) === 0 && (await page.locator('[data-ps-no-data-fix]').count()) === 1)
    await page.screenshot({ path: `${SHOTS}/repair-dni-card-${dir}.png`, fullPage: true })
    check(`${L}: no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
}

for (const dir of ['ltr', 'rtl']) await drive(dir)
await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
