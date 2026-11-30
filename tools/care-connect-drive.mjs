// Bupa Care Connect console drive (ticket 4569; BackOffice spec 4563, doors 4568).
//
// Drives the REAL app in Chromium against a STUB of 4568's doors — they are not on staging yet. The stub answers 4568's
// shapes (`CareConnectSupportModels.cs`), camelCase:
//   GET Auth/Permissions                  → the screen keys the drive grants (`permissions-stub.mjs`)
//   GET CareConnectSupport/List           → { from, to, page, pageSize, total, agingDays, counts, rows[] }
//   GET CareConnectSupport/Case/{no}      → lines, money, documents, documentsUnavailable, guards (+ guards.unavailable)
//   GET/PUT CareConnectSupport/Settings   → { agingDays, defaultAgingDays, min, max, updatedBy, updatedAt, changes[] }
// In LTR and RTL it asserts:
//   1. without the View grant: no leaf, the denied card, no list call;
//   2. with View only: the Care Connect leaf, no settings leaf; the list opens on "needs attention" with the tiles' counts;
//   3. a reason tile narrows the list (reason in the URL and the query);
//   4. the held order's case: the REFUSE finding blocks invoicing, the differing line is highlighted, the links out;
//   5. an order with no findings says so (state `none` WITH a check time = checked, nothing fired); its documents could
//      not be read and say so; findings that could not be read read UNKNOWN, never clear, with no "blocks" badge;
//   5b. code review: a missing order's `English / Arabic` refusal shows the page's half only; a From with no To is checked
//      against today (no list call); the From input's max is today; the Not invoiced tile never says "0 days" before
//      the list answers; a figure known on one side only is marked not compared;
//   6. the settings page: denied without Manage; with it, 31 is refused before any call, 5 is PUT;
//   7. no page errors.
// It saves a screenshot of each state to `tools/.care-connect-shots/`.
//
//   1. run the app:  npx vite --port 5213 --strictPort
//   2. DRIVE_PORT=5213 node tools/care-connect-drive.mjs
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { permissions } from './permissions-stub.mjs'
const require = createRequire('C:/Playground/frontend/package.json')
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5213}`
const SHOTS = 'tools/.care-connect-shots'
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

// ── Fixtures, 4568's shapes ────────────────────────────────────────────────────────────────────
const ROWS = [
  { documentNo: '1006358459', erxOrderNo: 'ERX-220931', memberId: 'BP-6620194', mobile: '•••••••412', storeCode: 'P077', placedAt: '2026-11-28T09:14:00', status: 'HELD', lines: 3, invoiceNo: '', reasons: ['REFUSE_GUARD', 'LINE_DIFFERS'] },
  { documentNo: '1006360112', erxOrderNo: 'ERX-221477', memberId: 'BP-1180032', mobile: '•••••••090', storeCode: 'R014', placedAt: '2026-11-26T14:02:00', status: 'LANDED', lines: 1, invoiceNo: '', reasons: ['NOT_INVOICED'] },
  { documentNo: '1006357001', erxOrderNo: 'ERX-219902', memberId: 'BP-4471209', mobile: '•••••••733', storeCode: 'J031', placedAt: '2026-11-24T11:40:00', status: 'INVOICED', lines: 1, invoiceNo: 'J031-0402-33190', reasons: ['RETURN_IN_PROGRESS'] },
]
const COUNTS = { needsAttention: 3, refuseGuard: 1, lineDiffers: 1, returnInProgress: 1, notInvoiced: 1, all: 212 }
const list = (q) => {
  const reason = q.get('reason')
  const rows = reason ? ROWS.filter((r) => r.reasons.includes(reason)) : ROWS
  return { from: '2026-11-01T00:00:00', to: '2026-11-30T00:00:00', page: 1, pageSize: 50, total: rows.length, agingDays: 3, counts: COUNTS, rows }
}
const figures = (gross, base, ded, patient, insurer) => ({ gross, deductibleBase: base, deductible: ded, patientShare: patient, insurerShare: insurer })
const line = (n, over) => ({
  lineNumber: n, voided: false, outcome: 'unchanged', unresolvedReason: '',
  sentMaterialNumber: '', sentSfdaCode: '', sentText: '', sentQuantity: 1, sentUom: 'PAC',
  dispensedMaterialNumber: '', dispensedNameEn: '', dispensedNameAr: '', dispensedQuantity: 1, dispensedUom: 'PAC', ourSfdaCode: '',
  ...over,
})
const HELD = {
  documentNo: '1006358459', erxOrderNo: 'ERX-220931', bupaReference: 'BCC-778801', approvalNo: 'APR-5521', memberId: 'BP-6620194', mobile: '•••••••412',
  storeCode: 'P077', placedAt: '2026-11-28T09:14:00', status: 'HELD', reasons: ['REFUSE_GUARD', 'LINE_DIFFERS'], agingDays: 3,
  lines: [
    line(1, { sentMaterialNumber: '100200', sentSfdaCode: '0423-118', sentText: 'Rosuvastatin 10 mg', sentQuantity: 1, dispensedMaterialNumber: '100200', dispensedNameEn: 'Rosuvastatin 10 mg 30 tabs', dispensedNameAr: 'روسوفاستاتين ١٠ ملغ ٣٠ قرص', ourSfdaCode: '0423-118' }),
    line(2, { outcome: 'unresolved', unresolvedReason: 'NO_COVERED_PACK', sentSfdaCode: '0711-209', sentText: 'Sitagliptin 100 mg', dispensedQuantity: 0 }),
    line(3, { outcome: 'quantityOnly', sentMaterialNumber: '300400', sentSfdaCode: '1102-447', sentText: 'Vitamin D3 50,000 IU', sentQuantity: 4, dispensedMaterialNumber: '300400', dispensedNameEn: 'Vitamin D3 50,000 IU caps', dispensedNameAr: 'فيتامين د٣ ٥٠٠٠٠ وحدة', dispensedQuantity: 8, ourSfdaCode: '1102-447' }),
  ],
  money: {
    available: true, unavailable: null, moneySource: 'STORED',
    stored: figures(412.6, 391.97, 30, 34.5, 378.1), priced: figures(412.6, null, 30, 34.5, 378.1), engineRefusal: null,
    headerConditions: [{ conditionType: 'FBBD', description: 'Delivery fee', conditionRate: 15, money: 15, isStatistical: false }],
    lines: [],
  },
  documentsUnavailable: null,
  documents: [
    { no: '1006358459', category: 'O', kind: 'ORDER', parentNo: null, documentType: 'BUPA', documentTypeDescription: 'Bupa Care Connect', status: 'B', statusDescription: 'Picked · not invoiced', storeCode: 'P077', entryTime: '2026-11-28T09:14:00', pageKind: 'document', tillInvoiceNo: null },
    { no: '8000771201', category: 'D', kind: 'DELIVERY', parentNo: '1006358459', documentType: 'BUPA', documentTypeDescription: 'Bupa delivery', status: 'C', statusDescription: 'Picked', storeCode: 'P077', entryTime: '2026-11-28T10:02:00', pageKind: 'delivery', tillInvoiceNo: null },
  ],
  guards: {
    state: 'actionNeeded', checkedAt: '2026-11-28T09:20:00', failure: '', blocksInvoicing: true, unavailable: null,
    findings: [
      { lineNumber: 3, lineLive: true, severity: 'WARN', ruleId: 'BRE-QTY-02', heading: 'WARN · BRE-QTY-02', en: 'Vitamin D3 quantity above what was sent', ar: 'كمية فيتامين د٣ أكثر من المرسل', exceptionId: '', decision: { outcome: 'Doctor’s note', outcomeCode: 'NOTE', reasonCode: 'DR', note: 'Doctor asked for 8', user: 'P077-ph01', answeredAt: '2026-11-28T09:25:00' }, blocksInvoicing: false },
      { lineNumber: 2, lineLive: true, severity: 'REFUSE', ruleId: 'BRE-REFILL-07', heading: 'REFUSE · BRE-REFILL-07', en: 'Same E-class refilled within 21 days (Sitagliptin)', ar: 'إعادة صرف نفس الفئة خلال ٢١ يومًا (سيتاغليبتين)', exceptionId: '', decision: null, blocksInvoicing: true },
    ],
  },
}
const LANDED = {
  ...HELD, documentNo: '1006360112', erxOrderNo: 'ERX-221477', memberId: 'BP-1180032', mobile: '•••••••090', storeCode: 'R014', status: 'LANDED', reasons: ['NOT_INVOICED'],
  lines: [line(1, { sentMaterialNumber: '500100', sentText: 'Levothyroxine 50 mcg', dispensedMaterialNumber: '500100', dispensedNameEn: 'Levothyroxine 50 mcg', dispensedNameAr: 'ليفوثيروكسين ٥٠', ourSfdaCode: '0201-330' })],
  // Code review: `none` with a check time stamped is a check that found nothing.
  guards: { state: 'none', checkedAt: '2026-11-26T14:05:00', failure: '', blocksInvoicing: false, findings: [], unavailable: null },
  money: { available: false, unavailable: { code: 'INSURANCE_READ_FAILED', english: 'The order’s money could not be read: timeout', arabic: 'تعذرت قراءة مبالغ الطلب: انتهت المهلة' } },
  documents: [],
  documentsUnavailable: { code: 'DOCUMENTS_READ_FAILED', english: 'The order\'s documents could not be read: timeout', arabic: 'تعذرت قراءة مستندات الطلب: timeout' },
}
// The guard findings could not be read: the server says so, and its blocksInvoicing says nothing.
const UNKNOWN = {
  ...HELD, documentNo: '1006357001', status: 'INVOICED', reasons: ['RETURN_IN_PROGRESS'],
  guards: { state: 'none', checkedAt: null, failure: '', blocksInvoicing: true, findings: [], unavailable: { code: 'GUARDS_READ_FAILED', english: 'The guard findings could not be read: deadlock', arabic: 'تعذرت قراءة نتائج الضوابط: deadlock' } },
}
let settings = { agingDays: 3, defaultAgingDays: 3, min: 1, max: 30, updatedBy: '', updatedAt: null, changes: [] }

const browser = await chromium.launch()

async function open(dir, keys) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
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
    const req = route.request()
    const url = new URL(req.url())
    const p = url.pathname.split('/api/')[1]
    calls.push({ method: req.method(), p, q: url.searchParams, body: req.postData() })
    if (p === 'Auth/Me') return route.fulfill(envelope({ authenticated: true, userId: 'msartawi', currentStoreCode: 'P001' }))
    if (p === 'Auth/Permissions') return route.fulfill(permissions(['DocumentList:03', ...keys]))
    if (p === 'CareConnectSupport/List') {
      // A beat before the answer, so the drive sees the tiles before the list has loaded.
      await new Promise((r) => setTimeout(r, 600))
      return route.fulfill(envelope(list(url.searchParams)))
    }
    if (p === 'CareConnectSupport/Case/1006357001') return route.fulfill(envelope(UNKNOWN))
    if (p === 'CareConnectSupport/Case/1006399999')
      return route.fulfill(envelope(null, { status: 404, success: false, message: 'No Bupa Care Connect order 1006399999. / لا يوجد طلب بوبا كير كونكت 1006399999.' }))
    if (p === 'CareConnectSupport/Case/1006358459') return route.fulfill(envelope(HELD))
    if (p === 'CareConnectSupport/Case/1006360112') return route.fulfill(envelope(LANDED))
    if (p === 'CareConnectSupport/Settings') {
      if (req.method() === 'PUT') {
        const { agingDays } = JSON.parse(req.postData() || '{}')
        settings = { ...settings, agingDays, updatedBy: 'msartawi', updatedAt: '2026-11-30T12:00:00', changes: [{ key: 'AgingDays', oldValue: settings.agingDays, newValue: agingDays, changedBy: 'msartawi', changedAt: '2026-11-30T12:00:00' }, ...settings.changes] }
      }
      return route.fulfill(envelope(settings))
    }
    return route.fulfill(envelope([]))
  })
  return { context, page, errors, calls }
}

const navLinks = (page) => page.locator('nav a[href^="/insurance/"]').evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute('href')))])
const settle = (page) => page.waitForTimeout(500)

for (const dir of ['ltr', 'rtl']) {
  console.log(`\n── ${dir.toUpperCase()} ──`)

  // 1. no View
  {
    const { context, page, errors, calls } = await open(dir, [])
    await page.goto(`${BASE}/insurance/care-connect`)
    await page.waitForLoadState('networkidle')
    check(`${dir} 1 denied: no leaf`, !(await navLinks(page)).includes('/insurance/care-connect'))
    check(`${dir} 1 denied: no list call`, !calls.some((c) => c.p === 'CareConnectSupport/List'))
    check(`${dir} 1 denied: no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  const { context, page, errors, calls } = await open(dir, ['CareConnectSupport:03'])
  // 2. the list
  await page.goto(`${BASE}/insurance/care-connect`)
  await page.locator('[data-tile="NOT_INVOICED"]').waitFor({ timeout: 15000 })
  const early = await page.locator('[data-tile="NOT_INVOICED"]').innerText()
  const loadedEarly = (await page.locator('[data-testid="care-connect-row"]').count()) > 0
  check(`${dir} 5b Not invoiced tile before the list answers: no "0 days"`, loadedEarly || !/\b0\b|٠/.test(early), early)
  await page.locator('[data-testid="care-connect-row"]').first().waitFor({ timeout: 15000 })
  await settle(page)
  const links = await navLinks(page)
  check(`${dir} 2 View: the leaf, not the settings leaf`, links.includes('/insurance/care-connect') && !links.includes('/insurance/care-connect/settings'), links.join(','))
  const first = calls.find((c) => c.p === 'CareConnectSupport/List')
  check(`${dir} 2 opens on attention`, first?.q.get('view') === 'attention' && !first?.q.has('reason'), first?.q.toString())
  const tiles = await page.locator('[data-testid="care-connect-tile"]').evaluateAll((els) => els.map((e) => [e.getAttribute('data-tile'), e.getAttribute('aria-pressed'), e.innerText.split('\n')[0]]))
  check(`${dir} 2 tiles with counts, attention on`, JSON.stringify(tiles.map((t) => t[2])) === JSON.stringify(['3', '1', '1', '1', '1', '212']) && tiles[0][1] === 'true', JSON.stringify(tiles))
  check(`${dir} 2 three rows`, (await page.locator('[data-testid="care-connect-row"]').count()) === 3)
  check(`${dir} 2 no settings link without Manage`, (await page.locator('[data-testid="care-connect-settings-link"]').count()) === 0)
  await page.screenshot({ path: `${SHOTS}/${dir}-list.png`, fullPage: true })

  // 3. a reason tile
  await page.locator('[data-tile="REFUSE_GUARD"]').click()
  await page.waitForURL(/reason=REFUSE_GUARD/)
  // The stub answers the list a beat late: wait for the narrowed answer, not a fixed pause.
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="care-connect-row"]').length === 1, null, { timeout: 5000 }).catch(() => {})
  const narrowed = calls.filter((c) => c.p === 'CareConnectSupport/List').at(-1)
  check(`${dir} 3 reason tile narrows`, narrowed?.q.get('reason') === 'REFUSE_GUARD' && (await page.locator('[data-testid="care-connect-row"]').count()) === 1, narrowed?.q.toString())

  // 4. the held order
  await page.locator('[data-testid="care-connect-row-order"]').first().click()
  await page.locator('[data-testid="care-connect-case"]').waitFor({ timeout: 10000 })
  await settle(page)
  const findings = await page.locator('[data-testid="care-connect-finding"]').evaluateAll((els) => els.map((e) => [e.getAttribute('data-severity'), e.getAttribute('data-blocks')]))
  check(`${dir} 4 REFUSE finding first, blocking`, findings[0]?.[0] === 'REFUSE' && findings[0]?.[1] === 'true', JSON.stringify(findings))
  const differs = await page.locator('[data-testid="care-connect-line"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-differs')))
  check(`${dir} 4 differing lines highlighted`, JSON.stringify(differs) === JSON.stringify(['false', 'true', 'true']), differs.join(','))
  const hrefs = await page.locator('[data-testid="care-connect-case-links"] a').evaluateAll((els) => els.map((e) => e.getAttribute('href')))
  check(`${dir} 4 links out`, hrefs.join(' ') === '/oms/document/1006358459 /oms/bupa-line-outcomes?from=2026-11-28&to=2026-11-28&store=P077 /oms/document/1006358459#doc-family', hrefs.join(' '))
  const money = await page.locator('[data-testid="care-connect-money-row"]').evaluateAll((els) => els.map((e) => [e.getAttribute('data-figure'), e.getAttribute('data-compared')]))
  check(`${dir} 5b a figure priced on one side only: not compared`, JSON.stringify(money.filter((m) => m[1] === 'false').map((m) => m[0])) === '["deductibleBase"]' && (await page.locator('[data-testid="care-connect-money-not-compared"]').count()) === 1, JSON.stringify(money))
  const header = await page.locator('[data-testid="care-connect-case-header"]').innerText()
  check(`${dir} 4 masked mobile, no more`, header.includes('•••••••412') && !/05\d{8}/.test(header))
  await page.screenshot({ path: `${SHOTS}/${dir}-case-held.png`, fullPage: true })

  // 5. an order with no findings
  await page.goto(`${BASE}/insurance/care-connect/1006360112`)
  await page.locator('[data-testid="care-connect-guards-empty"]').waitFor({ timeout: 10000 })
  check(`${dir} 5 empty findings say so (state none, checked)`, (await page.locator('[data-testid="care-connect-guards-empty"]').getAttribute('data-why')) === 'noFindings')
  check(`${dir} 5 documents could not be read: said so`, (await page.locator('[data-testid="care-connect-documents-unavailable"]').getAttribute('data-code')) === 'DOCUMENTS_READ_FAILED')
  await page.screenshot({ path: `${SHOTS}/${dir}-case-landed.png`, fullPage: true })

  // 5. findings that could not be read
  await page.goto(`${BASE}/insurance/care-connect/1006357001`)
  await page.locator('[data-testid="care-connect-guards-unknown"]').waitFor({ timeout: 10000 })
  const guardsText = await page.locator('[data-testid="care-connect-guards"]').innerText()
  const blocksWord = (await page.evaluate(() => document.documentElement.lang)).startsWith('ar') ? 'يمنع الفوترة' : 'Blocks invoicing'
  check(`${dir} 5 findings unreadable: unknown, no blocks badge, no "no findings"`, (await page.locator('[data-testid="care-connect-guards-empty"]').count()) === 0 && !guardsText.includes(blocksWord), guardsText)
  await page.screenshot({ path: `${SHOTS}/${dir}-case-guards-unknown.png`, fullPage: true })

  // 5b. a missing order: the page's half of `English / Arabic`
  await page.goto(`${BASE}/insurance/care-connect/1006399999`)
  await page.locator('[role="alert"]').first().waitFor({ timeout: 10000 })
  const missing = await page.locator('[role="alert"]').first().innerText()
  const [mine, other] = (await page.evaluate(() => document.documentElement.lang)).startsWith('ar') ? ['لا يوجد طلب', 'No Bupa Care Connect order'] : ['No Bupa Care Connect order', 'لا يوجد طلب']
  check(`${dir} 5b refusal sentence in the page's language only`, missing.includes(mine) && !missing.includes(other) && !missing.includes(' / '), missing)

  // 5b. a From with no To is checked against today
  const listCalls = calls.filter((c) => c.p === 'CareConnectSupport/List').length
  await page.goto(`${BASE}/insurance/care-connect?from=2099-01-01`)
  await page.locator('[data-testid="care-connect-filters"]').waitFor({ timeout: 10000 })
  await settle(page)
  const today = await page.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })
  check(`${dir} 5b From past today with no To: not asked`, calls.filter((c) => c.p === 'CareConnectSupport/List').length === listCalls)
  check(`${dir} 5b From input's max is today when To is blank`, (await page.locator('[data-testid="care-connect-from"]').getAttribute('max')) === today)
  await page.screenshot({ path: `${SHOTS}/${dir}-list-from-only.png`, fullPage: true })

  // 6a. settings without Manage
  await page.goto(`${BASE}/insurance/care-connect/settings`)
  await page.waitForLoadState('networkidle')
  check(`${dir} 6 settings denied without Manage`, !calls.some((c) => c.p === 'CareConnectSupport/Settings') && (await page.locator('[data-testid="care-connect-aging-days"]').count()) === 0)
  check(`${dir} 7 no page errors`, errors.length === 0, errors.join(' | '))
  await context.close()

  // 6b. the manager
  {
    const { context, page, errors, calls } = await open(dir, ['CareConnectSupport:03', 'CareConnectSupport:01'])
    await page.goto(`${BASE}/insurance/care-connect/settings`)
    const field = page.locator('[data-testid="care-connect-aging-days"]')
    await field.waitFor({ timeout: 10000 })
    check(`${dir} 6 Manage: the settings leaf`, (await navLinks(page)).includes('/insurance/care-connect/settings'))
    await field.fill('31')
    // The save is aria-disabled (it stays focusable and guards its own click): force the click a user could still make.
    await page.locator('[data-testid="care-connect-settings-save"]').click({ force: true })
    await settle(page)
    check(`${dir} 6 31 refused before any call`, !calls.some((c) => c.method === 'PUT'))
    await field.fill('5')
    await page.locator('[data-testid="care-connect-settings-save"]').click()
    await settle(page)
    const put = calls.find((c) => c.method === 'PUT')
    check(`${dir} 6 5 is PUT`, put?.p === 'CareConnectSupport/Settings' && put?.body === '{"agingDays":5}', put?.body)
    await page.screenshot({ path: `${SHOTS}/${dir}-settings.png`, fullPage: true })
    check(`${dir} 7 manager: no page errors`, errors.length === 0, errors.join(' | '))
    settings = { ...settings, agingDays: 3, changes: [] }
    await context.close()
  }
}

await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
