// Demand planning — dead stock drive (oms 1051; BackOffice spec 4802, tickets 4803-4806).
//
// Drives the REAL app in Chromium against a STUB of SIS.Api's `DemandPlanning/DeadStock*` doors, in the shape the built
// backend answers (BackOffice `DeadStockReads`, `DeadStockReturns`, `ReturnSends`). In LTR and RTL it asserts:
//   1. a reader with the view grant only: the menu offers the two dead-stock pages and nothing else of demand planning;
//      several stores → a list to pick from; a store's list with its total, a full page of lines (100, long names), each
//      line's route parts in words; 🚩 a line left under the minimum value says so, with the server's minimum;
//      a route tab asks the server for that route; the trip is a link only with the transfers grant;
//   2. 🚩 no sideways scroll at 1024 and at 768 wide, on the list and on a return opened to its lines;
//   3. the returns: 🚩 Approve is absent when the server says the return is not this reader's (another region), and
//      without an approve grant; an approver takes a line off (nothing is saved), cannot approve with every line off, and
//      approves once with the lines taken off in the same call;
//   4. 🚩 a refusal cannot be saved without a reason; `other` needs a note; refused once with the code and the note;
//   5. a return decided by someone else meanwhile is read again and shown as it stands, never sent again;
//   6. 🚩 a lapsed return is named in words; a return waiting for the store says the day it lapses; a failed send is sent again;
//   7. a part that answers 404 is absent: the returns switch off leaves the list without its return line and the returns
//      page saying so; the dead-stock switch off says so and draws nothing else;
//   9. the review's fix pass (BackOffice `fix4802` contract): an approval sends back the return's `version`, and a return
//      the night rebuilt meanwhile (`DP-RETURN-CHANGED`) is read again and approved as it stands; a route part and a
//      store's row say the trip's / the return's state as it stands NOW; the returns' region and store are picked from
//      the reader's stores; a linked return that cannot be read says why; grant 03 alone approves nothing;
//   8. the RTL pass is the page laid out right to left (`oms.locale`): the app runs its English words today, so the
//      Arabic words are proven by the feature's vitest tests, not here; no page errors.
//
//   1. run the app:  npx vite --port 5238 --strictPort
//   2. PLAYWRIGHT_FROM=E:/Projects/OMS_React/package.json PLAYWRIGHT_CHANNEL=chrome DRIVE_PORT=5238 node tools/demand-planning-dead-stock-drive.mjs
//
// With no server at all (a machine short of free ports fails a served run with net::ERR_ADDRESS_IN_USE): build a copy with
// the dev API prefix, `VITE_API_BASE=/api/ npx vite build --outDir <dir>` (in Git Bash add MSYS_NO_PATHCONV=1, or the
// prefix is rewritten to a disk path), and add DRIVE_DIST=<dir>: the drive then answers every request from that folder.
// DRIVE_DIRS=ltr or rtl runs one pass.
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { permissions } from './permissions-stub.mjs'
const require = createRequire(process.env.PLAYWRIGHT_FROM || 'C:/Playground/frontend/package.json')
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5238}`
const DIST = process.env.DRIVE_DIST || ''
const SHOTS = 'tools/.demand-planning-dead-stock-shots'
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
const refusal = (code, message) => envelope({ code }, { status: 400, success: false, message, errors: [{ errorCode: code, errorMessage: message, internalErrorCode: '' }] })
/** The framework's own 404 for a route that is not mapped: no envelope, no code. */
const absent = () => ({ status: 404, contentType: 'text/plain', body: '' })

// ── The server's answers ───────────────────────────────────────────────────────────────────────────────────────────

const TOP = {
  day: '2026-12-04T00:00:00', builtOn: '2026-12-05T00:00:00', nightStatus: 'done', nightError: '', minLineValue: 200, transferRouteOn: true, returnsOn: true,
  stopSourceOn: false, canApprove: false, canMark: false, restricted: false, band: null,
}
const BY_ROUTE = [
  { route: 'transfer', lines: 24, qty: 310, value: 18250.5 },
  { route: 'return', lines: 61, qty: 540, value: 96300 },
  { route: 'markdown', lines: 12, qty: 80, value: 7400 },
  { route: 'leave', lines: 2803, qty: 7070, value: 878049.5 },
]
const STORES = [
  // `openReturnId` / `openReturnState`: the store's return that is not final, as it stands now (review F2 b).
  { store: '1204', storeName: 'صيدلية الدواء - الرياض، حي الملقا، طريق أنس بن مالك', region: 'Center', lines: 2900, units: 8000, value: 1000000, openValue: 878049.5, openReturnId: 'RET1', openReturnState: 'proposed' },
  { store: '1533', storeName: 'Jeddah 2, Prince Sultan Road, Al Rawdah District Branch', region: 'West', lines: 200, units: 1200, value: 234567.5, openValue: 0, openReturnId: 'RET2', openReturnState: 'proposed' },
  { store: '1087', storeName: 'الرياض ٧', region: 'Center', lines: 120, units: 400, value: 51200.25, openValue: 900, openReturnId: 'RET3', openReturnState: 'waiting' },
]
const summary = (over = {}) => ({ ...TOP, regionFilter: '', total: { stores: 3, lines: 3220, units: 9600, value: 1285767.75 }, byRoute: BY_ROUTE, regions: [], stores: STORES, ...over })

const LEAVE = ['noroute', 'shelflife', 'excludedgroup', 'openreturn', 'chaindoesnotsell', 'returnbelowminimum', 'returnwaiting', 'notcarried', 'notinpilot', 'returnrefused', 'returnlapsed', 'sellsnowhere', 'transferonitsway', 'nocost']
// `refStateNow`: the trip's or the return's state at the moment of the read (review F2 a); the night's unless said.
const part = (over) => ({ route: 'transfer', reason: 'transferproposed', qty: 1, value: 10, refId: '', refLine: '', refStore: '', refState: '', refStateNow: over.refState ?? '', ...over })
const line = (over) => ({
  store: '1204', item: '100234', itemName: 'Paracetamol 500 mg, 24 film-coated tablets', category: 'C1', units: 10, value: 500, isCostMissing: false, daysSinceLastSale: 120,
  neverSold: false, otherStoresSelling30d: 6, firstSeenDead: '2026-11-01T00:00:00', nightsDead: 34, route: 'leave', reason: 'noroute', openQty: 10, openReason: 'noroute', parts: [], ...over,
})
/** A full page: one line of every kind first, then lines left for every reason, the largest value first. */
function lines() {
  const head = [
    // One line, two routes and a rest.
    line({
      item: '100234', value: 9800, units: 40, route: 'transfer', reason: 'transferonitsway', openQty: 2, openReason: 'shelflife',
      parts: [
        part({ reason: 'transferonitsway', qty: 18, value: 4410, refId: '01JE7ZK3W8Q4TRIP000000001', refLine: 'P1', refStore: '1533', refState: 'approved' }),
        // Refused by a person after the night: the list must say so, not "proposed".
        part({ reason: 'transferproposed', qty: 10, value: 2450, refId: '01JE7ZK3W8Q4TRIP000000002', refLine: 'P2', refStore: '1087', refState: 'proposed', refStateNow: 'refused' }),
        part({ route: 'return', reason: 'chainsells', qty: 10, value: 2450, refId: 'RET1', refLine: 'L1', refStore: 'C100', refState: 'proposed' }),
      ],
    }),
    line({ item: '100500', itemName: 'كريم مرطب للبشرة الجافة والحساسة بخلاصة الصبار وزبدة الشيا، ٢٠٠ مل', value: 7400, units: 80, route: 'markdown', reason: 'markwriteoff', openQty: 0, openReason: '', parts: [part({ route: 'markdown', reason: 'markwriteoff', qty: 80, value: 7400, refId: 'M1', refState: 'writeoff' })] }),
    line({ item: '100777', itemName: 'Saline nasal spray', units: 2, value: 120.5, daysSinceLastSale: null, neverSold: true, otherStoresSelling30d: 0, reason: 'undervalue', openQty: 2, openReason: 'undervalue' }),
  ]
  const rest = Array.from({ length: 97 }, (_, i) => {
    const reason = LEAVE[i % LEAVE.length]
    return line({
      item: String(200000 + i), itemName: i % 3 === 0 ? `مستحضر طبي طويل الاسم جدًا رقم ${i} للاستخدام الخارجي فقط` : `Vitamin D3 1000 IU softgel capsules, family pack number ${i}`,
      units: 3 + (i % 9), value: reason === 'nocost' ? 0 : 6000 - i * 50, isCostMissing: reason === 'nocost', daysSinceLastSale: 91 + i, otherStoresSelling30d: i % 12, nightsDead: 3 + i,
      reason, openQty: 3 + (i % 9), openReason: reason,
    })
  })
  return [...head, ...rest]
}
const storeList = (store, route, page, over = {}) => {
  const all = lines()
  const shown = route === 'leave' ? all.filter((l) => l.openQty > 0) : route ? all.filter((l) => l.parts.some((p) => p.route === route)) : all
  const s = STORES.find((x) => x.store === store) ?? STORES[0]
  return {
    ...TOP, store: s.store, storeName: s.storeName, region: s.region, city: 'Riyadh', total: { lines: s.lines, units: s.units, value: s.value }, byRoute: BY_ROUTE,
    routeFilter: route, page, pageSize: 100, totalLines: route ? shown.length : s.lines, lines: shown, ...over,
  }
}

const REASONS = [
  { code: 'store-will-sell', nameEn: 'The store will sell it', nameAr: 'الفرع سيبيعه', needsNote: false },
  { code: 'warehouse-will-not-take', nameEn: 'The warehouse will not take it back', nameAr: 'المستودع لن يستلمه', needsNote: false },
  { code: 'near-expiry', nameEn: 'Near expiry: it belongs on an expiry return', nameAr: 'قريب الانتهاء: يعاد ضمن مرتجع الصلاحية', needsNote: false },
  { code: 'figures-wrong', nameEn: 'The figures are wrong', nameAr: 'الأرقام غير صحيحة', needsNote: false },
  { code: 'other', nameEn: 'Other (say what)', nameAr: 'سبب آخر (اذكره)', needsNote: true },
]
const rline = (over) => ({
  lineId: 'L1', item: '100234', itemName: 'Paracetamol 500 mg, 24 film-coated tablets', storageLocation: 'A003', qty: 10, unitCost: 245, value: 2450, expiry: '2027-06-30T00:00:00',
  reason: 'chainsells', storesSelling30d: 6, daysSinceLastSale: 120, state: 'kept', removed: false, closedAt: null, confirmedQty: 0, issuedQty: 0, receivedQty: 0, ...over,
})
const RLINES = [
  rline({}),
  rline({ lineId: 'L2', item: '100901', itemName: 'شراب للسعال للأطفال بنكهة الفراولة، خالٍ من السكر، ١٢٠ مل', qty: 6, unitCost: 80, value: 480, expiry: null, storesSelling30d: 11, daysSinceLastSale: null }),
  rline({ lineId: 'L3', item: '100902', itemName: 'Insulin pen needles 4 mm 32G, box of 100, sterile single use', qty: 3, unitCost: 55.5, value: 166.5, storesSelling30d: 23 }),
]
const ret = (over = {}) => ({
  returnId: 'RET1', store: '1204', storeName: STORES[0].storeName, region: 'Center', warehouse: 'C100', day: '2026-12-04T00:00:00', proposedOn: '2026-12-05T03:00:00',
  updatedOn: '2026-12-05T03:00:00', version: '639006588000000000', rows: 3, qty: 19, value: 3096.5, state: 'proposed', canApprove: true, canResend: false, pollError: '', decidedBy: '', decidedAt: null,
  refusalReasonCode: '', refusalNote: '', removedRows: 0, sentAt: null, drsDraftId: 0, drsState: '', sapDocument: '', issuedAt: null, receivedAt: null, lapsesOn: null,
  lapsedAt: null, closedAt: null, storeRefusalReason: '', sendError: '', lines: [], reasons: null, ...over,
})
const sent = { decidedBy: 'planner2', decidedAt: '2026-12-05T09:10:00', sentAt: '2026-12-05T09:11:00', drsDraftId: 812, canApprove: false }
/** Every return the stub knows, keyed by id; a scenario may change one. */
const book = () => ({
  RET1: ret(),
  RET2: ret({ returnId: 'RET2', store: '1533', storeName: STORES[1].storeName, region: 'West', warehouse: 'C200', rows: 41, qty: 300, value: 52000, canApprove: false }),
  RET3: ret({ returnId: 'RET3', store: '1087', storeName: STORES[2].storeName, state: 'waiting', ...sent, drsState: 'WAITING', lapsesOn: '2026-12-19T00:00:00' }),
  RET4: ret({ returnId: 'RET4', store: '1310', storeName: 'Riyadh 10', state: 'sendfailed', decidedBy: 'planner2', decidedAt: '2026-12-05T09:10:00', canApprove: false, canResend: true, sendError: 'DRS did not answer (3 tries)' }),
  RET5: ret({ returnId: 'RET5', store: '1410', storeName: 'الخرج ٢', state: 'lapsed', ...sent, lapsedAt: '2026-11-19T06:00:00', closedAt: '2026-11-19T06:00:00', proposedOn: '2026-11-01T03:00:00' }),
  RET6: ret({ returnId: 'RET6', store: '1411', storeName: 'الخرج ٣', state: 'received', ...sent, sapDocument: '4900012345', issuedAt: '2026-11-10T11:00:00', receivedAt: '2026-11-12T08:30:00', closedAt: '2026-11-12T08:30:00' }),
  RET7: ret({ returnId: 'RET7', store: '1412', storeName: 'الخرج ٤', state: 'refused', canApprove: false, decidedBy: 'planner2', decidedAt: '2026-11-20T10:00:00', refusalReasonCode: 'other', refusalNote: 'الفرع سيعيد العدّ هذا الأسبوع', closedAt: '2026-11-20T10:00:00' }),
})
const TAB_STATES = { proposed: ['proposed'], open: ['approved', 'sent', 'sendfailed', 'waiting', 'confirmed', 'issued'], closed: ['received', 'refused', 'storerefused', 'lapsed', 'unanswered'] }

const browser = await chromium.launch(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {})

// The page a step last opened: when a step throws, the drive says what that page shows and what it logged.
let last = null

async function open(dir, keys, { user = 'msartawi', width = 1500, deadStock = true, returnsOn = true, sendOn = true, top = {}, stores = STORES } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 900 } })
  if (DIST)
    await context.route(`${BASE}/**`, (route) => {
      const path = decodeURIComponent(new URL(route.request().url()).pathname)
      const file = join(DIST, path)
      // A page address is the app's one document; anything else is a built file.
      return route.fulfill({ path: path !== '/' && existsSync(file) && statSync(file).isFile() ? file : join(DIST, 'index.html') })
    })
  const page = await context.newPage()
  const errors = []
  const calls = { summary: 0, store: [], storeReturn: 0, returns: [], filters: [], one: [], approves: [], refuses: [], resends: [] }
  const returns = book()
  // Set by a scenario: the next decision on this return finds it decided by another approver; `rebuilt`: the night
  // rebuilds this return before the next approval reaches the server (a new version, its lines changed).
  const state = { decidedElsewhere: null, rebuilt: null }
  /** One return as its own answers carry it: with the refusal reasons (review F2 d). */
  const single = (r, lines) => ({ ...r, canApprove: sendOn && r.canApprove, canResend: sendOn && r.canResend, reasons: REASONS, lines })
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && !/status of 4\d\d/.test(m.text()) && errors.push(m.text()))
  await page.addInitScript(({ d }) => {
    localStorage.setItem('oms.locale', d === 'rtl' ? 'ar' : 'en')
    localStorage.setItem('oms.railExpanded', 'true')
  }, { d: dir })
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    const p = decodeURIComponent(url.pathname.split('/api/')[1])
    const method = route.request().method()
    if (p === 'Auth/Me') return route.fulfill(envelope({ authenticated: true, userId: user, currentStoreCode: 'P001' }))
    if (p === 'Auth/Permissions') return route.fulfill(permissions(keys))
    if (!p.startsWith('DemandPlanning/DeadStock')) return route.fulfill(envelope([]))
    if (!deadStock) return route.fulfill(absent())
    const tops = { ...top, returnsOn }
    if (p === 'DemandPlanning/DeadStock/Stores') {
      calls.summary++
      return route.fulfill(envelope(summary({ ...tops, stores })))
    }
    const storeReturn = /^DemandPlanning\/DeadStock\/Stores\/([^/]+)\/Return$/.exec(p)
    if (storeReturn) {
      if (!returnsOn) return route.fulfill(absent())
      calls.storeReturn++
      const open = Object.values(returns).find((r) => r.store === storeReturn[1] && !TAB_STATES.closed.includes(r.state))
      return route.fulfill(envelope({ store: storeReturn[1], return: open ? single(open, RLINES) : null }))
    }
    const store = /^DemandPlanning\/DeadStock\/Stores\/([^/]+)$/.exec(p)
    if (store) {
      const q = { store: store[1], route: url.searchParams.get('route') ?? '', page: Number(url.searchParams.get('page') ?? 1), pageSize: url.searchParams.get('pageSize') }
      calls.store.push(q)
      return route.fulfill(envelope(storeList(q.store, q.route, q.page, tops)))
    }
    if (!returnsOn) return route.fulfill(absent())
    if (p === 'DemandPlanning/DeadStock/Returns') {
      const tab = url.searchParams.get('state') ?? ''
      // Exact matches, as the server takes them.
      const region = url.searchParams.get('region') ?? ''
      const only = url.searchParams.get('store') ?? ''
      calls.returns.push(tab)
      calls.filters.push({ region, store: only })
      const list = Object.values(returns)
        .filter((r) => (TAB_STATES[tab] ?? []).includes(r.state) && (!region || r.region === region) && (!only || r.store === only))
        .map((r) => ({ ...r, canApprove: sendOn && r.canApprove, canResend: sendOn && r.canResend }))
      return route.fulfill(envelope({
        sendOn, regionFilter: region, storeFilter: only, stateFilter: tab, restricted: false, total: list.length, totalValue: list.reduce((n, r) => n + r.value, 0),
        page: 1, pageSize: 50, reasons: REASONS, returns: list,
      }))
    }
    const decision = /^DemandPlanning\/DeadStock\/Returns\/([^/]+)\/(Approve|Refuse|Resend)$/.exec(p)
    if (decision && method === 'POST') {
      if (!sendOn) return route.fulfill(absent())
      const [, id, verb] = decision
      const body = JSON.parse(route.request().postData() || '{}')
      if (state.decidedElsewhere === id) {
        returns[id] = { ...returns[id], state: 'approved', canApprove: false, decidedBy: 'planner2', decidedAt: '2026-12-05T09:30:00' }
        return route.fulfill(refusal('DP-RETURN-DECIDED', 'The return is already decided.'))
      }
      if (verb === 'Approve') {
        if (state.rebuilt === id) {
          // The night rebuilt it: a new build of the same return, one line fewer.
          state.rebuilt = null
          returns[id] = { ...returns[id], version: '639007452000000000', updatedOn: '2026-12-06T03:00:00', rows: 2, qty: 13, value: 2616.5 }
        }
        // An approval names the version it approves (review B2): none, or an older one, changes nothing.
        if (body.version !== returns[id].version) {
          calls.stale = (calls.stale ?? 0) + 1
          return route.fulfill(refusal('DP-RETURN-CHANGED', `Return ${id} changed since you read it (the night rebuilt it); read it again and approve what it holds now.`))
        }
        calls.approves.push({ id, body })
        const kept = RLINES.filter((l) => !(body.removedLines ?? []).includes(l.lineId))
        returns[id] = { ...returns[id], state: 'approved', canApprove: false, decidedBy: user, decidedAt: '2026-12-05T10:00:00', rows: kept.length, qty: kept.reduce((n, l) => n + l.qty, 0), value: kept.reduce((n, l) => n + l.value, 0), removedRows: RLINES.length - kept.length }
        return route.fulfill(envelope(single(returns[id], RLINES.map((l) => ((body.removedLines ?? []).includes(l.lineId) ? { ...l, state: 'removed', removed: true, closedAt: '2026-12-05T10:00:00' } : l)))))
      }
      if (verb === 'Refuse') {
        calls.refuses.push({ id, body })
        returns[id] = { ...returns[id], state: 'refused', canApprove: false, canResend: false, decidedBy: user, decidedAt: '2026-12-05T10:00:00', refusalReasonCode: body.reasonCode, refusalNote: body.note, closedAt: '2026-12-05T10:00:00' }
        return route.fulfill(envelope(single(returns[id], RLINES.map((l) => ({ ...l, state: 'refused', removed: true })))))
      }
      calls.resends.push({ id })
      returns[id] = { ...returns[id], state: 'approved', canResend: false, sendError: '' }
      return route.fulfill(envelope(single(returns[id], RLINES)))
    }
    const one = /^DemandPlanning\/DeadStock\/Returns\/([^/]+)$/.exec(p)
    if (one) {
      calls.one.push(one[1])
      const r = returns[one[1]]
      if (!r) return route.fulfill(refusal('DP-RETURN-NOT-FOUND', 'No such return.'))
      const removed = r.state === 'approved' && r.removedRows > 0
      // A rebuilt return holds the lines the night kept.
      const now = r.version === '639007452000000000' ? RLINES.filter((l) => l.lineId !== 'L2') : RLINES
      return route.fulfill(envelope(single(r, removed ? now.map((l, i) => (i === 1 ? { ...l, state: 'removed', removed: true } : l)) : now)))
    }
    return route.fulfill(envelope([]))
  })
  last = { page, errors }
  return { context, page, errors, calls, state, returns }
}

const LIST = `${BASE}/demand-planning/dead-stock`
const RETURNS = `${BASE}/demand-planning/dead-stock/returns`
// The rail, not the top bar's crumb (a `nav` too, whose "Demand planning" is a link away from the page).
const RAIL = 'nav:not([data-crumb])'
const navLinks = async (page) => page.locator(`${RAIL} a[href^="/demand-planning"]`).evaluateAll((as) => as.map((a) => a.getAttribute('href')))

/** Open the rail's Demand planning group and its Dead stock group, each only if it is closed (a click on an open one closes it). */
async function openGroups(page) {
  const top = page.locator(RAIL).locator('button[aria-expanded]', { hasText: /^\s*(Demand planning|تخطيط الطلب)\s*$/i }).first()
  if ((await top.count()) > 0 && (await top.getAttribute('aria-expanded')) === 'false') await top.click({ timeout: 3000 }).catch(() => {})
  await page.waitForTimeout(200)
  const sub = page.locator(`${RAIL} button[aria-expanded="false"][aria-label*="Dead stock"], ${RAIL} button[aria-expanded="false"][aria-label*="المخزون الراكد"]`)
  if ((await sub.count()) > 0) await sub.first().click({ timeout: 3000 }).catch(() => {})
  await page.waitForTimeout(200)
}

/** Nothing scrolls sideways: the document, and every box around `inside` (a table never wider than its place). */
const sideways = (page, inside) =>
  page.evaluate((sel) => {
    const wide = []
    const doc = document.documentElement
    if (doc.scrollWidth > doc.clientWidth + 1) wide.push(`document ${doc.scrollWidth} > ${doc.clientWidth}`)
    for (let el = document.querySelector(sel); el && el !== document.body; el = el.parentElement)
      if (el.scrollWidth > el.clientWidth + 1) wide.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)} ${el.scrollWidth} > ${el.clientWidth}`)
    return wide
  }, inside)

const VIEW = ['DemandPlanningDeadStock:01']
const APPROVER = [...VIEW, 'DemandPlanningDeadStock:02']

try {
for (const dir of (process.env.DRIVE_DIRS || 'ltr,rtl').split(',')) {
  console.log(`\n── ${dir.toUpperCase()} ──`)

  // 1. the viewer: the menu, the stores, a store's list
  {
    const { context, page, errors, calls } = await open(dir, VIEW)
    await page.goto(LIST)
    await page.locator('[data-dp-dead-stores]').waitFor()
    check(`${dir}: page direction`, (await page.evaluate(() => document.documentElement.dir || 'ltr')) === dir)
    await openGroups(page)
    // The group's header is a link to its first page, so the store list's address is there twice.
    const links = [...new Set(await navLinks(page))]
    // oms 1052 added the figures and the items that sell nowhere, behind the same view grant.
    check(`${dir}: the menu offers the four dead-stock pages and nothing else of demand planning`,
      JSON.stringify(links) === JSON.stringify(['/demand-planning/dead-stock', '/demand-planning/dead-stock/returns', '/demand-planning/dead-stock/figures', '/demand-planning/dead-stock/sells-nowhere']), JSON.stringify(links))
    check(`${dir}: on the store list only its own leaf is lit (not the returns')`,
      (await page.locator(`${RAIL} a[aria-current="page"]`).evaluateAll((as) => as.map((a) => a.getAttribute('href')))).join() === '/demand-planning/dead-stock')
    check(`${dir}: several stores: a list to pick from, the largest value first, no store's lines read yet`,
      (await page.locator('[data-dp-dead-store-row]').count()) === 3 && (await page.locator('[data-dp-dead-store-row]').first().getAttribute('data-dp-dead-store-row')) === '1204' && calls.store.length === 0)
    const openReturn = page.locator('[data-dp-dead-store-row="1087"] [data-dp-dead-store-open-return="RET3"]')
    check(`${dir}: 🚩 a store's return that is not final is said under the store, in words, with a link (no sixth column)`,
      /Waiting for the store|بانتظار الفرع/.test(await openReturn.innerText()) && (await openReturn.locator('a').getAttribute('href')) === '/demand-planning/dead-stock/returns?return=RET3' &&
        (await page.locator('[data-dp-dead-stores] thead th').count()) === 5)
    await page.screenshot({ path: `${SHOTS}/${dir}-stores.png`, fullPage: true })
    await page.locator('[data-dp-dead-store-row="1204"] a').first().click()
    await page.locator('[data-dp-dead-list="1204"]').waitFor()
    check(`${dir}: the store's list asks the server for page 1 of 100, sorted there`, calls.store.length === 1 && calls.store[0].route === '' && calls.store[0].pageSize === '100', JSON.stringify(calls.store))
    const total = await page.locator('[data-dp-dead-total]').innerText()
    check(`${dir}: the store's total: lines, units and value at cost`, total.includes('2,900') && total.includes('8,000') && total.includes('1,000,000.00'), total)
    check(`${dir}: a full page of lines`, (await page.locator('[data-dp-dead-line]').count()) === 100)
    const under = page.locator('[data-dp-dead-line="100777"]')
    const underText = await under.innerText()
    check(`${dir}: 🚩 a line left under the minimum value says so, with the server's minimum`,
      (await under.locator('[data-dp-dead-route="leave"][data-dp-dead-reason="undervalue"]').count()) === 1 && underText.includes('200.00') && /minimum line value|الحد الأدنى لقيمة السطر/.test(underText), underText)
    const two = page.locator('[data-dp-dead-line="100234"]')
    check(`${dir}: one line, two routes and a rest: each part in words with its quantity`,
      (await two.locator('[data-dp-dead-route="transfer"]').count()) === 2 && (await two.locator('[data-dp-dead-route="return"]').count()) === 1 &&
        (await two.locator('[data-dp-dead-route="leave"][data-dp-dead-reason="shelflife"]').count()) === 1 && (await two.locator('[data-dp-dead-route="transfer"]').first().innerText()).includes('1533'))
    const trips = two.locator('[data-dp-dead-route="transfer"]')
    check(`${dir}: 🚩 a trip refused after the night reads as it stands now, not as the night left it`,
      (await trips.nth(1).getAttribute('data-dp-dead-now')) === 'refused' && /Refused|مرفوضة/.test(await trips.nth(1).innerText()) && !/waiting for approval|بانتظار الاعتماد/.test(await trips.nth(1).innerText()) &&
        (await trips.nth(0).getAttribute('data-dp-dead-now')) === 'approved', await trips.nth(1).innerText())
    check(`${dir}: without the transfers grant the trip is a number, not a link; the return is a link`,
      (await two.locator('[data-dp-dead-trip]').count()) === 0 && (await two.innerText()).includes('01JE7ZK3W8Q4TRIP000000001') && (await two.locator('[data-dp-dead-return]').getAttribute('href')) === '/demand-planning/dead-stock/returns?return=RET1')
    check(`${dir}: no raw reason code is printed`, !/noroute|shelflife|undervalue|chainsells|transferonitsway|returnbelowminimum|markwriteoff/.test(await page.locator('[data-dp-dead-lines]').innerText()))
    check(`${dir}: the store's return is named with its state and a link`, (await page.locator('[data-dp-dead-store-return="RET1"] a').getAttribute('href')) === '/demand-planning/dead-stock/returns?return=RET1')
    await page.screenshot({ path: `${SHOTS}/${dir}-list.png`, fullPage: true })
    await page.locator('[data-dp-dead-tab="leave"]').click()
    await page.waitForTimeout(500)
    check(`${dir}: a route tab asks the server for that route, and the address holds it`, calls.store.at(-1).route === 'leave' && page.url().includes('route=leave'), JSON.stringify(calls.store.at(-1)))
    await page.locator('[data-dp-dead-tab="markdown"]').click()
    await page.locator('[data-dp-dead-line="100500"]').waitFor()
    check(`${dir}: the mark-down list names the category manager's mark`, (await page.locator('[data-dp-dead-line]').count()) === 1 && (await page.locator('[data-dp-dead-route="markdown"][data-dp-dead-reason="markwriteoff"]').count()) === 1)
    check(`${dir}: no page errors (list)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
  {
    const { context, page } = await open(dir, [...VIEW, 'DemandPlanningTransfers:01'], { stores: STORES.slice(0, 1), top: { restricted: true, transferRouteOn: false } })
    await page.goto(LIST)
    await page.locator('[data-dp-dead-list="1204"]').waitFor()
    check(`${dir}: one store is the store (no picker); with the transfers grant the trip is a link`,
      (await page.locator('[data-dp-dead-store]').count()) === 0 && (await page.locator('[data-dp-dead-restricted]').count()) === 1 &&
        (await page.locator('[data-dp-dead-line="100234"] [data-dp-dead-trip]').first().getAttribute('href')) === '/demand-planning/transfers/proposals?trip=01JE7ZK3W8Q4TRIP000000001')
    check(`${dir}: a route switched off is said once, at the top`, (await page.locator('[data-dp-dead-note="transferOff"]').count()) === 1 && (await page.locator('[data-dp-dead-note="returnsOff"]').count()) === 0)
    await context.close()
  }

  // 2. a store's screen width: nothing scrolls sideways
  for (const width of [1024, 768]) {
    const { context, page, errors } = await open(dir, APPROVER, { width })
    await page.goto(`${LIST}?store=1204`)
    await page.locator('[data-dp-dead-lines]').waitFor()
    const list = await sideways(page, '[data-dp-dead-lines]')
    check(`${dir}: 🚩 the list does not scroll sideways at ${width}`, list.length === 0, list.join('; '))
    await page.screenshot({ path: `${SHOTS}/${dir}-list-${width}.png` })
    await page.goto(`${RETURNS}?return=RET1`)
    await page.locator('[data-dp-return-lines]').waitFor()
    const one = await sideways(page, '[data-dp-return-lines]')
    check(`${dir}: 🚩 a return opened to its lines does not scroll sideways at ${width}`, one.length === 0, one.join('; '))
    await page.screenshot({ path: `${SHOTS}/${dir}-return-${width}.png`, fullPage: true })
    await page.goto(`${RETURNS}?tab=closed`)
    await page.locator('[data-dp-return="RET7"]').waitFor()
    const closed = await sideways(page, '[data-dp-return="RET7"]')
    check(`${dir}: the closed returns do not scroll sideways at ${width}`, closed.length === 0, closed.join('; '))
    check(`${dir}: no page errors (${width})`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 3. the returns: who sees Approve; take a line off; approve
  {
    const { context, page } = await open(dir, VIEW)
    await page.goto(`${RETURNS}?return=RET1`)
    await page.locator('[data-dp-return-lines]').waitFor()
    check(`${dir}: 🚩 without an approve grant: no Approve, no Refuse, no line to take off`,
      (await page.locator('[data-dp-return-approve]').count()) === 0 && (await page.locator('[data-dp-return-refuse]').count()) === 0 && (await page.locator('[data-dp-return-line-remove]').count()) === 0)
    await context.close()
  }
  {
    const { context, page, errors, calls } = await open(dir, APPROVER)
    await page.goto(RETURNS)
    await page.locator('[data-dp-return="RET1"]').waitFor()
    check(`${dir}: the returns to approve, one per store`, (await page.locator('[data-dp-return]').count()) === 2 && calls.returns[0] === 'proposed', JSON.stringify(calls.returns))
    await page.locator('[data-dp-return="RET2"] [data-dp-return-toggle]').click()
    await page.locator('[data-dp-return="RET2"] [data-dp-return-lines]').waitFor()
    check(`${dir}: 🚩 Approve is absent on a return outside the approver's region (the server's canApprove)`,
      (await page.locator('[data-dp-return="RET2"] [data-dp-return-approve]').count()) === 0 && (await page.locator('[data-dp-return="RET2"] [data-dp-return-refuse]').count()) === 0 &&
        (await page.locator('[data-dp-return="RET2"] [data-dp-return-line-remove]').count()) === 0)
    await page.locator('[data-dp-return="RET1"] [data-dp-return-toggle]').click()
    const card = page.locator('[data-dp-return="RET1"]')
    await card.locator('[data-dp-return-lines]').waitFor()
    check(`${dir}: an approver of the region sees Approve and Refuse beside the lines`, (await card.locator('[data-dp-return-approve]').count()) === 1 && (await card.locator('[data-dp-return-refuse]').count()) === 1 && (await card.locator('[data-dp-return-line]').count()) === 3)
    await card.locator('[data-dp-return-line="L2"] [data-dp-return-line-remove]').click()
    const kept = await card.locator('[data-dp-return-kept]').innerText()
    check(`${dir}: a line taken off is struck out and the new total is shown; nothing is sent`,
      (await card.locator('[data-dp-return-line="L2"][data-dp-return-line-off]').count()) === 1 && kept.includes('2,616.50') && calls.approves.length === 0, kept)
    await card.locator('[data-dp-return-line="L1"] [data-dp-return-line-remove]').click()
    await card.locator('[data-dp-return-line="L3"] [data-dp-return-line-remove]').click()
    check(`${dir}: with every line taken off Approve is closed and the page says to refuse instead`, (await card.locator('[data-dp-return-approve]').isDisabled()) && /[Rr]efuse|ارفض/.test(await card.locator('[data-dp-return-kept]').innerText()))
    await card.locator('[data-dp-return-line="L1"] [data-dp-return-line-remove]').click()
    await card.locator('[data-dp-return-line="L3"] [data-dp-return-line-remove]').click()
    await page.screenshot({ path: `${SHOTS}/${dir}-return-taking-off.png`, fullPage: true })
    await card.locator('[data-dp-return-approve]').dblclick()
    await page.locator('[data-dp-return="RET1"][data-dp-return-state="approved"]').waitFor()
    check(`${dir}: 🚩 approved once: the version the approver read and the line taken off, in the same call`,
      calls.approves.length === 1 && JSON.stringify(calls.approves[0].body) === JSON.stringify({ version: '639006588000000000', removedLines: ['L2'] }), JSON.stringify(calls.approves))
    check(`${dir}: the approved return stays on the page with its state in words, and offers no decision`,
      (await page.locator('[data-dp-return="RET1"] [data-dp-return-approve]').count()) === 0 && (await page.locator('[data-dp-return="RET1"] [data-dp-return-decided]').count()) === 1)
    await page.screenshot({ path: `${SHOTS}/${dir}-return-approved.png`, fullPage: true })
    check(`${dir}: no page errors (approve)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 4. a refusal needs a reason
  {
    const { context, page, errors, calls } = await open(dir, APPROVER)
    await page.goto(`${RETURNS}?return=RET1`)
    await page.locator('[data-dp-return="RET1"] [data-dp-return-refuse]').click()
    await page.locator('[data-dp-refuse-confirm]').click()
    await page.waitForTimeout(300)
    check(`${dir}: 🚩 a refusal cannot be saved without a reason`, calls.refuses.length === 0 && (await page.locator('[data-dp-refuse-reason]').count()) === 1 && (await page.locator('[data-dp-refuse-reason][aria-invalid="true"]').count()) === 1)
    await page.locator('[data-dp-refuse-reason]').selectOption('other')
    await page.locator('[data-dp-refuse-note]').fill('   ')
    await page.locator('[data-dp-refuse-confirm]').click()
    await page.waitForTimeout(300)
    check(`${dir}: 🚩 the reason Other needs a note; blanks are not one`, calls.refuses.length === 0 && (await page.locator('[data-dp-refuse-note][aria-invalid="true"]').count()) === 1)
    await page.screenshot({ path: `${SHOTS}/${dir}-refusing.png` })
    await page.locator('[data-dp-refuse-note]').fill('  الفرع سيعيد العدّ هذا الأسبوع  ')
    await page.locator('[data-dp-refuse-confirm]').click()
    await page.locator('[data-dp-return="RET1"][data-dp-return-state="refused"]').waitFor()
    check(`${dir}: refused once with the reason's code and the note trimmed`,
      calls.refuses.length === 1 && calls.refuses[0].body.reasonCode === 'other' && calls.refuses[0].body.note === 'الفرع سيعيد العدّ هذا الأسبوع', JSON.stringify(calls.refuses))
    check(`${dir}: the refused return names its reason and note`, (await page.locator('[data-dp-return="RET1"] [data-dp-return-refusal]').innerText()).includes('العدّ'))
    check(`${dir}: no page errors (refuse)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 9. the night rebuilt the return since it was read: nothing is written, it is read again, and approved as it stands
  {
    const { context, page, errors, calls, state } = await open(dir, APPROVER)
    await page.goto(`${RETURNS}?return=RET1`)
    const card = page.locator('[data-dp-return="RET1"]')
    await card.locator('[data-dp-return-approve]').waitFor()
    await card.locator('[data-dp-return-line="L3"] [data-dp-return-line-remove]').click()
    state.rebuilt = 'RET1'
    const before = calls.one.length
    await card.locator('[data-dp-return-approve]').click()
    await card.locator('[data-dp-return-line="L2"]').waitFor({ state: 'detached' })
    check(`${dir}: 🚩 a return the night rebuilt is not approved: it is read again, shown as it stands, and the lines taken off are forgotten`,
      calls.stale === 1 && calls.approves.length === 0 && calls.one.length > before && (await card.locator('[data-dp-return-line]').count()) === 2 &&
        (await card.locator('[data-dp-return-line-off]').count()) === 0 && (await card.locator('[data-dp-return-approve]').count()) === 1)
    await card.locator('[data-dp-return-approve]').click()
    await page.locator('[data-dp-return="RET1"][data-dp-return-state="approved"]').waitFor()
    check(`${dir}: 🚩 approved again, it names the new version`,
      calls.approves.length === 1 && calls.approves[0].body.version === '639007452000000000' && JSON.stringify(calls.approves[0].body.removedLines) === '[]', JSON.stringify(calls.approves))
    check(`${dir}: no page errors (rebuilt)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
  {
    // The filters are picked from the reader's own regions and stores, and sent whole.
    const { context, page, errors, calls } = await open(dir, APPROVER)
    await page.goto(RETURNS)
    await page.locator('[data-dp-return="RET1"]').waitFor()
    const options = await page.locator('[data-dp-returns-store] option').evaluateAll((os) => os.map((o) => o.value))
    check(`${dir}: 🚩 the returns' store filter offers only the stores the reader may see; nothing is typed`,
      JSON.stringify(options) === JSON.stringify(['', '1204', '1533', '1087']) && (await page.locator('[data-dp-returns-filters] input').count()) === 0, JSON.stringify(options))
    await page.locator('[data-dp-returns-region]').selectOption('West')
    await page.locator('[data-dp-return="RET2"]').waitFor()
    await page.locator('[data-dp-return="RET1"]').waitFor({ state: 'detached' })
    check(`${dir}: a region is sent whole and narrows the stores offered`,
      calls.filters.at(-1).region === 'West' && calls.filters.every((f) => ['', 'West'].includes(f.region)) &&
        JSON.stringify(await page.locator('[data-dp-returns-store] option').evaluateAll((os) => os.map((o) => o.value))) === JSON.stringify(['', '1533']), JSON.stringify(calls.filters))
    await page.locator('[data-dp-returns-tab="open"]').first().click()
    await page.locator('[data-dp-returns-empty]').waitFor()
    check(`${dir}: 🚩 an empty list under a filter says the filter matches nothing`, /matches this filter|يطابق هذه التصفية/.test(await page.locator('[data-dp-returns-empty]').innerText()))
    // A link to a return that is not there (withdrawn by the night): said above the list, with a way out.
    await page.goto(`${RETURNS}?return=RET404`)
    await page.locator('[data-dp-return-missing="RET404"]').waitFor()
    check(`${dir}: 🚩 a linked return that cannot be read says why, and the list is still the list`,
      /no longer proposed|لم يعد مقترحًا|سحبته الليلة/.test(await page.locator('[data-dp-return-missing]').innerText()) && (await page.locator('[data-dp-return="RET1"]').count()) === 1)
    await page.locator('[data-dp-return-missing-clear]').click()
    await page.locator('[data-dp-return-missing]').waitFor({ state: 'detached' })
    check(`${dir}: the way out clears the return from the address`, !page.url().includes('return='), page.url())
    check(`${dir}: no page errors (filters, a missing return)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
  {
    // Grant 03 widens a holder of 02; alone it approves nothing (review B7).
    const { context, page } = await open(dir, [...VIEW, 'DemandPlanningDeadStock:03'])
    await page.goto(`${RETURNS}?return=RET1`)
    await page.locator('[data-dp-return-lines]').waitFor()
    check(`${dir}: 🚩 the approve-everywhere grant alone shows no Approve, no Refuse, no line to take off`,
      (await page.locator('[data-dp-return-approve]').count()) === 0 && (await page.locator('[data-dp-return-refuse]').count()) === 0 && (await page.locator('[data-dp-return-line-remove]').count()) === 0)
    await context.close()
  }

  // 5. decided by someone else meanwhile
  {
    const { context, page, errors, calls, state } = await open(dir, APPROVER)
    await page.goto(`${RETURNS}?return=RET1`)
    await page.locator('[data-dp-return="RET1"] [data-dp-return-approve]').waitFor()
    state.decidedElsewhere = 'RET1'
    const before = calls.one.length
    await page.locator('[data-dp-return="RET1"] [data-dp-return-approve]').click()
    await page.locator('[data-dp-return="RET1"][data-dp-return-state="approved"]').waitFor({ timeout: 5000 }).catch(() => {})
    check(`${dir}: 🚩 a return decided by another approver meanwhile is read again and shown as it stands, never sent again`,
      calls.one.length > before && calls.approves.length === 0 && (await page.locator('[data-dp-return="RET1"] [data-dp-return-approve]').count()) === 0 &&
        (await page.locator('[data-dp-return="RET1"] [data-dp-return-decided]').innerText()).includes('planner2'))
    check(`${dir}: no page errors (meanwhile)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 6. afterwards: waiting, a failed send, lapsed, received
  {
    const { context, page, errors, calls } = await open(dir, APPROVER)
    await page.goto(`${RETURNS}?tab=open`)
    await page.locator('[data-dp-return="RET3"]').waitFor()
    const waiting = await page.locator('[data-dp-return="RET3"]').innerText()
    check(`${dir}: a return waiting for the store says so and the day it lapses`,
      (await page.locator('[data-dp-return="RET3"][data-dp-return-state="waiting"]').count()) === 1 && waiting.includes('2026-12-19') && /Waiting for the store|بانتظار الفرع/.test(waiting), waiting)
    await page.locator('[data-dp-return="RET4"] [data-dp-return-toggle]').click()
    await page.locator('[data-dp-return="RET4"] [data-dp-return-resend]').waitFor()
    check(`${dir}: a failed send says why, and offers Send again and Refuse (never Approve)`,
      (await page.locator('[data-dp-return="RET4"] [data-dp-return-reason]').innerText()).includes('DRS did not answer') && (await page.locator('[data-dp-return="RET4"] [data-dp-return-refuse]').count()) === 1 &&
        (await page.locator('[data-dp-return="RET4"] [data-dp-return-approve]').count()) === 0)
    await page.locator('[data-dp-return="RET4"] [data-dp-return-resend]').click()
    await page.locator('[data-dp-return="RET4"][data-dp-return-state="approved"]').waitFor()
    check(`${dir}: sent again once`, calls.resends.length === 1 && calls.resends[0].id === 'RET4')
    await page.screenshot({ path: `${SHOTS}/${dir}-returns-open.png`, fullPage: true })
    await page.locator('[data-dp-returns-tab="closed"]').click()
    await page.locator('[data-dp-return="RET5"]').waitFor()
    const lapsed = await page.locator('[data-dp-return="RET5"]').innerText()
    check(`${dir}: 🚩 a lapsed return is named in words`,
      (await page.locator('[data-dp-return="RET5"][data-dp-return-state="lapsed"]').count()) === 1 && /Lapsed: the store did not issue it in time|انقضت مهلته: لم يصرفه الفرع/.test(lapsed) && !/\blapsed\b/.test(lapsed), lapsed)
    const received = await page.locator('[data-dp-return="RET6"]').innerText()
    check(`${dir}: a received return names the SAP document and when the warehouse received it`, received.includes('4900012345') && received.includes('2026-11-12 08:30'), received)
    await page.screenshot({ path: `${SHOTS}/${dir}-returns-closed.png`, fullPage: true })
    check(`${dir}: no page errors (afterwards)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
  {
    // A link from the store's list names no tab: the page opens on the return's own tab.
    const { context, page } = await open(dir, VIEW)
    await page.goto(`${RETURNS}?return=RET3`)
    await page.locator('[data-dp-return="RET3"] [data-dp-return-lines]').waitFor()
    await page.waitForTimeout(400)
    check(`${dir}: a linked return opens on its own tab`, page.url().includes('tab=open') && (await page.locator('[data-dp-returns-tab="open"][aria-selected="true"]').count()) === 1, page.url())
    await context.close()
  }

  // 7. parts that are absent, and the switches
  {
    const { context, page, errors } = await open(dir, APPROVER, { returnsOn: false })
    await page.goto(`${LIST}?store=1204`)
    await page.locator('[data-dp-dead-lines]').waitFor()
    await page.waitForTimeout(500)
    check(`${dir}: 🚩 with the returns route absent (404) the list is whole and its return line is not drawn; the switch is said once`,
      (await page.locator('[data-dp-dead-line]').count()) === 100 && (await page.locator('[data-dp-dead-store-return]').count()) === 0 && (await page.locator('[data-dp-dead-note="returnsOff"]').count()) === 1)
    await page.goto(RETURNS)
    await page.locator('[data-dp-returns-off]').waitFor()
    check(`${dir}: the returns page says switched off and draws nothing else`, (await page.locator('[data-dp-return]').count()) === 0 && (await page.locator('[data-dp-returns-tab]').count()) === 0)
    check(`${dir}: no page errors (returns off)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
  {
    const { context, page } = await open(dir, APPROVER, { sendOn: false })
    await page.goto(`${RETURNS}?return=RET1`)
    await page.locator('[data-dp-return="RET1"] [data-dp-return-lines]').waitFor()
    check(`${dir}: with the send switched off the page says so once and nobody sees Approve`,
      (await page.locator('[data-dp-returns-send-off]').count()) === 1 && (await page.locator('[data-dp-return-approve]').count()) === 0 && (await page.locator('[data-dp-return-refuse]').count()) === 0)
    await context.close()
  }
  {
    const { context, page, errors } = await open(dir, APPROVER, { deadStock: false })
    await page.goto(LIST)
    await page.locator('[data-dp-dead-off]').waitFor()
    check(`${dir}: dead stock switched off says so and draws nothing else`, (await page.locator('[data-dp-dead-list]').count()) === 0 && (await page.locator('[data-dp-dead-stores]').count()) === 0)
    check(`${dir}: no page errors (off)`, errors.length === 0, errors.join(' | '))
    await context.close()
  }
  {
    const { context, page, calls } = await open(dir, ['DemandPlanningDeadStock:02', 'DemandPlanning:03'])
    await page.goto(LIST)
    await page.waitForTimeout(1200)
    check(`${dir}: 🚩 without the view grant the page is denied and never read (an approve key alone opens nothing)`,
      (await page.locator('[data-dp-dead]').count()) === 0 && calls.summary === 0 && (await page.locator(`${RAIL} a[href="/demand-planning/dead-stock"]`).count()) === 0)
    await context.close()
  }
}
} catch (e) {
  if (last) {
    await last.page.screenshot({ path: `${SHOTS}/failure.png`, fullPage: true }).catch(() => {})
    console.log(`THREW at ${last.page.url()}
  page errors: ${last.errors.join(' | ') || 'none'}
  page says: ${(await last.page.locator('body').innerText().catch(() => '')).slice(0, 600)}`)
  }
  throw e
}

await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
