// Pick support slice-3 repairs + the serial conflicts list drive (spec 5019; oms 1079-1083, BackOffice 5023 / 5027 /
// 5029 / 5030 / 5031).
//
// Drives the REAL app in Chromium against a stub of the wire contract recorded in
// `E:\Projects\spec5019-notes\built.md` ("Built by 5023", "5027", "5029", "5030", "5031", "5025"):
//   GET  PickSupport/Resolve?key=                                → two approval picks: COMPLETE (WSFT) and OPEN (WP)
//   GET  PickSupport/Serial?gtin=&serial=                        → the serial's earlier sale at store 1082 (lot VS6RP61)
//   GET  SdDocument/StoreDetails                                 → three stores
//   POST PickSupport/Document/{no}/Waiver                        → refused PICK-00246 for ref CMP-BOX, else done
//   POST PickSupport/Document/{no}/Reopen                        → done COMPLETE → OPEN
//   POST PickSupport/Document/{no}/Line/{l}/Unit/{i}/Remove      → done COMPLETE → OPEN
//   POST PickSupport/Document/{no}/Move                          → done, new document at the chosen store
//   GET  PickSupport/SerialConflicts?from=&to=                   → two waivers (one serial withheld)
// In LTR and RTL it asserts each repair's entry, its input, the request it sends (path + body; the waiver's GS kept
// through a REAL clipboard paste), the answer drawn, the conflicts list (withheld serial, reversed window not asked, a row
// opening its document), and no page errors. PNGs go to tools/.pick-support-shots.
//
//   1. npx vite --port 5199 --strictPort
//   2. DRIVE_CHANNEL=chrome node tools/pick-support-slice3-drive.mjs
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
  body: JSON.stringify({ statusCode: 200, success: true, message: '', errors: null, serverTime: '2026-12-10 09:41:07', data }),
})
const refused = (code, message) => ({
  status: 400,
  contentType: 'application/json',
  body: JSON.stringify({ statusCode: 400, success: false, message, errors: [{ errorCode: code, internalErrorCode: '', errorMessage: message }], data: null }),
})

const GS = '\u001d'
const GTIN = '05712249113810'
const SERIAL = '1751899803373'
// The box that left: the unit's GTIN and serial, another lot (the 1082 incident's shape).
const BOX = `01${GTIN}17270630` + `10VS6RP60${GS}21${SERIAL}`

const approvalUnit = (lineNumber, pickIndex, serialNumber, over = {}) => ({
  lineNumber, pickIndex, gtin: GTIN, serialNumber, serialWithheld: false, serialWaived: false, hold: 'HELD', explanationEn: '', explanationAr: '', ...over,
})
const COMPLETE = {
  documentNo: 'PD0009101', sourceType: 'WSFT', sourceKey: 'APR-88100', storeCode: '1139', state: 'COMPLETE', voidReason: '',
  consumedByTrx: '', lastActAt: '2026-12-09T10:00:00', matchedBy: ['APPROVAL'], mayBeReleased: true,
  units: [approvalUnit(1, 1, SERIAL), approvalUnit(1, 2, '1751899803399', { serialWaived: true }), approvalUnit(2, 1, '')],
  explanationEn: 'A Wasfaty approval pick at 1139, complete.', explanationAr: 'تجهيز موافقة وصفتي في 1139، مكتمل.', customerMobile: '',
}
const OPEN_WP = {
  ...COMPLETE, documentNo: 'PD0009102', sourceType: 'WP', sourceKey: '98765', state: 'OPEN',
  units: [approvalUnit(1, 1, 'SN-WP-1')],
}
const resolution = (key, over) => ({ key, matched: true, messageEn: null, messageAr: null, deliveries: [], serials: [], ...over })
const RESOLVE = {
  'APR-88100': resolution('APR-88100', { approvalDocuments: [COMPLETE, OPEN_WP] }),
  PD0009101: resolution('PD0009101', { approvalDocuments: [COMPLETE] }),
}
const SERIAL_LIFE = {
  gtin: GTIN, serialNumber: SERIAL, serialWithheld: false, matched: true, messageEn: null, messageAr: null, lots: ['VS6RP61', 'VS6RP60'],
  lotConflict: true, documents: [],
  sales: [{ source: 'LEGACY', kind: 'SALE', storeCode: '1082', till: '01', transactionId: '108200012345', receiptNumber: '', lineNumber: 1,
    itemNumber: '105524', gtin: GTIN, lot: 'VS6RP61', status: 'COMPLETED', completed: true, share: 1, pickDocumentNumber: '', at: '2026-11-20T18:02:00' }],
  netBalance: 1, newPosNet: 0, newPosUnavailable: false,
}
const STORES = [
  { storeCode: '1139', city: 'Riyadh', region: 'C', storeAddress: '', deliveryStore: true, latitude: '', longitude: '', wasfatyRefill: true },
  { storeCode: '1201', city: 'Jeddah', region: 'W', storeAddress: '', deliveryStore: true, latitude: '', longitude: '', wasfatyRefill: true },
  { storeCode: '1005', city: 'Dammam', region: 'E', storeAddress: '', deliveryStore: true, latitude: '', longitude: '', wasfatyRefill: true },
]
const CONFLICTS = {
  from: null, to: null, total: 2,
  waivers: [
    { documentNo: 'PD0009101', sourceType: 'WSFT', sourceKey: 'APR-88100', lineNumber: 1, pickIndex: 1, gtin: GTIN, serialNumber: SERIAL,
      serialWithheld: false, batchLot: 'VS6RP60', documentStore: '1139', documentState: 'CONSUMED', documentSale: '113901000777',
      conflictStore: '1082', conflictMachine: '01', conflictTrx: '108200012345', conflictLot: 'VS6RP61', reason: 'عبوة مكررة الترميز من المورد',
      complaintRef: 'CMP-2026-12-0101', waivedBy: 'support01', waivedAt: '2026-12-09T11:20:00' },
    { documentNo: 'PD0008800', sourceType: 'OMS', sourceKey: '8006777365', lineNumber: 2, pickIndex: 1, gtin: GTIN, serialNumber: '',
      serialWithheld: true, batchLot: 'T5024', documentStore: '1201', documentState: 'COMPLETE', documentSale: '',
      conflictStore: '1005', conflictMachine: '02', conflictTrx: '100500099881', conflictLot: 'T5023', reason: 'Duplicate box',
      complaintRef: 'CMP-2026-12-0102', waivedBy: 'support02', waivedAt: '2026-12-08T09:05:00' },
  ],
}
const result = (repair, documentNo, stateBefore, state, over = {}) => ({
  repair, documentNo, stateBefore, voidReasonBefore: '', state, revision: 7, delivered: false, holdsTaken: 0,
  tellTheStoreEn: `Store 1139: picking document ${documentNo} - ${repair}.`, tellTheStoreAr: `الفرع 1139: مستند التجهيز ${documentNo}.`,
  document: null, swap: null, waiver: null, toStore: '', newDocumentNo: '', ...over,
})

const browser = await chromium.launch(process.env.DRIVE_CHANNEL ? { channel: process.env.DRIVE_CHANNEL } : {})

async function open(dir, { serialGrant = true } = {}) {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE })
  const page = await context.newPage()
  const errors = []
  const posts = []
  const gets = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && !/status of 4\d\d/.test(m.text()) && errors.push(m.text()))
  await page.addInitScript((d) => {
    localStorage.setItem('oms.locale', d === 'rtl' ? 'ar' : 'en')
    localStorage.setItem('oms.railExpanded', 'true')
  }, dir)
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    const p = url.pathname.split('/api/')[1]
    if (route.request().method() === 'GET') gets.push(p + url.search)
    if (p === 'Auth/Me') return route.fulfill(envelope({ authenticated: true, userId: 'support01', currentStoreCode: 'P001' }))
    if (p === 'Auth/Permissions')
      return route.fulfill(permissions(['DocumentList:03', 'PickSupport:03', 'PickSupportRepair:06', ...(serialGrant ? ['PickSupportSerial:03'] : [])]))
    if (p === 'PickSupport/Resolve') return route.fulfill(envelope(RESOLVE[url.searchParams.get('key')] ?? resolution('x', { matched: false, messageEn: 'No.', messageAr: 'لا.' })))
    if (p === 'PickSupport/Serial') return route.fulfill(envelope(SERIAL_LIFE))
    if (p === 'SdDocument/StoreDetails') return route.fulfill(envelope(STORES))
    if (p === 'PickSupport/SerialConflicts') return route.fulfill(envelope(CONFLICTS))
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON()
      posts.push({ path: p, body })
      if (p === 'PickSupport/Document/PD0009101/Waiver') {
        if (body.complaintRef === 'CMP-BOX')
          return route.fulfill(refused('PICK-00246', 'The pasted GS1 code is not the box of line 1 unit 1 - nothing was changed'))
        return route.fulfill(envelope(result('WAIVE_SERIAL', 'PD0009101', 'COMPLETE', 'COMPLETE', {
          waiver: { documentNo: 'PD0009101', lineNumber: 1, pickIndex: 1, gtin: GTIN, serialNumber: SERIAL, serialWithheld: false, batchLot: 'VS6RP60',
            conflictStore: '1082', conflictMachine: '01', conflictTrx: '108200012345', conflictLot: 'VS6RP61', waivedBy: 'support01', waivedAt: '2026-12-10T09:41:07' },
        })))
      }
      if (p === 'PickSupport/Document/PD0009101/Reopen') return route.fulfill(envelope(result('REOPEN', 'PD0009101', 'COMPLETE', 'OPEN')))
      if (p === 'PickSupport/Document/PD0009101/Line/2/Unit/1/Remove') return route.fulfill(envelope(result('REMOVE_UNIT', 'PD0009101', 'COMPLETE', 'OPEN')))
      if (p === 'PickSupport/Document/PD0009102/Move')
        return route.fulfill(envelope(result('MOVE', 'PD0009102', 'OPEN', 'PUTBACK', { toStore: body.toStore, newDocumentNo: 'PD0009200' })))
    }
    return route.fulfill(envelope([]))
  })
  return { context, page, errors, posts, gets }
}

async function fillReason(page, reason, ref) {
  await page.locator('[data-ps-repair-reason]').fill(reason)
  await page.locator('[data-ps-repair-reference]').fill(ref)
}
async function openRepair(page, doc, id) {
  await page.locator(`[data-ps-repair-open="${doc}"]`).click()
  await page.locator(`[data-ps-repair-item="${id}"]`).click()
  await page.locator(`[data-ps-repair-dialog="${id}"]`).waitFor({ timeout: 10000 })
}

async function drive(dir) {
  const L = dir
  {
    const { context, page, errors, posts } = await open(dir)
    await page.goto(`${BASE}/oms/pick-support?key=APR-88100`)
    await page.locator('[data-ps-repair-open="PD0009101"]').waitFor({ timeout: 20000 })

    // The menu: on COMPLETE all four offered; on the OPEN WP pick Reopen is not.
    await page.locator('[data-ps-repair-open="PD0009101"]').click()
    const on = async (id) => page.locator(`[data-ps-repair-item="${id}"]`).isEnabled()
    check(`${L}: COMPLETE WSFT offers waive, reopen, remove and move`,
      (await on('waiveSerial')) && (await on('reopen')) && (await on('removeUnit')) && (await on('moveStore')))
    await page.screenshot({ path: `${SHOTS}/slice3-menu-${dir}.png`, fullPage: true })
    await page.keyboard.press('Escape')
    await page.locator('[data-ps-repair-open="PD0009102"]').click()
    check(`${L}: on an OPEN pick Reopen is disabled with why`,
      (await page.locator('[data-ps-repair-item="reopen"]').isDisabled()) && (await page.locator('[data-ps-repair-entry="reopen"][data-ps-repair-why="notComplete"]').count()) === 1)
    await page.keyboard.press('Escape')

    // 1079 waiver: units with a serial and no waiver only; the earlier sale shown; GS kept through a real paste.
    await openRepair(page, 'PD0009101', 'waiveSerial')
    const options = await page.locator('[data-ps-unit-pick="waiver"] option').count()
    check(`${L}: the waiver offers only the unit with a serial and no waiver`, options === 1, String(options))
    await page.locator('[data-ps-waiver-sale="SALE"]').waitFor({ timeout: 10000 })
    check(`${L}: the earlier sale is shown before granting (store 1082, lot VS6RP61)`,
      (await page.locator('[data-ps-waiver-sale="SALE"]').innerText()).includes('1082') && (await page.locator('[data-ps-waiver-sale="SALE"]').innerText()).includes('VS6RP61'))
    await page.locator('[data-ps-waiver-paste]').fill(BOX.replace(SERIAL, '1751899803374'))
    await fillReason(page, 'Duplicate-coded box from the supplier', 'CMP-BOX')
    check(`${L}: another serial is named and Confirm stays off`,
      (await page.locator('[data-ps-waiver-problem="otherSerial"]').count()) === 1 && (await page.locator('[data-ps-repair-confirm]').isDisabled()))
    await page.locator('[data-ps-waiver-paste]').fill('')
    await page.locator('[data-ps-waiver-paste]').focus()
    await page.evaluate((text) => navigator.clipboard.writeText(text), BOX)
    await page.keyboard.press('Control+V')
    check(`${L}: a browser paste keeps the GS`, (await page.locator('[data-ps-waiver-paste]').inputValue()) === BOX)
    check(`${L}: the box as read shows its own lot VS6RP60`, (await page.locator('[data-ps-waiver-lot]').innerText()).includes('VS6RP60'))
    await page.screenshot({ path: `${SHOTS}/slice3-waiver-form-${dir}.png`, fullPage: true })
    await page.locator('[data-ps-repair-confirm]').click()
    await page.locator('[data-ps-repair-error="PICK-00246"]').waitFor({ timeout: 10000 })
    check(`${L}: a mismatch refusal keeps the dialog sendable (no Refresh)`,
      (await page.locator('[data-ps-repair-refresh]').count()) === 0 && (await page.locator('[data-ps-repair-confirm]').isEnabled()))
    await page.locator('[data-ps-repair-reference]').fill('CMP-2026-12-0101')
    await page.locator('[data-ps-repair-confirm]').dblclick()
    await page.locator('[data-ps-repair-done]').waitFor({ timeout: 10000 })
    const waivers = posts.filter((x) => x.path.endsWith('/Waiver'))
    const last = waivers[waivers.length - 1]?.body
    check(`${L}: one send per press; the body names the unit and carries the scan with its GS`,
      waivers.length === 2 && last.lineNumber === 1 && last.pickIndex === 1 && last.scannedText === BOX && last.scannedText.includes(GS)
      && last.complaintRef === 'CMP-2026-12-0101', JSON.stringify(waivers.map((x) => x.body)))
    check(`${L}: done shows the earlier sale the server read`, (await page.locator('[data-ps-repair-waiver-conflict="1082/01/108200012345"]').count()) === 1)
    await page.screenshot({ path: `${SHOTS}/slice3-waiver-done-${dir}.png`, fullPage: true })
    await page.locator('[data-ps-repair-close]').click()

    // 1081 reopen.
    await page.goto(`${BASE}/oms/pick-support?key=APR-88100`)
    await page.locator('[data-ps-repair-open="PD0009101"]').waitFor({ timeout: 20000 })
    await openRepair(page, 'PD0009101', 'reopen')
    check(`${L}: Reopen asks only the reason and the reference`, await page.locator('[data-ps-repair-confirm]').isDisabled())
    await fillReason(page, 'Wrong unit scanned, the store re-scans', 'CMP-2026-12-0103')
    await page.locator('[data-ps-repair-confirm]').click()
    await page.locator('[data-ps-repair-done]').waitFor({ timeout: 10000 })
    check(`${L}: Reopen posts to its door and shows COMPLETE → OPEN`,
      posts.some((x) => x.path === 'PickSupport/Document/PD0009101/Reopen' && x.body.reason === 'Wrong unit scanned, the store re-scans')
      && (await page.locator('[data-ps-repair-state-change="COMPLETE>OPEN"]').count()) === 1)
    await page.locator('[data-ps-repair-close]').click()

    // 1082 remove unit: the chosen unit's door.
    await page.locator('[data-ps-repair-open="PD0009101"]').waitFor({ timeout: 20000 })
    await openRepair(page, 'PD0009101', 'removeUnit')
    check(`${L}: Remove offers every unit`, (await page.locator('[data-ps-unit-pick="remove"] option').count()) === 3)
    await page.locator('[data-ps-unit-pick="remove"]').selectOption('2/1')
    await fillReason(page, 'Line 2 unit sent back by the patient', 'CMP-2026-12-0104')
    await page.screenshot({ path: `${SHOTS}/slice3-remove-form-${dir}.png`, fullPage: true })
    await page.locator('[data-ps-repair-confirm]').click()
    await page.locator('[data-ps-repair-done]').waitFor({ timeout: 10000 })
    check(`${L}: Remove posts to the unit's door`, posts.some((x) => x.path === 'PickSupport/Document/PD0009101/Line/2/Unit/1/Remove'))
    await page.locator('[data-ps-repair-close]').click()

    // 1083 move: the store picker lists every store but the pick's own.
    await page.locator('[data-ps-repair-open="PD0009102"]').waitFor({ timeout: 20000 })
    await openRepair(page, 'PD0009102', 'moveStore')
    await page.locator('[data-ps-move-store] option[value="1201"]').waitFor({ state: 'attached', timeout: 10000 })
    const stores = await page.locator('[data-ps-move-store] option').evaluateAll((os) => os.map((o) => o.value))
    check(`${L}: the store picker lists the other stores, not 1139`, JSON.stringify(stores) === JSON.stringify(['', '1005', '1201']), JSON.stringify(stores))
    await fillReason(page, 'Patient will collect at Jeddah', 'CMP-2026-12-0105')
    check(`${L}: Move stays off until a store is chosen`, await page.locator('[data-ps-repair-confirm]').isDisabled())
    await page.locator('[data-ps-move-store]').selectOption('1201')
    await page.screenshot({ path: `${SHOTS}/slice3-move-form-${dir}.png`, fullPage: true })
    await page.locator('[data-ps-repair-confirm]').click()
    await page.locator('[data-ps-repair-done]').waitFor({ timeout: 10000 })
    const move = posts.find((x) => x.path === 'PickSupport/Document/PD0009102/Move')
    check(`${L}: Move sends toStore with the reason and reference`,
      move && move.body.toStore === '1201' && move.body.complaintRef === 'CMP-2026-12-0105', JSON.stringify(move?.body))
    check(`${L}: done names the new store's document`, (await page.locator('[data-ps-repair-moved="PD0009200"]').count()) === 1)
    await page.screenshot({ path: `${SHOTS}/slice3-move-done-${dir}.png`, fullPage: true })
    await page.locator('[data-ps-repair-close]').click()
    check(`${L}: no page errors (repairs)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
  {
    // 1080: the serial conflicts list.
    const { context, page, errors, gets } = await open(dir)
    await page.goto(`${BASE}/oms/pick-support?tab=conflicts`)
    await page.locator('[data-ps-conflict-row]').first().waitFor({ timeout: 20000 })
    check(`${L}: the list shows both waivers and the server's total`,
      (await page.locator('[data-ps-conflict-row]').count()) === 2 && (await page.locator('[data-ps-conflicts-total="2"]').count()) === 1)
    check(`${L}: a withheld serial draws restricted, with the note`,
      (await page.locator('[data-ps-conflict-row="PD0008800"] [data-ps-serial-restricted]').count()) === 1
      && (await page.locator('[data-ps-serials-note]').count()) === 1
      && (await page.locator('[data-ps-conflict-row="PD0009101"]').innerText()).includes(SERIAL))
    const row = await page.locator('[data-ps-conflict-row="PD0009101"]').innerText()
    check(`${L}: the row text holds both lots and both sales`, ['VS6RP60', 'VS6RP61', '108200012345', '113901000777', '1082'].every((v) => row.includes(v)), row)
    await page.screenshot({ path: `${SHOTS}/slice3-conflicts-${dir}.png`, fullPage: true })
    await page.locator('[data-ps-conflicts-from]').fill('2026-12-08')
    await page.locator('[data-ps-conflicts-to]').fill('2026-12-01')
    const before = gets.filter((g) => g.startsWith('PickSupport/SerialConflicts')).length
    await page.locator('[data-ps-conflicts-show]').click()
    await page.locator('[data-ps-conflicts-reversed]').waitFor({ timeout: 10000 })
    check(`${L}: a reversed window is said and not asked`, gets.filter((g) => g.startsWith('PickSupport/SerialConflicts')).length === before)
    await page.locator('[data-ps-conflicts-to]').fill('2026-12-09')
    await page.locator('[data-ps-conflicts-show]').click()
    await page.locator('[data-ps-conflict-row]').first().waitFor({ timeout: 10000 })
    check(`${L}: the window is sent as from/to`, gets.some((g) => g.startsWith('PickSupport/SerialConflicts') && g.includes('from=2026-12-08') && g.includes('to=2026-12-09')))
    await page.locator('[data-ps-conflict-open="PD0009101"]').click()
    await page.locator('[data-ps-approval="PD0009101"]').waitFor({ timeout: 10000 })
    check(`${L}: a row opens its document on Search`, new URL(page.url()).searchParams.get('key') === 'PD0009101')
    check(`${L}: no page errors (conflicts)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
  {
    // Without the serial grant: the waiver cannot look the sale up and says so; the unit is still offered.
    const { context, page, errors } = await open(dir, { serialGrant: false })
    RESOLVE['APR-88100'].approvalDocuments[0] = { ...COMPLETE, units: COMPLETE.units.map((u) => ({ ...u, serialNumber: '', serialWithheld: u.serialNumber !== '' })) }
    await page.goto(`${BASE}/oms/pick-support?key=APR-88100`)
    await page.locator('[data-ps-repair-open="PD0009101"]').waitFor({ timeout: 20000 })
    await openRepair(page, 'PD0009101', 'waiveSerial')
    check(`${L}: without the serial grant the sale is not looked up, and the dialog says why`,
      (await page.locator('[data-ps-waiver-sales="restricted"]').count()) === 1)
    RESOLVE['APR-88100'].approvalDocuments[0] = COMPLETE
    check(`${L}: no page errors (no serial grant)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
}

for (const dir of ['ltr', 'rtl']) await drive(dir)
await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
