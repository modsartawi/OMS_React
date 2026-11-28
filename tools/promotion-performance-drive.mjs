// BackOffice spec 4504, ticket 4509 — drive of the Promotion performance page against stubs shaped as BO
// `PromotionSearchService` / `PromotionReadingService` answer (`src/core/models/promotion-performance.ts`).
// Manual tool, not a CI gate: `VITE_PROMOTION_PERFORMANCE=on npx vite --port 5199` in one shell, then
// `DRIVE_SHOTS=<folder> node tools/promotion-performance-drive.mjs` in another. Figures are made up.
//
// Scenarios: the find box resolves a bonus buy number and a promotion number; Read as moves the URL; the Promotions
// menu with its greyed Spec B places; screenshots EN/AR × light/dark at 1440 wide.
import { createRequire } from 'node:module'
import { permissions } from './permissions-stub.mjs'
const require = createRequire(new URL('../package.json', import.meta.url))
const { chromium } = require('playwright')

const BASE = `http://localhost:${process.env.DRIVE_PORT || 5199}`
const ROOT = BASE + '/analytics/promotions/performance'
const SHOTS = process.env.DRIVE_SHOTS || '.'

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
const strip = (s) => s.replace(/[⁦-⁩]/g, '')

const BB = {
  kind: 'bonus_buy', scope: 'this', key: '500812', name: 'Panadol Extra 24s — buy 1 get 1', promotionNumber: 'PR-2026-1184',
  validFrom: '2026-11-10', validTo: '2026-11-30', running: true, bonusBuys: 1, type: 'buy_x_get_y_free',
  typeEn: 'Buy X get Y free', typeAr: 'اشترِ واحصل مجاناً', ruleLabelEn: '1+1', ruleLabelAr: '1+1', match: 'exact',
}
const PR = {
  ...BB, scope: 'promotion_number', key: 'PR-2026-1184', name: '', validFrom: '2026-11-08', bonusBuys: 3, type: 'mixed',
  typeEn: 'Mixed', typeAr: 'مختلط', ruleLabelEn: '', ruleLabelAr: '',
}
const RECENT = [
  BB,
  PR,
  { ...BB, key: '500901', name: 'Baby wipes 2+1', promotionNumber: '', validFrom: '2026-11-20', validTo: '2026-12-05', ruleLabelEn: '2+1', ruleLabelAr: '2+1', match: 'listed' },
  { ...BB, key: '500640', name: 'Vitamin C 20 % off', promotionNumber: '', validFrom: '2026-10-24', validTo: '2026-10-29', running: false, type: 'percent_off', typeEn: 'Percent off', typeAr: 'خصم بنسبة', ruleLabelEn: '20 %', ruleLabelAr: '20 %', match: 'listed' },
  { ...BB, key: '489930', name: 'Immunity 2nd at 50 %', promotionNumber: '', validFrom: '2026-10-12', validTo: '2026-10-31', running: false, type: 'buy_x_get_y_discounted', typeEn: 'Buy X get Y discounted', typeAr: 'اشترِ واحصل بخصم', ruleLabelEn: '2nd at 50 %', ruleLabelAr: 'الثانية بخصم 50 %', match: 'listed' },
]
const search = (text) => {
  const q = text.trim().toLowerCase()
  if (!q) return { text, matches: RECENT, more: false }
  const hits = [PR, BB, ...RECENT.slice(2)].filter((m) => m.key.toLowerCase().includes(q) || m.name.toLowerCase().includes(q))
  return { text, matches: hits, more: false }
}
const reading = (body) => {
  const number = body.scope === 'promotion_number'
  const found = number ? PR : BB
  return {
    subject: { kind: 'bonus_buy', key: found.key, scope: body.scope }, reading: 'summary', from: body.from, to: '2026-11-27',
    daysRun: number ? 20 : 18,
    header: {
      type: found.type, typeEn: found.typeEn, typeAr: found.typeAr, ruleLabelEn: found.ruleLabelEn || null, ruleLabelAr: found.ruleLabelAr || null,
      depthBand: '30-40',
      types: number
        ? [
            { type: 'buy_x_get_y_free', en: 'Buy X get Y free', ar: 'اشترِ واحصل مجاناً', salesValue: 61000, share: 0.61 },
            { type: 'buy_x_get_y_discounted', en: 'Buy X get Y discounted', ar: 'اشترِ واحصل بخصم', salesValue: 27000, share: 0.27 },
            { type: 'percent_off', en: 'Percent off', ar: 'خصم بنسبة', salesValue: 12000, share: 0.12 },
          ]
        : [],
      name: found.name, promotionNumber: found.promotionNumber, bonusBuys: found.bonusBuys, validFrom: found.validFrom, validTo: found.validTo,
      running: true, dayOfRun: number ? 20 : 18, daysTotal: number ? 23 : 21, coveredItems: null,
    },
    summary: {
      salesValue: 154800, units: 6120, discount: 61900, invoices: 4210, stores: 214, discountDepth: 0.2856, discountPerInvoice: 14.7,
      salesPerDay: 8600, salesPerStorePerDay: 40.19, unitsPerDay: 340, unitsPerStorePerDay: 1.59, discountPerDay: 3438.89,
      discountPerStorePerDay: 16.07, invoicesPerDay: 233.9, invoicesPerStorePerDay: 1.09,
    },
    notes: [{ key: 'on-sales-not-profit', en: 'Read on sales, not profit: the figures are sales and discount including VAT.', ar: 'القراءة على المبيعات لا على الربح: الأرقام مبيعات وخصم شاملة ضريبة القيمة المضافة.' }],
  }
}

const browser = await chromium.launch(process.env.DRIVE_CHANNEL ? { channel: process.env.DRIVE_CHANNEL } : {})

async function open(dark) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  const page = await context.newPage()
  const errors = []
  const calls = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && !/status of 4\d\d/.test(m.text()) && errors.push(m.text()))
  await page.addInitScript((dark) => {
    localStorage.setItem('oms.darkMode', String(dark))
    localStorage.setItem('oms.railExpanded', 'true')
  }, dark)
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    const path = url.pathname.split('/api/')[1]
    const body = route.request().postDataJSON?.() ?? null
    calls.push({ path, params: Object.fromEntries(url.searchParams), body })
    if (path === 'Auth/Me') return route.fulfill(envelope({ authenticated: true, userId: 'drive', currentStoreCode: '1001' }))
    if (path === 'Auth/Permissions') return route.fulfill(permissions(['Analytics:03']))
    if (path === 'Analytics/Promotion/Search') return route.fulfill(envelope(search(url.searchParams.get('text') ?? '')))
    if (path === 'Analytics/Promotion/Read') return route.fulfill(envelope(reading(body)))
    return route.fulfill(envelope({}))
  })
  return { page, context, errors, calls }
}

try {
  // 1. The find box: a bonus buy number, then a promotion number.
  {
    const { page, context, errors, calls } = await open(false)
    await page.goto(ROOT)
    await page.waitForSelector('[data-pp-recent-row]')
    const menu = strip(await page.locator('nav').first().innerText())
    check('menu: Promotions with Promotion performance and the three greyed places', ['Promotions', 'Promotion performance', 'Promotion types compared', 'A period judged', 'Discount with no promotion number'].every((w) => menu.includes(w)))
    check('menu: three greyed places, none a link', (await page.locator('[data-menu-greyed]').count()) === 3)
    await page.fill('[data-pp-find-input]', '500812')
    await page.waitForSelector('[data-pp-match="500812"]')
    await page.keyboard.press('Enter')
    await page.waitForSelector('[data-pp-tile="depth"]')
    check('find: a bonus buy number opens it', page.url().includes('bb=500812') && page.url().includes('pr=PR-2026-1184'), page.url())
    check('find: the reading is asked by the bonus buy over its dates', calls.some((c) => c.path === 'Analytics/Promotion/Read' && c.body?.key === '500812' && c.body?.from === '2026-11-10'))
    await page.click('[data-pp-scope-option="promotion_number"]')
    await page.waitForSelector('[data-pp-header][data-pp-scope="promotion_number"]')
    check('Read as: the URL says the promotion number', page.url().includes('as=number'), page.url())
    check('Read as: the reading is asked by the number', calls.some((c) => c.path === 'Analytics/Promotion/Read' && c.body?.key === 'PR-2026-1184' && c.body?.scope === 'promotion_number'))
    await page.goto(ROOT)
    await page.fill('[data-pp-find-input]', 'PR-2026')
    await page.waitForSelector('[data-pp-match="PR-2026-1184"]')
    await page.click('[data-pp-match="PR-2026-1184"]')
    await page.waitForSelector('[data-pp-header][data-pp-scope="promotion_number"]')
    check('find: a promotion number opens in promotion-number mode', page.url().endsWith('?pr=PR-2026-1184&lang=en'), page.url())
    check('no page errors', errors.length === 0, errors.join(' | '))
    await context.close()
  }

  // 2. Screenshots: EN/AR × light/dark, a bonus buy read as itself.
  for (const lang of ['en', 'ar'])
    for (const dark of [false, true]) {
      const { page, context, errors } = await open(dark)
      await page.goto(`${ROOT}?bb=500812&pr=PR-2026-1184&lang=${lang}`)
      await page.waitForSelector('[data-pp-tile="depth"]')
      const dir = await page.locator('[data-pp-page]').getAttribute('dir')
      check(`${lang}/${dark ? 'dark' : 'light'}: direction`, dir === (lang === 'ar' ? 'rtl' : 'ltr'), dir)
      check(`${lang}/${dark ? 'dark' : 'light'}: dark mode as asked`, (await page.evaluate(() => document.documentElement.classList.contains('dark'))) === dark)
      await page.screenshot({ path: `${SHOTS}/4509-${lang}-${dark ? 'dark' : 'light'}.png`, fullPage: true })
      check(`${lang}/${dark ? 'dark' : 'light'}: no page errors`, errors.length === 0, errors.join(' | '))
      await context.close()
    }
} finally {
  await browser.close()
}
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
