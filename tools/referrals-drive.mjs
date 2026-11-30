// Tawuniya referrals console drive (ticket 4567; BackOffice spec 4563, doors 4564–4566).
//
// Drives the REAL app in Chromium against a STUB of the InsuranceReferralSupport doors — they are not on staging yet. The
// stub answers their shapes (`WaseelSupportCaseModels.cs`, `WaseelSupportService*.cs`), camelCase, a store read's `state`
// as the enum's NUMBER (SIS.Api has no string-enum converter):
//   GET  Auth/Permissions                          → the screen keys the drive grants (`permissions-stub.mjs`)
//   GET  InsuranceReferralSupport/List             → { from, to, page, pageSize, total, counts, rows[] }
//   GET  InsuranceReferralSupport/Case/{episode}   → header, episode, timeline, invoices (allowedAction per invoice)
//   POST InsuranceReferralSupport/Invoices/{trx}/GiveBack, /Attempts/{id}/Settle
// In LTR and RTL it asserts:
//   1. without the View grant: no leaf, the denied card, no list call;
//   2. with View: the leaf; the list opens on "needs attention" with the tiles' counts and HQ's invoice state;
//   3. a reason tile narrows the list (reason in the URL and the query);
//   4. the four prototype states, each from the server's allowedAction: GiveBack, ReturnInstead (disabled, "completed"),
//      Settle, StoreUnreachable ("read the store again" reads the case again); View only → act buttons disabled with
//      "needs the Act grant"; the invoice number is plain text to copy (no OMS page opens a till invoice — code review);
//      a failed Tawuniya read still shows the rest; a refused list read shows the page's half of `English · Arabic`;
//   5. with Act: Give back refuses to send without a reason, then POSTs { reason, reference } and shows GIVEN_BACK; the case
//      is read again and the timeline carries the support act;
//   6. a refused give-back shows the server's sentence (in the page's language) and its code;
//   7. Settle POSTs { verdict, reason, reference } and shows the result; a "took it" answered ACT_IN_PROGRESS (another act
//      holds the invoice) reads as settled, with the give-back not done (code review);
//   8. no page errors.
// It saves a screenshot of each state to `tools/.referrals-shots/`.
//
//   1. run the app:  npx vite --port 5214 --strictPort
//   2. DRIVE_PORT=5214 node tools/referrals-drive.mjs
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { permissions } from './permissions-stub.mjs'
const require = createRequire('C:/Playground/frontend/package.json')
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5214}`
const SHOTS = 'tools/.referrals-shots'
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

// ── Fixtures, 4565's shapes ────────────────────────────────────────────────────────────────────
const med = (serviceId, itemNumber, dispensed, pending, cancelled = 0) => ({ serviceId, itemNumber, dispensed, pending, cancelled, outstanding: Math.max(0, dispensed - cancelled) })
const ROWS = [
  { episodeNumber: 'REF-7741', memberId: 'TW-30918842', storeCode: 'P077', trxNumber: 'P077-0412-88231', hqInvoiceState: 'NOT_AT_HQ', status: 'PENDING', handedOverAt: '2026-11-30T09:12:00', lastActivityAt: '2026-11-30T09:14:00', ageMinutes: 125, reasons: ['UNANSWERED', 'HELD_ON_UNFINISHED'], medications: [med('1', '100200', 0, 60), med('3', '100300', 0, 30)] },
  { episodeNumber: 'REF-7738', memberId: 'TW-11873004', storeCode: 'R014', trxNumber: 'R014-0408-12077', hqInvoiceState: 'COMPLETED', status: 'HELD', handedOverAt: '2026-11-29T18:40:00', lastActivityAt: '2026-11-29T18:40:00', ageMinutes: 1500, reasons: ['CANCEL_FAILED'], medications: [med('2', '100400', 30, 0)] },
  { episodeNumber: 'REF-7739', memberId: 'TW-55120931', storeCode: 'J031', trxNumber: 'J031-0399-55120', hqInvoiceState: 'NOT_AT_HQ', status: 'PENDING', handedOverAt: '2026-11-27T21:03:00', lastActivityAt: '2026-11-27T21:07:00', ageMinutes: 4400, reasons: ['UNJUDGED'], medications: [med('4', '100500', 0, 2)] },
  { episodeNumber: 'REF-7740', memberId: 'TW-80211457', storeCode: 'D102', trxNumber: 'D102-0101-00418', hqInvoiceState: 'NOT_AT_HQ', status: 'HELD', handedOverAt: '2026-11-30T06:20:00', lastActivityAt: '2026-11-30T06:31:00', ageMinutes: 300, reasons: ['CANCEL_FAILED'], medications: [med('1', '100600', 28, 0)] },
]
const COUNTS = { all: 57, needsAttention: 4, unanswered: 1, heldOnUnfinished: 1, unjudged: 1, cancelFailed: 2 }
const list = (q) => {
  const reason = q.get('reason')
  const rows = reason ? ROWS.filter((r) => r.reasons.includes(reason)) : ROWS
  return { from: '2026-11-01T00:00:00', to: '2026-11-30T00:00:00', page: 1, pageSize: 50, total: rows.length, counts: COUNTS, rows }
}

const STATE = { Completed: 0, OpenOnTill: 1, NeverCompleted: 2, Unreachable: 3, NotInFleet: 4 }
const row = (over) => ({
  at: '2026-11-30T09:12:00', completedAt: null, dispenseId: '', attemptId: '01JD4Q', action: 'DISPENSE', status: 'PENDING', serviceId: '1', itemNumber: '100200', quantity: 60,
  storeCode: 'P077', staffId: '40211', failureReason: '', guardCheckId: '', guardDecisionId: '', isGuardUnchecked: false, eligibilityId: '9048b81e', trxNumber: 'P077-0412-88231',
  refundTrxNumber: '', isSupportAct: false, actedBy: '', actReason: '', actReference: '', ...over,
})
const liveMed = (serviceId, description, approved, remaining, ours, elsewhere, outstanding) => ({ serviceId, sbsCode: 'SBS-' + serviceId, description, status: 'APPROVED', requested: approved, approved, remaining, dispensedByUs: ours, dispensedElsewhere: elsewhere, ourRecordsOutstanding: outstanding, breakdown: [] })
const invoice = (over) => ({
  trxNumber: 'P077-0412-88231', storeCode: 'P077', status: 'PENDING', hqInvoiceState: 'NOT_AT_HQ', amount: null, patientShare: null, creditNotes: [],
  medications: [med('1', '100200', 0, 60), med('3', '100300', 0, 30)], storeRead: null, storeState: '', pendingAttempts: [], allowedAction: 'Nothing', allowedActionMessage: '', ...over,
})
const sread = (store, trx, state, source = 'NewPos', storeStatus = '') => ({ storeCode: store, trxNumber: trx, state: STATE[state], source, storeStatus })

let givenBack = false
const CASES = {
  'REF-7741': () => ({
    episodeNumber: 'REF-7741', memberId: 'TW-30918842', policyNumber: 'POL-GOLD-B', eligibilityIds: ['9048b81e'], storeCodes: ['P077'], status: givenBack ? 'GIVEN_BACK' : 'PENDING',
    episode: { isRead: true, readError: '', status: 'APPROVED', providerName: 'DMSCO', medications: [liveMed('1', 'Metformin 500 mg tab', 60, 0, 60, 0, 0), liveMed('3', 'Atorvastatin 20 mg tab', 30, 0, 30, 0, 0)], rejected: [] },
    timeline: [
      row({ dispenseId: 'D1' }),
      row({ dispenseId: 'D2', serviceId: '3', itemNumber: '100300', quantity: 30 }),
      ...(givenBack ? [row({ dispenseId: 'D3', at: '2026-11-30T10:43:00', action: 'CANCEL', status: 'SENT', isSupportAct: true, actedBy: 'msartawi', actReason: 'VOIDED_NO_ANSWER', actReference: 'INC-20411', staffId: '' })] : []),
    ],
    invoices: [
      invoice({
        storeRead: sread('P077', 'P077-0412-88231', 'NeverCompleted', 'NewPos', 'VOIDED'), storeState: 'NeverCompleted',
        status: givenBack ? 'GIVEN_BACK' : 'PENDING',
        pendingAttempts: givenBack ? [] : [{ attemptId: '01JD4Q', action: 'DISPENSE', at: '2026-11-30T09:12:00', callOver: true, unjudged: false, quantity: 90 }],
        allowedAction: givenBack ? 'Nothing' : 'GiveBack',
        allowedActionMessage: 'Invoice P077-0412-88231 never completed at store P077: its hand-over can be given back to Tawuniya. · لم تكتمل الفاتورة',
      }),
    ],
  }),
  'REF-7738': () => ({
    episodeNumber: 'REF-7738', memberId: 'TW-11873004', policyNumber: 'POL-SILVER-C', eligibilityIds: ['1c0e77aa'], storeCodes: ['R014'], status: 'HELD',
    episode: { isRead: true, readError: '', status: 'APPROVED', providerName: 'DMSCO', medications: [liveMed('2', 'Amlodipine 5 mg tab', 30, 0, 30, 0, 30)], rejected: [{ serviceId: '9', description: 'Vitamin D3', requested: 4, rejectionReason: 'Not covered' }] },
    timeline: [row({ trxNumber: 'R014-0408-12077', storeCode: 'R014', status: 'SENT', serviceId: '2', itemNumber: '100400', quantity: 30, guardCheckId: 'GC-88412' })],
    invoices: [invoice({ trxNumber: 'R014-0408-12077', storeCode: 'R014', status: 'HELD', hqInvoiceState: 'COMPLETED', amount: 96, patientShare: 9.6, medications: [med('2', '100400', 30, 0)], storeRead: sread('R014', 'R014-0408-12077', 'Completed', 'NewPos', 'COMPLETED'), storeState: 'Completed', allowedAction: 'ReturnInstead' })],
  }),
  'REF-7739': () => ({
    episodeNumber: 'REF-7739', memberId: 'TW-55120931', policyNumber: '', eligibilityIds: ['77a1b0c2'], storeCodes: ['J031'], status: 'PENDING',
    episode: { isRead: false, readError: 'Tawuniya could not be read: timeout · تعذّرت قراءة التعاونية: انتهت المهلة', status: '', providerName: '', medications: [], rejected: [] },
    timeline: [row({ trxNumber: 'J031-0399-55120', storeCode: 'J031', serviceId: '4', itemNumber: '100500', quantity: 2, attemptId: '01JD7K', failureReason: 'UNJUDGED: another pharmacy also dispensed' })],
    invoices: [invoice({ trxNumber: 'J031-0399-55120', storeCode: 'J031', medications: [med('4', '100500', 0, 2)], storeRead: sread('J031', 'J031-0399-55120', 'NeverCompleted', '', ''), storeState: 'NeverCompleted', pendingAttempts: [{ attemptId: '01JD7K', action: 'DISPENSE', at: '2026-11-27T21:03:00', callOver: true, unjudged: true, quantity: 2 }], allowedAction: 'Settle' })],
  }),
  'REF-7740': () => ({
    episodeNumber: 'REF-7740', memberId: 'TW-80211457', policyNumber: 'POL-SILVER-B', eligibilityIds: ['e3d9c4b8'], storeCodes: ['D102'], status: 'HELD',
    episode: { isRead: true, readError: '', status: 'APPROVED', providerName: 'DMSCO', medications: [liveMed('1', 'Omeprazole 20 mg cap', 28, 0, 28, 0, 28)], rejected: [] },
    timeline: [row({ trxNumber: 'D102-0101-00418', storeCode: 'D102', status: 'SENT', quantity: 28 }), row({ trxNumber: 'D102-0101-00418', storeCode: 'D102', action: 'CANCEL', status: 'FAILED', quantity: 28, failureReason: 'Tawuniya 503' })],
    invoices: [invoice({ trxNumber: 'D102-0101-00418', storeCode: 'D102', status: 'HELD', medications: [med('1', '100600', 28, 0)], storeRead: sread('D102', 'D102-0101-00418', 'Unreachable', '', ''), storeState: 'Unreachable', allowedAction: 'StoreUnreachable' })],
  }),
}
// REF-7742: unjudged, settled "took it" while another act holds the invoice: ACT_IN_PROGRESS, no give-back.
CASES['REF-7742'] = () => ({
  ...CASES['REF-7739'](), episodeNumber: 'REF-7742',
  invoices: [invoice({ trxNumber: 'J031-0399-55121', storeCode: 'J031', medications: [med('4', '100500', 0, 2)], storeRead: sread('J031', 'J031-0399-55121', 'NeverCompleted', '', ''), storeState: 'NeverCompleted', pendingAttempts: [{ attemptId: '01JD9Z', action: 'DISPENSE', at: '2026-11-27T21:03:00', callOver: true, unjudged: true, quantity: 2 }], allowedAction: 'Settle' })],
})
// REF-7999: offered GiveBack, but the act's own store read finds it completed: the door refuses.
CASES['REF-7999'] = () => ({ ...CASES['REF-7741'](), episodeNumber: 'REF-7999', invoices: [invoice({ trxNumber: 'P077-9999', storeRead: sread('P077', 'P077-9999', 'NeverCompleted'), storeState: 'NeverCompleted', allowedAction: 'GiveBack' })] })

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
    const p = decodeURIComponent(url.pathname.split('/api/')[1])
    calls.push({ method: req.method(), p, q: url.searchParams, body: req.postData() })
    if (p === 'Auth/Me') return route.fulfill(envelope({ authenticated: true, userId: 'msartawi', currentStoreCode: 'P001' }))
    if (p === 'Auth/Permissions') return route.fulfill(permissions(['DocumentList:03', ...keys]))
    if (p === 'InsuranceReferralSupport/List' && url.searchParams.get('search') === 'BOOM')
      return route.fulfill(envelope(null, { status: 400, success: false, message: 'The date range is longer than 92 days. · نطاق التاريخ أطول من 92 يومًا.', errors: [{ errorCode: 'REFERRAL_QUERY_INVALID', internalErrorCode: '', errorMessage: 'x' }] }))
    if (p === 'InsuranceReferralSupport/List') return route.fulfill(envelope(list(url.searchParams)))
    if (p === 'InsuranceReferralSupport/Attempts/01JD9Z/Settle')
      return route.fulfill(envelope({
        attemptId: '01JD9Z', trxNumber: 'J031-0399-55121', verdict: 'TOOK', outcome: 'ACT_IN_PROGRESS',
        message: 'Invoice J031-0399-55121 is being acted on by someone else right now. Open the case again in a moment to see the result. · الفاتورة J031-0399-55121 قيد المعالجة من مستخدم آخر الآن.',
        storeReads: [], giveBack: null,
      }))
    const c = /^InsuranceReferralSupport\/Case\/(.+)$/.exec(p)
    if (c && CASES[c[1]]) return route.fulfill(envelope(CASES[c[1]]()))
    if (p === 'InsuranceReferralSupport/Invoices/P077-0412-88231/GiveBack') {
      givenBack = true
      return route.fulfill(envelope({
        trxNumber: 'P077-0412-88231', outcome: 'GIVEN_BACK',
        message: 'Invoice P077-0412-88231 was given back to Tawuniya. · أُعيدت الفاتورة P077-0412-88231 إلى التعاونية.',
        storeReads: [sread('P077', 'P077-0412-88231', 'NeverCompleted', 'NewPos', 'VOIDED')],
        givenBack: [{ episodeNumber: 'REF-7741', serviceId: '1', itemNumber: '100200', quantity: 60, reason: '' }, { episodeNumber: 'REF-7741', serviceId: '3', itemNumber: '100300', quantity: 30, reason: '' }],
        neverReached: [], unresolved: [],
      }))
    }
    if (p === 'InsuranceReferralSupport/Invoices/P077-9999/GiveBack')
      return route.fulfill(envelope(null, {
        status: 400, success: false,
        message: 'Invoice P077-9999 completed at store P077: return the invoice at the store. · اكتملت الفاتورة P077-9999 في الفرع P077: أرجِع الفاتورة في الفرع.',
        errors: [{ errorCode: 'COMPLETED_RETURN_IT', internalErrorCode: '', errorMessage: 'Invoice P077-9999 completed' }],
      }))
    if (p === 'InsuranceReferralSupport/Attempts/01JD7K/Settle')
      return route.fulfill(envelope({
        attemptId: '01JD7K', trxNumber: 'J031-0399-55120', verdict: 'NEVER_REACHED', outcome: 'NEVER_REACHED',
        message: "Invoice J031-0399-55120's hand-over never reached Tawuniya: nothing needed giving back. · لم يصل تسليم الفاتورة",
        storeReads: [], giveBack: null,
      }))
    return route.fulfill(envelope([]))
  })
  return { context, page, errors, calls }
}

const navLinks = (page) => page.locator('nav a[href^="/insurance/"]').evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute('href')))])
const settle = (page) => page.waitForTimeout(500)
const banners = (page) => page.locator('[data-testid="referral-banner"]').evaluateAll((els) => els.map((e) => {
  const b = e.querySelector('[data-testid="referral-banner-button"]')
  return [e.getAttribute('data-action'), b?.getAttribute('data-kind') ?? null, b ? b.getAttribute('aria-disabled') === 'true' || b.disabled : null, e.querySelector('[data-testid="referral-banner-why"]')?.textContent ?? '']
}))
const openCase = async (page, episode) => {
  await page.goto(`${BASE}/insurance/referrals/${episode}`)
  await page.locator('[data-testid="referral-case"]').waitFor({ timeout: 15000 })
  await settle(page)
}

for (const dir of ['ltr', 'rtl']) {
  console.log(`\n── ${dir.toUpperCase()} ──`)
  givenBack = false

  // 1. no View
  {
    const { context, page, errors, calls } = await open(dir, [])
    await page.goto(`${BASE}/insurance/referrals`)
    await page.waitForLoadState('networkidle')
    check(`${dir} 1 denied: no leaf`, !(await navLinks(page)).includes('/insurance/referrals'))
    check(`${dir} 1 denied: no list call`, !calls.some((c) => c.p === 'InsuranceReferralSupport/List'))
    check(`${dir} 1 denied: no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 2–4. View only
  {
    const { context, page, errors, calls } = await open(dir, ['InsuranceReferralSupport:03'])
    await page.goto(`${BASE}/insurance/referrals`)
    await page.locator('[data-testid="referrals-row"]').first().waitFor({ timeout: 15000 })
    await settle(page)
    check(`${dir} 2 View: the leaf`, (await navLinks(page)).includes('/insurance/referrals'))
    const first = calls.find((c) => c.p === 'InsuranceReferralSupport/List')
    check(`${dir} 2 opens on attention`, first?.q.get('view') === 'attention' && !first?.q.has('reason'), first?.q.toString())
    const tiles = await page.locator('[data-testid="referrals-tile"]').evaluateAll((els) => els.map((e) => [e.getAttribute('data-tile'), e.getAttribute('aria-pressed'), e.innerText.split('\n')[0]]))
    check(`${dir} 2 tiles with counts, attention on`, JSON.stringify(tiles.map((t) => t[2])) === JSON.stringify(['4', '1', '1', '1', '2', '57']) && tiles[0][1] === 'true', JSON.stringify(tiles))
    check(`${dir} 2 four rows`, (await page.locator('[data-testid="referrals-row"]').count()) === 4)
    await page.screenshot({ path: `${SHOTS}/${dir}-list.png`, fullPage: true })

    await page.locator('[data-tile="UNJUDGED"]').click()
    await page.waitForURL(/reason=UNJUDGED/)
    await settle(page)
    const narrowed = calls.filter((c) => c.p === 'InsuranceReferralSupport/List').at(-1)
    check(`${dir} 3 reason tile narrows`, narrowed?.q.get('reason') === 'UNJUDGED' && (await page.locator('[data-testid="referrals-row"]').count()) === 1, narrowed?.q.toString())

    // the four prototype states
    await page.locator('[data-testid="referrals-row-episode"]').first().click()
    await page.locator('[data-testid="referral-case"]').waitFor({ timeout: 10000 })
    await settle(page)
    let b = await banners(page)
    check(`${dir} 4 unjudged → Settle, disabled without Act`, b.length === 1 && b[0][0] === 'Settle' && b[0][1] === 'settle' && b[0][2] === true && b[0][3] !== '', JSON.stringify(b))
    check(`${dir} 4 a failed Tawuniya read still shows the timeline and invoices`, (await page.locator('[data-testid="referral-live"] [role="alert"], [data-testid="referral-live"] .bg-danger-050').count()) >= 1 && (await page.locator('[data-testid="referral-timeline-row"]').count()) === 1 && (await page.locator('[data-testid="referral-invoice"]').count()) === 1)
    await page.screenshot({ path: `${SHOTS}/${dir}-case-unjudged.png`, fullPage: true })

    await openCase(page, 'REF-7741')
    b = await banners(page)
    check(`${dir} 4 voided → GiveBack, disabled without Act`, b[0]?.[0] === 'GiveBack' && b[0][2] === true && b[0][3] !== '', JSON.stringify(b))
    check(`${dir} 4 invoice number is plain text, no OMS link`, (await page.locator('[data-testid="referral-invoice-family"]').count()) === 0 && (await page.locator('[data-testid="referral-invoice-number"]').first().innerText()).includes('P077-0412-88231'))
    check(`${dir} 4 store read shown live`, (await page.locator('[data-testid="referral-invoice"]').first().getAttribute('data-store-state')) === 'NeverCompleted')
    await page.screenshot({ path: `${SHOTS}/${dir}-case-giveback.png`, fullPage: true })

    await openCase(page, 'REF-7738')
    b = await banners(page)
    check(`${dir} 4 completed → ReturnInstead, give back disabled`, b[0]?.[0] === 'ReturnInstead' && b[0][1] === 'giveBack' && b[0][2] === true, JSON.stringify(b))
    await page.screenshot({ path: `${SHOTS}/${dir}-case-completed.png`, fullPage: true })

    await openCase(page, 'REF-7740')
    b = await banners(page)
    check(`${dir} 4 unreachable → read again, pressable with View`, b[0]?.[0] === 'StoreUnreachable' && b[0][1] === 'readAgain' && b[0][2] === false, JSON.stringify(b))
    const before = calls.filter((c) => c.p === 'InsuranceReferralSupport/Case/REF-7740').length
    await page.locator('[data-testid="referral-banner-button"][data-kind="readAgain"]').click()
    await settle(page)
    check(`${dir} 4 read again reads the case again`, calls.filter((c) => c.p === 'InsuranceReferralSupport/Case/REF-7740').length === before + 1)
    await page.screenshot({ path: `${SHOTS}/${dir}-case-unreachable.png`, fullPage: true })
    // a refused list read: the page's half of `English · Arabic`
    await page.goto(`${BASE}/insurance/referrals?q=BOOM`)
    await page.locator('[role="alert"]').first().waitFor({ timeout: 10000 })
    const listRefusal = await page.locator('[role="alert"]').first().innerText()
    const [lMine, lOther] = (await page.evaluate(() => document.documentElement.lang)).startsWith('ar') ? ['نطاق التاريخ', 'The date range'] : ['The date range', 'نطاق التاريخ']
    check(`${dir} 4 list refusal in the page's language only`, listRefusal.includes(lMine) && !listRefusal.includes(lOther), listRefusal)
    check(`${dir} 8 View: no POST, no page errors`, !calls.some((c) => c.method === 'POST') && errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 5–7. Act
  {
    const { context, page, errors, calls } = await open(dir, ['InsuranceReferralSupport:03', 'InsuranceReferralSupport:06'])
    await openCase(page, 'REF-7741')
    const button = page.locator('[data-testid="referral-banner-button"][data-kind="giveBack"]')
    check(`${dir} 5 Act: give back pressable`, (await button.getAttribute('data-enabled')) === 'true')
    await button.click()
    const dlg = page.locator('[data-testid="referral-give-back-dialog"]')
    await dlg.waitFor({ timeout: 5000 })
    check(`${dir} 5 dialog: the store read and the lines`, (await dlg.locator('[data-testid="referral-act-store-read"]').getAttribute('data-state')) === 'NeverCompleted' && (await dlg.locator('[data-testid="referral-act-line"]').count()) === 2)
    await page.screenshot({ path: `${SHOTS}/${dir}-give-back-dialog.png` })
    await page.locator('[data-testid="referral-act-send"]').click({ force: true })
    await settle(page)
    check(`${dir} 5 no reason → nothing sent`, !calls.some((c) => c.method === 'POST'))
    await page.locator('[data-testid="referral-act-reason"]').selectOption('VOIDED_NO_ANSWER')
    await page.locator('[data-testid="referral-act-reference"]').fill('INC-20411')
    await page.locator('[data-testid="referral-act-send"]').click()
    await page.locator('[data-testid="referral-act-result"]').waitFor({ timeout: 5000 })
    const post = calls.find((c) => c.method === 'POST')
    check(`${dir} 5 POST { reason, reference }, no actor`, post?.p === 'InsuranceReferralSupport/Invoices/P077-0412-88231/GiveBack' && post?.body === '{"reason":"VOIDED_NO_ANSWER","reference":"INC-20411"}', post?.body)
    check(`${dir} 5 result: given back`, (await page.locator('[data-testid="referral-act-result"]').getAttribute('data-outcome')) === 'GIVEN_BACK')
    await page.screenshot({ path: `${SHOTS}/${dir}-give-back-result.png` })
    const closeLook = await page.locator('[data-testid="referral-act-close"]').evaluate((e) => ({ disabled: e.disabled, aria: e.getAttribute('aria-disabled'), opacity: getComputedStyle(e).opacity }))
    check(`${dir} 5 Close is pressable`, !closeLook.disabled && closeLook.aria !== 'true' && closeLook.opacity === '1', JSON.stringify(closeLook))
    await page.locator('[data-testid="referral-act-close"]').click()
    await page.locator('[data-testid="referral-timeline-act"]').waitFor({ timeout: 5000 })
    const b = await banners(page)
    check(`${dir} 5 case read again: support act on the timeline, nothing to do`, (await page.locator('[data-testid="referral-timeline-row"][data-support="true"]').count()) === 1 && b[0]?.[0] === 'Nothing', JSON.stringify(b))
    await page.screenshot({ path: `${SHOTS}/${dir}-case-given-back.png`, fullPage: true })

    // 6. a refused give-back
    await openCase(page, 'REF-7999')
    await page.locator('[data-testid="referral-banner-button"][data-kind="giveBack"]').click()
    await page.locator('[data-testid="referral-act-reason"]').selectOption('TILL_HUNG')
    await page.locator('[data-testid="referral-act-send"]').click()
    await page.locator('[data-testid="referral-act-refusal-code"]').waitFor({ timeout: 5000 })
    const refusal = await page.locator('[data-testid="referral-give-back-dialog"]').innerText()
    // The page's language half of `English · Arabic` — never both. (The drive's RTL pass keeps the app's language.)
    const ar = (await page.evaluate(() => document.documentElement.lang)).startsWith('ar')
    const [mine, other] = ar ? ['أرجِع الفاتورة في الفرع', 'return the invoice at the store'] : ['return the invoice at the store', 'أرجِع الفاتورة في الفرع']
    check(`${dir} 6 refusal: the server's sentence in the page's language, and its code`, refusal.includes(mine) && !refusal.includes(other) && refusal.includes('COMPLETED_RETURN_IT'), refusal.slice(-200))
    await page.screenshot({ path: `${SHOTS}/${dir}-give-back-refused.png` })
    await page.keyboard.press('Escape')

    // 7. settle
    await openCase(page, 'REF-7739')
    await page.locator('[data-testid="referral-banner-button"][data-kind="settle"]').click()
    await page.locator('[data-testid="referral-settle-dialog"]').waitFor({ timeout: 5000 })
    await page.locator('[data-verdict="NEVER_REACHED"]').click()
    await page.locator('[data-testid="referral-act-send"]').click({ force: true })
    await settle(page)
    check(`${dir} 7 settle without a reference → nothing sent`, !calls.some((c) => c.p.endsWith('/Settle')))
    await page.locator('[data-testid="referral-act-reference"]').fill('Tawuniya provider desk, agent Sara')
    await page.locator('[data-testid="referral-act-send"]').click()
    await page.locator('[data-testid="referral-act-result"]').waitFor({ timeout: 5000 })
    const s = calls.find((c) => c.p.endsWith('/Settle'))
    check(`${dir} 7 settle POST`, s?.p === 'InsuranceReferralSupport/Attempts/01JD7K/Settle' && s?.body === '{"verdict":"NEVER_REACHED","reason":"TAWUNIYA_CONFIRMED_NEVER","reference":"Tawuniya provider desk, agent Sara"}', s?.body)
    await page.screenshot({ path: `${SHOTS}/${dir}-settle-result.png` })
    await page.keyboard.press('Escape')

    // 7. "took it" while another act holds the invoice: settled, the give-back not done
    await openCase(page, 'REF-7742')
    await page.locator('[data-testid="referral-banner-button"][data-kind="settle"]').click()
    await page.locator('[data-testid="referral-settle-dialog"]').waitFor({ timeout: 5000 })
    await page.locator('[data-verdict="TOOK"]').click()
    await page.locator('[data-testid="referral-act-reference"]').fill('Tawuniya provider desk, agent Sara')
    await page.locator('[data-testid="referral-act-send"]').click()
    await page.locator('[data-testid="referral-act-result"]').waitFor({ timeout: 5000 })
    const busy = page.locator('[data-testid="referral-act-result"]')
    check(`${dir} 7 ACT_IN_PROGRESS after took it: settled, give-back not done`, (await busy.getAttribute('data-shown')) === 'SETTLED_TOOK' && (await page.locator('[data-testid="referral-settle-give-back-blocked"]').count()) === 1, await busy.innerText())
    await page.screenshot({ path: `${SHOTS}/${dir}-settle-act-in-progress.png` })
    check(`${dir} 8 Act: no page errors`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
}

await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
