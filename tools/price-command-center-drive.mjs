// Ticket 934 drive — the price command center opens on the price alerts, with accept and dismiss (BackOffice spec 4127,
// decision 8). Drives the REAL app in Chromium against STUBBED `PriceWatch/*` envelopes.
//
// Stubs follow the SHIPPED contract read from BackOffice `pricing2` on 2026-11-21 (`PriceWatchWebEndpoints.cs`,
// `Alerts/PriceWatchAlertService.cs`, `Alerts/PriceWatchAlertDecisionService.cs`, `PriceWatchErrorCodes.cs`): camelCase
// `PriceWatchAlertView`, `Alerts/Mine` and `Alerts` with `status`/`competitor`/`category`, Accept with no body, Dismiss
// `{ reason, note }`, refusals HTTP 400 with `PWT-` codes. Nothing GUESSED. Still owed: the dev walk on PriceWatch_Dev.
//
//   1. a manager (PriceWatch:03 + :06): the page opens on the Alerts tab; Mine is read by default (`Alerts/Mine`,
//      status=live); the rows are ranked by value at risk whatever order they arrive in; every built tab it may open
//      shows (Alerts, Grid, Matching, Feed health — no Index without Analytics:03).
//   2. a NOT_SET floor reads "Awaiting cost" with the lowest competitor price as a fact; no profitability verdict.
//   3. Dismiss: disabled without a reason; OTHER without a note stays disabled and says why; with a note it sends
//      `{ reason: 'OTHER', note }` trimmed. WRONG_MATCH warns that the product match is broken too.
//   4. Accept refused with PWT-00040 (the alert moved): the refusal shows in the accept dialog with its code and the list
//      is read again. (oms 1054: Accept opens a dialog with an optional note; the dismissal reasons are the server's —
//      `GET PriceWatch/Reasons?kind=ALERT_DISMISSAL` — and a retired one, STRATEGIC, is never offered.)
//   5. All reads `Alerts`; the competitor filter sends `competitor`.
//   6. a viewer (PriceWatch:03 only): the price alerts show, no Accept / Dismiss.
//   7. no View grant (PriceWatch:06 only): the denial, no tab strip, no PriceWatch read.
//   8. RTL (oms.locale = ar): renders, no raw keys. No page errors anywhere.
//   9. 938 default tab (PriceWatch:03 + :06 + Analytics:03): own OPEN alerts → Alerts, pinned as ?tab=alerts, and it
//      stays on Alerts after a Dismiss leaves no OPEN alert behind; no OPEN alert → Index, pinned as ?tab=index.
//
//   1. run the app:  npx vite --port 5199
//   2. node tools/price-command-center-drive.mjs
import { createRequire } from 'node:module'
import { permissions } from './permissions-stub.mjs'
const require = createRequire(new URL('../package.json', import.meta.url))
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5199}`
const ROOT = BASE + '/analytics/price-command-center'

const results = []
const check = (name, pass, detail = '') => {
  results.push({ name, pass })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`)
}
const envelope = (data) => ({
  status: 200,
  contentType: 'application/json',
  body: JSON.stringify({ statusCode: 200, success: true, message: '', errors: [], data }),
})
const refusal = (code, message) => ({
  status: 400,
  contentType: 'application/json',
  body: JSON.stringify({ statusCode: 400, success: false, message, errors: [{ errorMessage: message, errorCode: code, internalErrorCode: '' }], data: null }),
})
const strip = (s) => s.replace(/[\u2066-\u2069]/g, '')

const alert = (over) => ({
  alertId: 'A-1', materialNumber: '100012345', competitorCode: 'NAHDI', matchId: 'M-1', listingId: 'L-1',
  status: 'OPEN', isLive: true, categoryCode: 'A004', thresholdPercent: 5, currency: 'SAR',
  ourBasicPrice: 25, ourEffectivePrice: 22.5, ourPriceDay: '2026-11-21',
  theirRegularPrice: 21, theirOfferPrice: 19.95, theirPrice: 19.95, sellerName: 'Nahdi Online',
  observedAt: '2026-11-21T08:15:00', previousObservedAt: null, gapAmount: 2.55, gapPercent: 11.33,
  thirtyDayUnits: 400, unitsSource: 'SALES', valueAtRisk: 1020, recommendedPrice: 19.95, recommendedFrom: 'NAHDI',
  floorStatus: 'NOT_SET', floorText: 'floor not set', openedAt: '2026-11-21T08:20:00', updatedAt: '2026-11-21T08:20:00',
  resolvedAt: null, resolvedReason: '', dismissedAtGapPercent: 0, categoryManager: 'CM01', ownerUserId: 'msartawi',
  ...over,
})
// Deliberately NOT in value-at-risk order: the client ranks them.
const MINE = [
  alert({ alertId: 'A-small', materialNumber: '100000001', valueAtRisk: 80, gapPercent: 6.1 }),
  alert({ alertId: 'A-big', materialNumber: '100000002', valueAtRisk: 5400, gapPercent: 14.2, competitorCode: 'AMAZON_SA', recommendedFrom: 'AMAZON_SA', theirOfferPrice: null, theirPrice: 21 }),
  alert({ alertId: 'A-mid', materialNumber: '100000003', valueAtRisk: 1020 }),
  alert({
    alertId: 'A-taken', materialNumber: '100000004', valueAtRisk: 300, status: 'ACCEPTED',
    // oms 1054: an accept with no note, its price not changed within the limit, and an earlier dismissal it came back over.
    decision: { eventType: 'ACCEPTED', by: 'msartawi', at: '2026-11-01T09:00:00', reason: null, note: '' },
    priceSet: { acceptedAt: '2026-11-01T09:00:00', proposedPrice: 19.95, priceSet: null, priceSetDay: null, daysTaken: null, changed: null, acceptedNotChanged: true, gapClosedBy: '' },
    earlierDismissal: { dismissedAt: '2026-10-02T11:00:00', reason: 'FLASH_SALE', gapPercent: 6 },
  }),
]
const ALL = [...MINE, alert({ alertId: 'A-other', materialNumber: '100000009', valueAtRisk: 700, categoryManager: '', ownerUserId: '' })]
const COVERAGE = [
  { competitorCode: 'AMAZON_SA', competitorName: 'Amazon SA', watched: 500, exact: 120, comparable: 30, notCarried: 10, open: 340 },
  { competitorCode: 'NAHDI', competitorName: 'Nahdi', watched: 500, exact: 300, comparable: 20, notCarried: 5, open: 175 },
]

const browser = await chromium.launch(process.env.DRIVE_CHANNEL ? { channel: process.env.DRIVE_CHANNEL } : {})

async function open(keys, { dir = 'ltr', mine = () => MINE } = {}) {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } })
  const page = await context.newPage()
  const errors = []
  const calls = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && !/status of 4\d\d/.test(m.text()) && errors.push(m.text()))
  await page.addInitScript((d) => {
    localStorage.setItem('oms.locale', d === 'rtl' ? 'ar' : 'en')
  }, dir)
  await page.route('**/api/**', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    const path = url.pathname.split('/api/')[1]
    calls.push({ path, params: Object.fromEntries(url.searchParams), body: req.postData() })
    if (path === 'Auth/Me') return route.fulfill(envelope({ authenticated: true, userId: 'msartawi', currentStoreCode: '1001' }))
    if (path === 'Auth/Permissions') return route.fulfill(permissions(keys))
    // The app shell's own reads (the report catalogue and its job tray) are lists.
    if (path === 'Reports/Catalogue' || path === 'Reports/Jobs') return route.fulfill(envelope([]))
    if (path === 'PriceWatch/Matching/Coverage') return route.fulfill(envelope(COVERAGE))
    if (path === 'PriceWatch/Alerts/Mine') return route.fulfill(envelope(mine()))
    if (path === 'PriceWatch/Reasons' || path === 'PriceWatch/Reasons/All') return route.fulfill(envelope(REASONS))
    if (/^PriceWatch\/Alerts\/[^/]+\/History$/.test(path)) return route.fulfill({ status: 404, contentType: 'text/plain', body: '' })
    if (path === 'Analytics/Query') return route.fulfill(envelope({ columns: [], rows: [] }))
    if (path === 'PriceWatch/Alerts') {
      const c = url.searchParams.get('competitor')
      return route.fulfill(envelope(c ? ALL.filter((a) => a.competitorCode === c) : ALL))
    }
    if (path === 'PriceWatch/Alerts/A-big/Accept')
      return route.fulfill(refusal('PWT-00040', "Price alert 'A-big' changed since it was read; reload and decide again."))
    if (/^PriceWatch\/Alerts\/[^/]+\/Dismiss$/.test(path)) {
      const body = JSON.parse(req.postData() || '{}')
      return route.fulfill(envelope({ ...MINE[0], status: 'DISMISSED', ...body }))
    }
    return route.fulfill(envelope({}))
  })
  return { page, context, errors, calls }
}

/** oms 1054: the active dismissal reasons as BO 4925 seeds them (STRATEGIC is retired, so absent). */
const REASONS = [
  { reasonCode: 'WRONG_MATCH', family: 'FIGURES_WRONG', nameEn: 'Wrong product match', nameAr: 'مطابقة منتج خاطئة' },
  { reasonCode: 'FLASH_SALE', family: 'TIMING', nameEn: 'Flash sale', nameAr: 'تخفيض خاطف' },
  { reasonCode: 'SUPPLIER_AGREEMENT', family: 'BUSINESS_KNOWS_BETTER', nameEn: 'Supplier agreement', nameAr: 'اتفاقية مع المورد' },
  { reasonCode: 'OTHER', family: 'OTHER', nameEn: 'Other', nameAr: 'أخرى' },
]

const rawKey = (text) => text.match(/\b(?:price-command-center:)?(?:alerts|dismiss|tabs|access|menu)\.[a-zA-Z.-]+\b/)

try {
  // ── 1–5: a manager ──
  {
    const { page, context, errors, calls } = await open(['PriceWatch:03', 'PriceWatch:06'])
    await page.goto(ROOT)
    await page.waitForSelector('[data-alert-row]')
    const body = strip(await page.locator('body').innerText())
    check('1. the page opens titled "Price command center"', body.includes('Price command center'))
    check('1. the Alerts tab is open', (await page.locator('[data-tab-panel]').getAttribute('data-tab-panel')) === 'alerts')
    const tabs = await page.locator('[role="tablist"] [data-tab]').evaluateAll((els) => els.map((e) => e.getAttribute('data-tab')))
    check('1. every built tab it may open shows, in strip order', JSON.stringify(tabs) === JSON.stringify(['alerts', 'grid', 'matching', 'feed-health', 'protected']), JSON.stringify(tabs))
    const mine = calls.find((c) => c.path === 'PriceWatch/Alerts/Mine')
    check('1. Mine is read by default, live', !!mine && mine.params.status === 'live' && !calls.some((c) => c.path === 'PriceWatch/Alerts'), JSON.stringify(mine?.params))
    check('1. the open tab is pinned in the URL', new URL(page.url()).searchParams.get('tab') === 'alerts', page.url())
    check('1. the Mine chip is pressed', (await page.locator('[data-alert-scope="mine"]').getAttribute('aria-pressed')) === 'true')
    const order = await page.locator('[data-alert-row]').evaluateAll((els) => els.map((e) => e.getAttribute('data-alert-row')))
    check('1. ranked by value at risk', JSON.stringify(order) === JSON.stringify(['A-big', 'A-mid', 'A-taken', 'A-small']), JSON.stringify(order))

    // 2. awaiting cost
    const rec = strip(await page.locator('[data-alert-row="A-mid"] [data-alert-recommended]').innerText())
    check('2. a NOT_SET floor reads "Awaiting cost"', rec.includes('Awaiting cost'), rec)
    check('2. …with the lowest competitor price as a fact', rec.includes('19.95') && rec.includes('NAHDI'), rec)
    check('2. no profitability verdict, no server floor text', !/profitab|can.t match|floor not set/i.test(body))
    check('6a. Accept / Dismiss only on the open price alerts',
      (await page.locator('[data-alert-accept]').count()) === 3 && (await page.locator('[data-alert-accept="A-taken"]').count()) === 0)

    // 3. dismiss
    await page.click('[data-alert-dismiss="A-mid"]')
    const dlg = page.locator('dialog')
    const confirm = dlg.locator('[data-dismiss-confirm]')
    check('3. Dismiss is disabled without a reason', await confirm.isDisabled())
    check('3. …and says why', strip(await dlg.innerText()).includes('Pick a reason.'))
    const offered = await dlg.locator('[data-dismiss-reason] option').evaluateAll((els) => els.map((e) => e.getAttribute('value')).filter(Boolean))
    check('3. the reasons are the server’s, the retired one absent', JSON.stringify(offered) === JSON.stringify(REASONS.map((r) => r.reasonCode)), JSON.stringify(offered))
    await dlg.locator('[data-dismiss-reason]').selectOption('WRONG_MATCH')
    check('3. WRONG_MATCH warns the product match is broken too', strip(await dlg.innerText()).includes('Also breaks the product match'))
    await dlg.locator('[data-dismiss-reason]').selectOption('OTHER')
    check('3. OTHER without a note stays disabled', await confirm.isDisabled())
    check('3. …and says it needs a note', strip(await dlg.innerText()).includes('Other needs a note.'))
    await dlg.locator('[data-dismiss-note]').fill('   ')
    check('3. a blank note is no note', await confirm.isDisabled())
    await dlg.locator('[data-dismiss-note]').fill('  Supplier promo ends Friday  ')
    check('3. with a note Dismiss is enabled', await confirm.isEnabled())
    await confirm.click()
    await page.waitForSelector('text=Price alert dismissed.')
    const sent = calls.find((c) => c.path === 'PriceWatch/Alerts/A-mid/Dismiss')
    check('3. sends { reason: OTHER, note } trimmed', sent && sent.body === JSON.stringify({ reason: 'OTHER', note: 'Supplier promo ends Friday' }), sent?.body)
    check('3. the dialog closes', (await page.locator('dialog').count()) === 0)

    // 4. accept refused, the alert moved
    const reads = calls.filter((c) => c.path === 'PriceWatch/Alerts/Mine').length
    await page.click('[data-alert-accept="A-big"]')
    const acceptDlg = page.locator('dialog')
    check('4. Accept opens with an optional note, and may be sent empty', await acceptDlg.locator('[data-accept-confirm]').isEnabled())
    await acceptDlg.locator('[data-accept-confirm]').click()
    await page.waitForSelector('[data-accept-refusal="PWT-00040"]')
    const after = strip(await page.locator('body').innerText())
    check('4. the refusal shows with its code', after.includes('PWT-00040') && after.includes('The decision was refused.'))
    check('4. …saying the list was reloaded', after.includes('changed since it was read'))
    await page.waitForTimeout(300)
    check('4. the price alerts are read again', calls.filter((c) => c.path === 'PriceWatch/Alerts/Mine').length > reads)
    const accepted = calls.find((c) => c.path === 'PriceWatch/Alerts/A-big/Accept')
    check('4. Accept is a POST to the alert with its note', !!accepted && accepted.body === JSON.stringify({ note: '' }), accepted?.body)
    await acceptDlg.locator('button', { hasText: 'Cancel' }).click()

    // 1054: the decisions around an accepted alert, in words; the history route switched off (404) leaves no panel.
    check('1054. the row says it came back after a dismissal', (await page.locator('[data-alert-row="A-taken"] [data-alert-mark="came-back"]').count()) === 1)
    await page.click('[data-alert-details-toggle="A-taken"]')
    await page.waitForSelector('[data-alert-details="A-taken"]')
    const details = strip(await page.locator('[data-alert-details="A-taken"]').innerText())
    check('1054. "accepted, not changed" in words', details.includes('Accepted, not changed'), details.slice(0, 200))
    check('1054. the earlier dismissal names its reason', details.includes('Flash sale'), details.slice(0, 300))
    await page.waitForTimeout(500)
    check('1054. no history panel while its route is switched off', (await page.locator('[data-alert-history]').count()) === 0)
    await page.setViewportSize({ width: 1024, height: 768 })
    check('1054. no sideways scroll at 1024 with the details open', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth))
    await page.setViewportSize({ width: 1600, height: 1000 })

    // 5. All + competitor
    await page.click('[data-alert-scope="all"]')
    await page.waitForSelector('[data-alert-row="A-other"]')
    check('5. All reads Alerts', calls.some((c) => c.path === 'PriceWatch/Alerts' && c.params.status === 'live'))
    await page.locator('[data-alert-competitor]').selectOption('AMAZON_SA')
    await page.waitForFunction(() => document.querySelectorAll('[data-alert-row]').length === 1)
    check('5. the competitor filter sends competitor', calls.some((c) => c.path === 'PriceWatch/Alerts' && c.params.competitor === 'AMAZON_SA'))
    const all = strip(await page.locator('body').innerText())
    check('1–5. no raw i18n keys', !rawKey(all), String(rawKey(all)))
    check('1–5. no page errors', errors.length === 0, errors.join(' | '))
    await page.screenshot({ path: 'tools/.price-command-center-shots/manager.png', fullPage: true }).catch(() => {})
    await context.close()
  }

  // ── 6: a viewer ──
  {
    const { page, context, errors } = await open(['PriceWatch:03'])
    await page.goto(ROOT)
    await page.waitForSelector('[data-alert-row]')
    check('6. a viewer sees the price alerts', (await page.locator('[data-alert-row]').count()) === 4)
    check('6. …with no Accept or Dismiss', (await page.locator('[data-alert-accept], [data-alert-dismiss]').count()) === 0)
    check('6. no page errors', errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // ── 7: no View grant ──
  {
    const { page, context, calls } = await open(['PriceWatch:06', 'Analytics:03'])
    await page.goto(ROOT)
    await page.waitForSelector('text=No access to the price command center')
    check('7. Manage alone shows the denial', true)
    check('7. …with no tab strip', (await page.locator('[role="tablist"]').count()) === 0)
    check('7. …and no PriceWatch read', !calls.some((c) => c.path.startsWith('PriceWatch/')))
    check('7. the menu offers no price command center', (await page.locator('a[href="/analytics/price-command-center"]').count()) === 0)
    await context.close()
  }

  // ── 8: RTL ──
  {
    const { page, context, errors } = await open(['PriceWatch:03', 'PriceWatch:06'], { dir: 'rtl' })
    await page.goto(ROOT)
    await page.waitForSelector('[data-alert-row]')
    const text = strip(await page.locator('body').innerText())
    check('8. RTL renders the price alerts', (await page.locator('[data-alert-row]').count()) === 4)
    check('8. RTL: no raw i18n keys', !rawKey(text), String(rawKey(text)))
    check('8. RTL: no page errors', errors.length === 0, errors.join(' | '))
    await page.screenshot({ path: 'tools/.price-command-center-shots/rtl.png', fullPage: true }).catch(() => {})
    await context.close()
  }

  // ── 9: 938's default tab, decided once ──
  {
    // One OPEN alert of the user's own; once dismissed, Mine answers with none OPEN.
    let dismissed = false
    const own = () => (dismissed ? [alert({ alertId: 'A-only', status: 'DISMISSED' })] : [alert({ alertId: 'A-only' })])
    const { page, context, errors, calls } = await open(['PriceWatch:03', 'PriceWatch:06', 'Analytics:03'], { mine: own })
    page.on('request', (r) => r.url().includes('/A-only/Dismiss') && (dismissed = true))
    await page.goto(ROOT)
    await page.waitForSelector('[data-alert-row="A-only"]')
    const tabs = await page.locator('[role="tablist"] [data-tab]').evaluateAll((els) => els.map((e) => e.getAttribute('data-tab')))
    check('9. with Analytics:03 every tab shows, Index first', JSON.stringify(tabs) === JSON.stringify(['index', 'alerts', 'grid', 'matching', 'feed-health', 'protected']), JSON.stringify(tabs))
    check('9. own OPEN alerts open Alerts', (await page.locator('[data-tab-panel]').getAttribute('data-tab-panel')) === 'alerts')
    check('9. …asked at the server’s largest take', calls.some((c) => c.path === 'PriceWatch/Alerts/Mine' && c.params.take === '500'))
    check('9. …and pinned as ?tab=alerts', new URL(page.url()).searchParams.get('tab') === 'alerts', page.url())
    await page.click('[data-alert-dismiss="A-only"]')
    await page.locator('dialog [data-dismiss-reason]').selectOption('FLASH_SALE')
    await page.locator('dialog [data-dismiss-confirm]').click()
    await page.waitForSelector('text=Price alert dismissed.')
    await page.waitForTimeout(500)
    check('9. after the Dismiss leaves no OPEN alert, the page stays on Alerts',
      (await page.locator('[data-tab-panel]').getAttribute('data-tab-panel')) === 'alerts' && new URL(page.url()).searchParams.get('tab') === 'alerts')
    check('9. no page errors (alerts)', errors.length === 0, errors.join(' | '))
    await context.close()
  }
  {
    const { page, context, errors } = await open(['PriceWatch:03', 'Analytics:03'], { mine: () => [alert({ alertId: 'A-done', status: 'ACCEPTED' })] })
    await page.goto(ROOT)
    await page.waitForSelector('[data-tab-panel="index"]')
    check('9. no own OPEN alert opens Index', true)
    await page.waitForFunction(() => new URL(location.href).searchParams.get('tab') === 'index').catch(() => {})
    check('9. …pinned as ?tab=index', new URL(page.url()).searchParams.get('tab') === 'index', page.url())
    check('9. no page errors (index)', errors.length === 0, errors.join(' | '))
    await context.close()
  }
} catch (e) {
  check('drive ran to the end', false, String(e))
} finally {
  await browser.close()
}

const failed = results.filter((r) => !r.pass).length
console.log(`\n${results.length - failed}/${results.length} passed`)
process.exit(failed ? 1 : 0)
