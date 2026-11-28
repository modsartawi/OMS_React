// BackOffice spec 4504, ticket 4509 — drive of the Promotion performance page against stubs shaped as BO
// `PromotionSearchService` / `PromotionReadingService` answer (`src/core/models/promotion-performance.ts`).
// Manual tool, not a CI gate: `VITE_PROMOTION_PERFORMANCE=on npx vite --port 5199` in one shell, then
// `DRIVE_SHOTS=<folder> node tools/promotion-performance-drive.mjs` in another. Figures are made up.
//
// Scenarios: the find box resolves a bonus buy number and a promotion number; Read as moves the URL; the Promotions
// menu with its greyed Spec B places; screenshots EN/AR × light/dark at 1440 wide. 4513: the Against another run tab —
// a suggestion picked lands in the URL and as a column, "name any other promotion", All measures, the length switch,
// the chart's metric switch; screenshots 4513-*.png. 4511: the Uplift tab — a bonus buy opens on it, the baseline picker
// (last year struck out: before the item sales history), the verdict tile following the picked baseline, the warnings
// once under the tiles, the custom range refused before the history; screenshots 4511-*.png.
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
// 4516: a coupon campaign (its code CL-0042 typed opens it with the code), and the bank card campaigns' pick list.
const COUPON = {
  ...BB, kind: 'coupon', key: 'OMS000000604', name: 'Welcome back 15 SAR', promotionNumber: '', validFrom: '2026-10-09', validTo: '2026-12-31',
  bonusBuys: 0, type: '', typeEn: '', typeAr: '', ruleLabelEn: '', ruleLabelAr: '',
}
const BANKS = [
  { ...COUPON, kind: 'bank_card', key: 'BLUEWEEK-2026', name: 'Al Rajhi Blue Week 2026', validFrom: '2026-10-25', validTo: '2026-11-01', running: false, bank: 'Al Rajhi', channels: 'both', match: 'listed' },
  { ...COUPON, kind: 'bank_card', key: 'ALINMA-ONLINE-2026', name: 'Alinma 15% online, Sep-Oct 2026', validFrom: '2026-09-30', validTo: '2026-10-07', running: false, bank: 'Alinma', channels: 'online', match: 'listed' },
]
const search = (text, kind) => {
  const q = text.trim().toLowerCase()
  if (kind === 'bank_card' && !q) return { text, matches: BANKS, more: false }
  if (!q) return { text, matches: RECENT, more: false }
  if (q === 'cl-0042') return { text, matches: [{ ...COUPON, code: 'CL-0042' }], more: false }
  const hits = [PR, BB, ...RECENT.slice(2), COUPON, ...BANKS].filter((m) => m.key.toLowerCase().includes(q) || m.name.toLowerCase().includes(q))
  return { text, matches: hits, more: false }
}
const count = (key, en, ar, n) => ({ key, en, ar, count: n })
const kindReading = (body) => {
  const base = reading({ ...body, scope: 'this' })
  const found = body.kind === 'coupon' ? COUPON : BANKS.find((b) => b.key === body.key) ?? BANKS[0]
  const header = { ...base.header, type: null, typeEn: null, typeAr: null, ruleLabelEn: null, ruleLabelAr: null, depthBand: '10-20', types: [], name: found.name, promotionNumber: '', bonusBuys: 0, validFrom: found.validFrom, validTo: found.validTo, running: found.running }
  const subject = { kind: body.kind, key: body.key, scope: 'this' }
  if (body.kind === 'bank_card')
    return { ...base, subject, header, notes: [...base.notes, { key: 'no-uplift-bank-card', en: 'No uplift for a bank card discount: it applies to the whole basket, not to covered items. Read it run against run.', ar: 'لا يُقاس أثر خصم بطاقة البنك: يُطبَّق على السلة كاملة لا على أصناف بعينها. اقرأه بمقارنة دورة بدورة.' }] }
  return {
    ...base, subject, header,
    noUplift: { key: 'no-uplift-coupon', en: 'No uplift for a coupon: a coupon is a reason to visit, not a list of covered items, so it is read run against run.', ar: 'لا قياس للأثر الإضافي للقسيمة: القسيمة سبب للزيارة وليست قائمة أصناف مشمولة، لذا تُقرأ بمقارنة حملة بأخرى.' },
    coupon: {
      template: COUPON.key, name: COUPON.name, material: 'COUP1100', shape: 'code_list', codesIssued: 12000, codesUsed: 3140, redemptionRate: 0.2617,
      netRedemptions: 3092, redemptions: 3140, refunds: 48, cap: null, usesToDate: null, capUsedShare: null,
      refusedTries: [count('already_used', 'Already used', 'مستخدم مسبقاً', 214), count('not_valid', 'Not valid on the day', 'غير صالح في ذلك اليوم', 61), count('unknown_code', 'Unknown code', 'رمز غير معروف', 37)],
      refusedTriesTotal: 312,
      mismatches: [
        count('burned_on_voided_sale', 'Burned on a voided sale', 'استُهلك على بيع ملغى', 9),
        count('no_receipt_found', 'No receipt found', 'لم يُعثر على إيصال', 4),
        count('burned_with_no_discount', 'Burned with no discount', 'استُهلك دون خصم', 2),
        count('reversed_discount_kept', 'Reversed, discount kept', 'أُلغي والخصم باقٍ', 1),
        count('discount_with_no_redemption', 'Discount with no redemption', 'خصم بلا استرداد', 0),
      ],
      online: [{ channel: 'own_app_web', invoices: 410, discount: 6150 }, { channel: 'call_center', invoices: 55, discount: 825 }],
      code: body.code ? { code: body.code, netRedemptions: 1, refusedTries: 2 } : null,
    },
  }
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

// 4513: the runs reading (BO 4512's shape). Each pick is a column; the run open is still going, so first N days.
const SUGGESTIONS = [
  { kind: 'bonus_buy', key: '498220', scope: 'this', name: 'Panadol Extra 24s — buy 1 get 1', from: '2025-11-12', to: '2025-12-02', itemsShared: 1, reason: { key: 'same-promotion-number', en: 'Same promotion number', ar: 'رقم العرض نفسه' } },
  { kind: 'bonus_buy', key: '476105', scope: 'this', name: 'Panadol Extra 24s — buy 1 get 1', from: '2025-03-02', to: '2025-03-25', itemsShared: 1, reason: { key: 'same-name', en: 'Same name', ar: 'الاسم نفسه' } },
  { kind: 'bonus_buy', key: '489930', scope: 'this', name: 'Immunity 2nd at 50 %', from: '2026-10-12', to: '2026-10-31', itemsShared: 0.62, reason: { key: 'items-shared', en: '62 % of items shared', ar: '62٪ من الأصناف مشتركة' } },
]
const RUNS = {
  '500812': { name: BB.name, sales: 40.19, stores: 214, from: '2026-11-10', whole: 18, running: true, wf: 14 },
  '498220': { name: SUGGESTIONS[0].name, sales: 33.6, stores: 188, from: '2025-11-12', whole: 21, running: false, wf: 17 },
  '476105': { name: SUGGESTIONS[1].name, sales: 28.1, stores: 176, from: '2025-03-02', whole: 24, running: false, wf: 0 },
  '489930': { name: SUGGESTIONS[2].name, sales: 22.4, stores: 160, from: '2026-10-12', whole: 20, running: false, wf: 0 },
  '500640': { name: 'Vitamin C 20 % off', sales: 12.4, stores: 98, from: '2026-10-24', whole: 6, running: false, wf: 0 },
}
const runOf = (k) => RUNS[k] ?? { name: '', sales: 36.2, stores: 220, from: '2026-11-08', whole: 20, running: true, wf: 16 }
const day = (from, n) => new Date(Date.parse(from + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10)
const runsReading = (body) => {
  const keys = [body.key, ...(body.against ?? []).map((p) => p.key)]
  const firstN = body.length !== 'whole'
  const n = Math.min(...keys.map((k) => runOf(k).whole))
  const headline = (r) => [r.sales, r.sales / 25, r.sales / 37, r.sales * 0.4, 0.2856, 14.7]
  const head = headline(runOf(body.key))
  const measures = ['sales_per_store_per_day', 'units_per_store_per_day', 'invoices_per_store_per_day', 'discount_per_store_per_day', 'discount_depth', 'discount_per_invoice']
  const columns = keys.map((k, i) => {
    const r = runOf(k)
    const days = firstN ? n : r.whole
    const thin = days < 7
    const values = headline(r)
    return {
      subject: { kind: 'bonus_buy', key: k, scope: 'this' }, name: r.name, from: r.from, to: day(r.from, days - 1), daysRun: days, wholeDays: r.whole, running: r.running, tooLittleToJudge: thin,
      summary: { salesValue: r.sales * r.stores * days, units: 6120, discount: 61900, invoices: 4210, stores: r.stores, discountDepth: 0.2856, discountPerInvoice: 14.7, salesPerDay: r.sales * r.stores, salesPerStorePerDay: r.sales, unitsPerDay: 340, unitsPerStorePerDay: r.sales / 25, discountPerDay: 3438.89, discountPerStorePerDay: r.sales * 0.4, invoicesPerDay: 233.9, invoicesPerStorePerDay: r.sales / 37, customers: 2911, knownCustomerShare: 0.412, discountPerUnit: 10.11, basket: { averageInvoiceWith: 61.5, unitsPerInvoiceWith: 2.2, averageInvoiceWithout: 48.25, unitsPerInvoiceWithout: 1.8 } },
      changes: measures.map((m, j) => ({ measure: m, value: values[j], change: i === 0 || thin ? null : values[j] - head[j], changeShare: i === 0 || thin || !head[j] ? null : (values[j] - head[j]) / head[j] })),
      bonusBuys: [{ code: k, name: r.name, salesValue: r.sales * r.stores * days, units: 6120, discount: 61900, invoices: 4210, stores: r.stores, items: 3, linedUpWith: i === 0 ? null : body.key, linedUpBy: i === 0 ? null : 'name' }],
      runDays: Array.from({ length: days }, (_, d) => ({ runDay: d + 1, date: day(r.from, d), salesPerStore: r.sales * (0.8 + 0.4 * Math.sin(d / 2.5) ** 2) * (d + 1 === r.wf ? 1.5 : 1), discount: 3400 * (0.8 + 0.2 * Math.cos(d)), invoices: 230 + 20 * Math.sin(d), events: d + 1 === r.wf ? ['white_friday'] : [] })),
      events: days >= r.wf && r.wf ? [{ key: 'white_friday', en: 'White Friday', ar: 'الجمعة البيضاء' }] : [],
    }
  })
  const notes = [{ key: 'on-sales-not-profit', en: 'Read on sales, not profit: the figures are sales and discount including VAT.', ar: 'القراءة على المبيعات لا على الربح: الأرقام مبيعات وخصم شاملة ضريبة القيمة المضافة.' }]
  if (firstN) notes.push({ key: 'runs-first-n-days', en: `Compared on the first ${n} days of each run.`, ar: `المقارنة على أول ${n} يوماً من كل دورة.` })
  if (columns.length > 1)
    notes.push({
      key: 'runs-store-counts',
      en: `The runs sold in different numbers of stores: ${keys.map((k) => `${k} ${runOf(k).stores}`).join(', ')}. Figures per store per day make them comparable.`,
      ar: `بيعت الدورات في أعداد مختلفة من الصيدليات: ${keys.map((k) => `${k} ${runOf(k).stores}`).join('، ')}. الأرقام لكل صيدلية في اليوم تجعلها قابلة للمقارنة.`,
    })
  return { ...reading({ ...body, reading: 'summary' }), reading: 'runs', notes, runs: { length: firstN ? 'first_n_days' : 'whole', firstDays: firstN ? n : null, suggestions: SUGGESTIONS, columns } }
}

// 4511: the uplift reading (BO 4510/4511's shape), on the baseline asked. The item sales history starts 2026-01-01, so
// last year (2025-11-11 on) has no history.
const UPLIFT_NOTES = {
  used: (en, ar) => ({ key: 'baseline-used', en, ar }),
  list: { key: 'item-list-last-change', en: 'Covered items are the bonus buy’s item list as of its last change.', ar: 'الأصناف المشمولة هي قائمة أصناف العرض حسب آخر تعديل لها.' },
  dropped: { key: 'stores-dropped', en: '9 of 214 stores left out of both periods: they were not expected to trade on every day of both. They held 3.1 % of the promotion’s sales.', ar: 'استُبعد 9 من 214 فرعاً من الفترتين.' },
  other: { key: 'other-promotions', en: 'Other promotions ran on these items in the baseline: 498220 (12.4 %) of its sales. The figures are not adjusted.', ar: 'عروض أخرى على هذه الأصناف في فترة المقارنة: 498220 (12.4 %) من مبيعاتها. لم تُعدَّل الأرقام.' },
  calendar: { key: 'calendar-differs', en: 'The two periods differ in the calendar: White Friday (KSA): 3 days during, 0 in the baseline; Salary week (KSA): 4 days during, 7 in the baseline. Nothing is adjusted.', ar: 'تختلف الفترتان في التقويم: الجمعة البيضاء (KSA): 3 أيام خلال العرض، 0 في فترة المقارنة؛ أسبوع الرواتب (KSA): 4 أيام خلال العرض، 7 في فترة المقارنة. لم يُعدَّل شيء.' },
  apart: { key: 'items-no-baseline', en: '1 covered items had no sales before (new or out of stock): their sales are shown apart and not counted in the uplift.', ar: '1 من الأصناف المشمولة لم تُبع قبل العرض (جديدة أو نفدت): مبيعاتها معروضة على حدة ولا تدخل في الأثر.' },
  noHistory: { key: 'no-history-before', en: 'No history for that period: item sales start on 2026-01-01. Pick another baseline.', ar: 'لا بيانات لتلك الفترة: تبدأ مبيعات الأصناف في 2026-01-01. اختر فترة مقارنة أخرى.' },
}
const OPTIONS = [
  { baseline: 'days_before', from: '2026-10-23', to: '2026-11-09', available: true },
  { baseline: 'last_year', from: '2025-11-11', to: '2025-11-28', available: false },
  { baseline: 'month_before', from: '2026-10-01', to: '2026-10-31', available: true },
]
const upliftReading = (body) => {
  const base = reading({ ...body, reading: 'summary' })
  if (body.scope === 'promotion_number')
    return { ...base, reading: 'uplift', uplift: { offered: false, options: [], days: [], rules: null }, notes: [...base.notes, { key: 'no-uplift-promotion-number', en: 'The uplift is read for one bonus buy at a time: pick one of this promotion number’s bonus buys.', ar: 'تُقرأ قراءة الأثر لعرض اشترِ واحصل واحد في كل مرة: اختر أحد عروض رقم العرض هذا.' }] }
  const kind = body.baseline ?? 'days_before'
  const picked = kind === 'custom' ? { from: body.baselineFrom, to: body.baselineTo } : OPTIONS.find((o) => o.baseline === kind)
  const available = kind !== 'last_year'
  const month = kind === 'month_before'
  const before = month ? 6180 : 5240
  const during = 7930
  const days = Array.from({ length: 18 }, (_, i) => {
    const d = new Date(Date.UTC(2026, 10, 10 + i)).toISOString().slice(0, 10)
    return { date: d, sales: Math.round(during * (0.82 + 0.36 * Math.abs(Math.sin(i * 0.9)))), units: 300 }
  })
  const extra = during - before
  const discount = 2100
  const u = {
    offered: true, baseline: kind, baselineFrom: picked.from, baselineTo: picked.to, baselineAvailable: available, toDate: true,
    during: { days: 18, sales: during * 18, units: 5560, salesPerDay: during, unitsPerDay: 308.9 },
    before: { days: month ? 31 : 18, sales: before * (month ? 31 : 18), units: 3700, salesPerDay: before, unitsPerDay: month ? 236.1 : 205.6 },
    extraSalesPerDay: extra, extraUnitsPerDay: month ? 72.8 : 103.3, change: extra / before, discountPerDay: discount,
    discountPerExtraRiyal: discount / extra,
    verdict: month ? { key: 'weak', en: 'Weak', ar: 'ضعيف' } : { key: 'paid_for_itself', en: 'Paid for itself', ar: 'غطّى خصمه' },
    stores: { covered: 214, likeForLike: 205, dropped: 9, droppedShare: 0.031 },
    itemsApart: [{ item: '100290', sales: 22320, units: 744 }], itemsCounted: 6,
    otherPromotions: month ? [] : [{ bonusBuy: '498220', sales: 11695, share: 0.124 }], calendar: [],
    market: { storeChange: 0.064, categoryChange: 0.091, categories: ['Analgesics', 'Cold & flu'], aboveStoreTrend: extra / before - 0.064 },
    historyStart: '2026-01-01', rules: { strongAt: 2, paidForItselfAt: 1, minimumDays: 7, minimumInvoices: 30 }, options: OPTIONS,
    days: available ? days : [],
  }
  const notes = [
    ...base.notes,
    month
      ? UPLIFT_NOTES.used('Compared with the month before: 2026-10-01 to 2026-10-31, per day.', 'مقارنة مع الشهر السابق: من 2026-10-01 إلى 2026-10-31، لكل يوم.')
      : UPLIFT_NOTES.used('Compared with the 18 days just before: 2026-10-23 to 2026-11-09, per day.', 'مقارنة مع الأيام الـ18 السابقة مباشرة: من 2026-10-23 إلى 2026-11-09، لكل يوم.'),
    UPLIFT_NOTES.list,
    ...(available ? [UPLIFT_NOTES.dropped, ...(month ? [] : [UPLIFT_NOTES.other]), UPLIFT_NOTES.calendar, UPLIFT_NOTES.apart] : [UPLIFT_NOTES.noHistory]),
  ]
  return { ...base, reading: 'uplift', uplift: u, notes }
}

// 4517: a drill-down's rows, shaped as BO `PromotionBreakdown` (net of returns, per day over the days run).
const STORES = [['C114', 'Olaya 2', 'Central'], ['W033', 'Tahlia', 'Western'], ['E045', 'Khobar Corniche', 'Eastern'], ['C201', 'Malqa', 'Central'], ['W118', 'Obhur', 'Western']]
const row = (key, sales, over = {}) => ({
  key, name: '', region: '', type: '', salesValue: sales * 18, units: Math.round(sales / 9), discount: sales * 0.4 * 18, invoices: Math.round(sales / 3),
  salesPerDay: sales, discountPerDay: sales * 0.4, invoicesPerDay: sales / 54, discountDepth: 0.2857, share: null, status: '', ...over,
})
const BREAKDOWNS = {
  store: () => STORES.map(([k, n, r], i) => row(k, 920 - i * 120, { name: n, region: r })),
  region: () => [['Central', 2400], ['Western', 1900], ['Eastern', 1250], ['Southern', 520], ['Bahrain', 260]].map(([k, s]) => row(k, s)),
  channel: () => [['store', 5900], ['call_center', 310], ['online', 120]].map(([k, s]) => row(k, s)),
  item: () => [
    row('100231', 2310, { name: 'Panadol Extra 24s' }),
    row('100232', 1460, { name: 'Panadol Extra 48s' }),
    row('100290', 1240, { name: 'Panadol Cold & Flu Day 24s', status: 'no_sales_before' }),
    row('100233', 0, { units: 0, discount: 0, invoices: 0, discountPerDay: 0, invoicesPerDay: 0, discountDepth: null, status: 'did_not_move' }),
  ],
  day: () => Array.from({ length: 18 }, (_, i) => row(new Date(Date.UTC(2026, 10, 10 + i)).toISOString().slice(0, 10), 6000 + Math.round(1800 * Math.sin(i)))),
  bonus_buy: () => [row('500812', 4100, { name: 'Panadol Extra 24s — buy 1 get 1', type: 'buy_x_get_y_free' }), row('500813', 1900, { name: 'Panadol Night 20 %', type: 'percent_off' }), row('500814', 640, { name: 'Panadol Cold SAR 5', type: 'amount_off' })],
}
const withBreakdown = (body, answer) => {
  if (!body?.breakdown) return answer
  const rows = BREAKDOWNS[body.breakdown]()
  const total = rows.reduce((a, r) => a + r.salesValue, 0)
  return { ...answer, breakdown: { by: body.breakdown, rows: rows.map((r) => ({ ...r, share: r.status === 'did_not_move' ? null : r.salesValue / total })) } }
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
    if (path === 'Auth/Permissions') return route.fulfill(permissions(['Analytics:03', 'BbyInquiry:03']))
    if (path === 'Analytics/Promotion/Search') return route.fulfill(envelope(search(url.searchParams.get('text') ?? '', url.searchParams.get('kind'))))
    if (path === 'Analytics/Promotion/Read')
      return route.fulfill(
        envelope(withBreakdown(body,
          body?.reading === 'runs'
            ? runsReading(body)
            : body?.reading === 'uplift'
              ? upliftReading(body)
              : body?.kind === 'coupon' || body?.kind === 'bank_card'
                ? kindReading(body)
                : reading(body),
        )),
      )
    // 4517: the export answers a workbook; Save as view answers the created item.
    if (path === 'Analytics/Promotion/Export')
      return route.fulfill({ status: 200, contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', headers: { 'content-disposition': 'attachment; filename="Promotion 500812 2026-11-10 2026-11-30.xlsx"' }, body: 'PK' })
    if (path === 'Analytics/Item') return route.fulfill(envelope({ id: 'V4517', kind: 'view', title: body.title, subtitle: body.subtitle, definition: body.definition }))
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

  // 3. 4513: Against another run — pick a suggestion, name another promotion, All measures, length, chart metric.
  {
    const { page, context, errors, calls } = await open(false)
    await page.goto(`${ROOT}?bb=500812&pr=PR-2026-1184&rd=runs`)
    await page.waitForSelector('[data-pp-suggestion="498220"]')
    check('runs: the address opens Against another run', (await page.locator('[data-pp-tab-panel="runs"]').count()) === 1)
    check('runs: nothing compared until a pick', (await page.locator('[data-pp-runs-pick-first]').count()) === 1)
    await page.click('[data-pp-suggestion="498220"] input')
    await page.waitForSelector('[data-pp-run-column="498220"]')
    check('runs: the pick is in the URL with its days', decodeURIComponent(page.url()).includes('vs=498220@2025-11-12..2025-12-02'), page.url())
    check('runs: the reading is asked with the pick', calls.some((c) => c.path === 'Analytics/Promotion/Read' && c.body?.reading === 'runs' && c.body?.against?.[0]?.key === '498220'))
    check('runs: two columns', (await page.locator('[data-pp-run-column]').count()) === 2)
    await page.fill('[data-pp-run-find-input]', 'Vitamin')
    await page.waitForSelector('[data-pp-run-match="500640"]')
    await page.click('[data-pp-run-match="500640"]')
    await page.waitForSelector('[data-pp-run-column="500640"]')
    check('runs: a named promotion is a third column, too little to judge', (await page.locator('[data-pp-change="thin"]').count()) === 12)
    check('runs: six rows before All measures', (await page.locator('[data-pp-run-row]').count()) === 6)
    await page.click('[data-pp-all-measures]')
    await page.waitForFunction(() => document.querySelectorAll('[data-pp-run-row]').length > 6)
    check('runs: All measures adds the rest, and the URL keeps it', (await page.locator('[data-pp-run-row]').count()) === 22 && page.url().includes('m=all'), page.url())
    await page.click('[data-pp-all-measures]')
    await page.click('[data-pp-run-remove="500640"]')
    await page.waitForFunction(() => document.querySelectorAll('[data-pp-run-column]').length === 2)
    check('runs: removing a column takes it out of the URL', !page.url().includes('500640'), page.url())
    await page.click('[data-pp-length-option="whole"]')
    await page.waitForSelector('[data-pp-run-length="whole"]')
    check('runs: whole length in the URL', page.url().includes('len=whole'), page.url())
    await page.click('[data-pp-metric="invoices"]')
    check('runs: the chart switches to invoices', (await page.locator('[data-pp-run-chart="invoices"]').count()) === 1)
    check('runs: no page errors', errors.length === 0, errors.join(' | '))
    await context.close()
  }
  for (const lang of ['en', 'ar'])
    for (const dark of [false, true]) {
      const { page, context, errors } = await open(dark)
      await page.goto(`${ROOT}?bb=500812&pr=PR-2026-1184&rd=runs&vs=498220%402025-11-12..2025-12-02&vs=476105%402025-03-02..2025-03-25&lang=${lang}`)
      await page.waitForSelector('[data-pp-run-column="476105"]')
      await page.waitForSelector('[data-pp-run-chart] svg')
      await page.screenshot({ path: `${SHOTS}/4513-${lang}-${dark ? 'dark' : 'light'}.png`, fullPage: true })
      check(`4513 ${lang}/${dark ? 'dark' : 'light'}: no page errors`, errors.length === 0, errors.join(' | '))
      await context.close()
    }

  // 4. 4511: the Uplift tab — the default for a bonus buy; the verdict tile follows the picked baseline.
  {
    const { page, context, errors, calls } = await open(false)
    await page.goto(`${ROOT}?bb=500812&pr=PR-2026-1184`)
    await page.waitForSelector('[data-pp-uplift-table]')
    check('uplift: a bonus buy opens on the Uplift tab', (await page.locator('[data-pp-tab-panel="uplift"]').count()) === 1)
    check('uplift: the reading is asked without a baseline (the days just before)', calls.some((c) => c.path === 'Analytics/Promotion/Read' && c.body?.reading === 'uplift' && !c.body?.baseline))
    const tile = async () => strip(await page.locator('[data-pp-tile="verdict"]').innerText())
    check('uplift: the tile names the days just before', (await tile()).includes('the days just before') && (await tile()).includes('Paid for itself'), await tile())
    check('uplift: last year is struck out', (await page.locator('[data-pp-baseline="last_year"][data-pp-struck="yes"] button[disabled]').count()) === 1)
    check('uplift: the other promotion warned once, under the tiles', (await page.locator('[data-pp-note="other-promotions"]').count()) === 1 && (await page.locator('[data-pp-did-it-work] [data-pp-note="other-promotions"]').count()) === 1)
    await page.click('[data-pp-baseline="month_before"] button')
    await page.waitForSelector('[data-pp-tile="verdict"][data-pp-verdict="weak"]')
    check('uplift: the month before is in the URL', page.url().includes('bl=month_before'), page.url())
    check('uplift: the tile follows it', (await tile()).includes('the month before') && (await tile()).includes('Weak'), await tile())
    check('uplift: the tab follows it', (await page.locator('[data-pp-uplift-verdict="weak"]').count()) === 1)
    await page.click('[data-pp-baseline="custom"] button')
    await page.fill('[data-pp-baseline-from]', '2025-12-20')
    await page.fill('[data-pp-baseline-to]', '2026-01-05')
    check('uplift: a custom range before the history is refused', (await page.locator('[data-pp-baseline-problem="history"]').count()) === 1 && (await page.locator('[data-pp-baseline-apply][disabled]').count()) === 1)
    await page.fill('[data-pp-baseline-from]', '2026-09-01')
    await page.fill('[data-pp-baseline-to]', '2026-09-18')
    await page.click('[data-pp-baseline-apply]')
    await page.waitForFunction(() => location.search.includes('bl=custom'))
    check('uplift: a custom range lands in the URL with its days', page.url().includes('bf=2026-09-01') && page.url().includes('bt=2026-09-18'), page.url())
    await page.waitForSelector('[data-pp-tile="verdict"][data-pp-verdict="paid_for_itself"]')
    check('uplift: the reading is asked with the custom range', calls.some((c) => c.body?.reading === 'uplift' && c.body?.baseline === 'custom' && c.body?.baselineFrom === '2026-09-01'))
    check('uplift: the tile names the days picked', (await tile()).includes('the days picked'), await tile())
    await page.goto(`${ROOT}?bb=500812&pr=PR-2026-1184&bl=last_year`)
    await page.waitForSelector('[data-pp-tile="verdict"][data-pp-verdict="no-history"]')
    check('uplift: an address on last year says there is no history, once', (await page.locator('[data-pp-note="no-history-before"]').count()) === 1)
    await page.click('[data-pp-scope-option="promotion_number"]')
    await page.waitForSelector('[data-pp-tile="verdict"][data-pp-verdict="none"]')
    check('uplift: a promotion number gives the reason in the tile', strip(await page.locator('[data-pp-tile="verdict"]').innerText()).includes('one bonus buy at a time'))
    check('uplift: no page errors', errors.length === 0, errors.join(' | '))
    await context.close()
  }
  for (const lang of ['en', 'ar'])
    for (const dark of [false, true]) {
      const { page, context, errors } = await open(dark)
      await page.goto(`${ROOT}?bb=500812&pr=PR-2026-1184&lang=${lang}`)
      await page.waitForSelector('[data-pp-uplift-chart] svg')
      await page.screenshot({ path: `${SHOTS}/4511-${lang}-${dark ? 'dark' : 'light'}.png`, fullPage: true })
      check(`4511 ${lang}/${dark ? 'dark' : 'light'}: no page errors`, errors.length === 0, errors.join(' | '))
      await context.close()
    }

  // 4516: a coupon code typed opens its campaign on Against another run, Uplift greyed, Codes open on the code; the bank
  // card campaigns' pick list opens a campaign, its header naming the bank and channels.
  {
    const { page, context, errors, calls } = await open(false)
    await page.goto(ROOT)
    await page.fill('[data-pp-find-input]', 'CL-0042')
    await page.waitForSelector('[data-pp-match-code="CL-0042"]')
    await page.keyboard.press('Enter')
    await page.waitForSelector('[data-pp-code-expanded="CL-0042"]')
    check('4516: a typed code puts the code in the address', page.url().includes('kind=coupon') && page.url().includes('code=CL-0042'), page.url())
    check('4516: the reading is asked with the code', calls.some((c) => c.path === 'Analytics/Promotion/Read' && c.body?.kind === 'coupon' && c.body?.code === 'CL-0042'))
    check('4516: Codes open, the code expanded', await page.locator('details[data-pp-codes][open]').count() === 1)
    check('4516: the five mismatch lines', (await page.locator('[data-pp-mismatch]').count()) === 5)
    check('4516: Uplift greyed, Against another run open', (await page.locator('[data-pp-tab="uplift"][data-pp-tab-closed="kind"]').count()) === 1 && (await page.locator('[data-pp-tab-panel="runs"]').count()) === 1)
    check('4516: the verdict tile gives the one-line reason', strip(await page.locator('[data-pp-tile="verdict"]').innerText()).includes('No uplift for a coupon'))
    check('4516: the header shows the coupon shape', strip(await page.locator('[data-pp-fact="shape"]').innerText()).includes('Code list'))
    check('4516: no uplift reading is asked for a coupon', !calls.some((c) => c.body?.reading === 'uplift'))
    await page.goto(ROOT)
    await page.click('[data-pp-bank-list] summary')
    await page.waitForSelector('[data-pp-bank-row="BLUEWEEK-2026"]')
    check('4516: the pick list asks the search for the bank kind', calls.some((c) => c.path === 'Analytics/Promotion/Search' && c.params.kind === 'bank_card'))
    check('4516: the pick list shows bank, dates and channels', strip(await page.locator('[data-pp-bank-row="BLUEWEEK-2026"]').innerText()).includes('Al Rajhi') && strip(await page.locator('[data-pp-bank-row="BLUEWEEK-2026"]').innerText()).includes('In store and online'))
    await page.screenshot({ path: `${SHOTS}/4516-banks-en-light.png`, fullPage: true })
    await page.click('[data-pp-bank-row="BLUEWEEK-2026"] a')
    await page.waitForSelector('[data-pp-fact="bank"]')
    check('4516: a bank campaign opens on runs with its bank in the header', (await page.locator('[data-pp-tab-panel="runs"]').count()) === 1 && strip(await page.locator('[data-pp-fact="bank"]').innerText()).includes('Al Rajhi'))
    check('4516: no page errors', errors.length === 0, errors.join(' | '))
    await context.close()
  }
  for (const lang of ['en', 'ar'])
    for (const dark of [false, true]) {
      const { page, context, errors } = await open(dark)
      await page.goto(`${ROOT}?kind=coupon&bb=OMS000000604&code=CL-0042&lang=${lang}`)
      await page.waitForSelector('[data-pp-code-expanded]')
      await page.screenshot({ path: `${SHOTS}/4516-${lang}-${dark ? 'dark' : 'light'}.png`, fullPage: true })
      check(`4516 ${lang}/${dark ? 'dark' : 'light'}: no page errors`, errors.length === 0, errors.join(' | '))
      await context.close()
    }
  // 5. 4517: the drill-downs, the address naming the open one, and leaving the page.
  {
    const { page, context, errors, calls } = await open(false)
    await page.goto(`${ROOT}?bb=500812&pr=PR-2026-1184&bl=month_before`)
    await page.waitForSelector('[data-pp-drill="where"] [data-pp-drill-row="C114"]')
    check('drill: opens by store, read on the uplift with the page baseline', calls.some((c) => c.body?.breakdown === 'store' && c.body?.reading === 'uplift' && c.body?.baseline === 'month_before'))
    await page.click('[data-pp-where="region"]')
    await page.waitForSelector('[data-pp-drill-row="Central"]')
    check('drill: by region lands in the URL', page.url().includes('by=region'), page.url())
    await page.click('[data-pp-drill-option="item"]')
    await page.waitForSelector('[data-pp-item-status="did_not_move"]')
    check('drill: items say no sales before and did not move', (await page.locator('[data-pp-item-status="no_sales_before"]').count()) === 1, page.url())
    check('drill: the item drill-down is in the URL', page.url().includes('dd=item') && !page.url().includes('by=region'), page.url())
    await page.click('[data-pp-drill-option="customers"]')
    await page.waitForSelector('[data-pp-customers]')
    check('drill: customers and invoices from the summary', (await page.locator('[data-pp-customers-tile]').count()) === 6)
    check('drill: no bonus buys drill-down for a bonus buy read as itself', (await page.locator('[data-pp-drill-option="bonus_buys"]').count()) === 0)
    await page.click('[data-pp-scope-option="promotion_number"]')
    await page.waitForSelector('[data-pp-drill-option="bonus_buys"]')
    await page.click('[data-pp-drill-option="bonus_buys"]')
    await page.waitForSelector('[data-pp-read-alone="500813"]')
    await page.click('[data-pp-read-alone="500813"]')
    await page.waitForFunction(() => location.search.includes('bb=500813'))
    check('drill: a bonus buy of the number opens alone, keeping the number', page.url().includes('bb=500813') && page.url().includes('pr=PR-2026-1184') && !page.url().includes('as=number'), page.url())
    // Leaving: export, save, OMS, and no Ask until 4518.
    await page.goto(`${ROOT}?bb=500812&pr=PR-2026-1184&bl=month_before&dd=item&rd=runs&vs=500640`)
    await page.waitForSelector('[data-pp-export]')
    const download = page.waitForEvent('download')
    await page.click('[data-pp-export]')
    check('leave: the export downloads the server workbook', (await download).suggestedFilename().endsWith('.xlsx'))
    const exported = calls.find((c) => c.path === 'Analytics/Promotion/Export')?.body
    check('leave: the export carries the state', exported?.baseline === 'month_before' && exported?.breakdown === 'item' && exported?.against?.[0]?.key === '500640', JSON.stringify(exported))
    check('leave: the OMS link opens the bonus buy inquiry', (await page.locator('[data-pp-oms]').getAttribute('href')) === '/pricing/bonus-buy-inquiry?bby=500812')
    check('leave: Ask the Copilot is hidden until 4518', (await page.locator('[data-pp-ask]').count()) === 0)
    await page.click('[data-pp-save-view]')
    await page.waitForFunction(() => location.pathname.startsWith('/analytics/view/'))
    const saved = calls.find((c) => c.path === 'Analytics/Item')?.body
    check('leave: the saved view carries the page state in its link', saved?.subtitle?.en.includes('dd=item') && saved?.subtitle?.en.includes('bl=month_before') && saved?.subtitle?.en.includes('vs=500640'), saved?.subtitle?.en)
    check('drill: no page errors', errors.length === 0, errors.join(' | '))
    await context.close()
  }
  for (const lang of ['en', 'ar'])
    for (const dark of [false, true]) {
      const { page, context, errors } = await open(dark)
      await page.goto(`${ROOT}?bb=500812&pr=PR-2026-1184&dd=item&lang=${lang}`)
      await page.waitForSelector('[data-pp-item-status="did_not_move"]')
      await page.locator('[data-pp-drill]').scrollIntoViewIfNeeded()
      await page.screenshot({ path: `${SHOTS}/4517-${lang}-${dark ? 'dark' : 'light'}.png`, fullPage: true })
      await page.goto(`${ROOT}?bb=500812&pr=PR-2026-1184&lang=${lang}`)
      await page.waitForSelector('[data-pp-drill-row="C114"]')
      await page.locator('[data-pp-drill]').screenshot({ path: `${SHOTS}/4517-${lang}-${dark ? 'dark' : 'light'}-stores.png` })
      check(`4517 ${lang}/${dark ? 'dark' : 'light'}: no page errors`, errors.length === 0, errors.join(' | '))
      await context.close()
    }
} finally {
  await browser.close()
}
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
