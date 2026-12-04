/**
 * Ticket 1013 (BackOffice spec 4695) — the `pos-transactions` namespace ships English and Arabic together and mirrors
 * exactly: an English plural (`_one` / `_other`) is all SIX Arabic forms. It is registered, and every key the screen BUILDS
 * (a kind, a state, an origin, a returned answer, a Matched as key, a column, a tab, a money figure, a flag) has words in
 * both. Prior art: the insurance invoices' `i18n-keys.test.ts`.
 */
import { describe, expect, it } from 'vitest'
import i18n from '@/core/i18n'
import en from '@/locales/en/pos-transactions.json'
import ar from '@/locales/ar/pos-transactions.json'
import { hasLocaleKey, localeAt } from '@/core/test/locale'
import { COLUMN_IDS } from './columns'
import { CONSOLE_TABS } from './layout'
import { AUDIT_FILTERS } from './timeline'
import { KINDS, MATCH_RULES, MATCHED_AS, ORIGINS, RETURNED_STATES, STATES } from './wire'

const EN_PLURAL = ['_one', '_other']
const AR_PLURAL = ['_zero', '_one', '_two', '_few', '_many', '_other']

function leaves(node: unknown, prefix = ''): string[] {
  if (typeof node !== 'object' || node === null) return [prefix]
  return Object.entries(node).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k))
}
const pluralBase = (key: string, forms: string[]) => forms.map((f) => (key.endsWith(f) ? key.slice(0, -f.length) : null)).find((b) => b !== null) ?? null
function shape(keys: string[], forms: string[]) {
  const plain = new Set<string>()
  const plurals = new Map<string, Set<string>>()
  for (const key of keys) {
    const base = pluralBase(key, forms)
    if (base === null) plain.add(key)
    else plurals.set(base, (plurals.get(base) ?? new Set()).add(key.slice(base.length)))
  }
  return { plain, plurals }
}

describe('pos-transactions — en and ar mirror each other', () => {
  const enShape = shape(leaves(en), EN_PLURAL)
  const arShape = shape(leaves(ar), AR_PLURAL)

  it('the same non-plural keys and plural families', () => {
    expect([...arShape.plain].sort()).toEqual([...enShape.plain].sort())
    expect([...arShape.plurals.keys()].sort()).toEqual([...enShape.plurals.keys()].sort())
  })

  it('English plurals have _one and _other; Arabic ones all six', () => {
    for (const [base, forms] of enShape.plurals) expect([base, [...forms].sort()]).toEqual([base, [...EN_PLURAL].sort()])
    for (const [base, forms] of arShape.plurals) expect([base, [...forms].sort()]).toEqual([base, [...AR_PLURAL].sort()])
  })

  it('no Arabic value is blank or copied from English', () => {
    for (const key of leaves(ar)) {
      const value = localeAt(ar, key) as string
      expect([key, value.trim() === '']).toEqual([key, false])
      expect([key, value === localeAt(en, key)]).toEqual([key, false])
    }
  })

  it('every placeholder an English sentence takes, its Arabic takes too', () => {
    const slots = (s: string) => [...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort()
    for (const key of enShape.plain) expect([key, slots(localeAt(ar, key) as string)]).toEqual([key, slots(localeAt(en, key) as string)])
  })
})

describe('pos-transactions — registered', () => {
  it('in both languages', () => {
    expect(i18n.options.ns).toContain('pos-transactions')
    expect(i18n.getResourceBundle('en', 'pos-transactions')).toEqual(en)
    expect(i18n.getResourceBundle('ar', 'pos-transactions')).toEqual(ar)
  })
})

describe('pos-transactions — the keys the screen builds exist', () => {
  const ACCESS = ['checking', 'deniedTitle', 'deniedHint', 'unreachableTitle', 'unreachableHint']
  const MONEY = ['gross', 'salesDiscount', 'promotionDiscount', 'couponDiscount', 'net', 'vat', 'grandTotal', 'refundTotal', 'tendered', 'refunded', 'change']
  const FLAGS = ['training', 'offlineRuleMode', 'promotionsSuppressed', 'loyaltyUnverified', 'tenderOverride']
  const group = (prefix: string, keys: string[]) => keys.map((k) => `${prefix}.${k}`)
  const TICKET_1014_KEYS = [
    ...group('audit', ['empty', 'failed', 'filterLabel', 'hour', 'hourFailed', 'hourSupervisor', 'later', 'line', 'none', 'otp', 'register', 'strip', 'succeeded', 'supervisor']),
    ...group('returns', [
      'amount', 'exchangeTitle', 'item', 'left', 'leftOnOriginal', 'leftTitle', 'line', 'lineOf', 'linesTitle', 'meta', 'noLines', 'noTenders', 'none',
      'openOriginal', 'originalBanner', 'originalLine', 'originalTender', 'pairMissing', 'qty', 'refunded', 'reservations', 'reservationsNone',
      'reserved', 'returnLine', 'returnTender', 'returned', 'sold', 'state', 'tendersTitle', 'thisLeg', 'notCounted', 'conditions', 'amountLeft', 'reservedBy',
    ]),
    ...group('insurance', [
      'applied', 'approval', 'approvedAt', 'authorization', 'calculated', 'cap', 'claim', 'deductible', 'diagnosis', 'eligibility', 'group', 'groups',
      'invoiceTotal', 'item', 'maxPayer', 'memberCard', 'net', 'noCap', 'noGroups', 'none', 'notCovered', 'patient', 'patientId', 'patientPays',
      'patientShare', 'payer', 'payerShare', 'perLine', 'policy', 'policyName', 'rate', 'receivable', 'total', 'typeAction', 'uncovered',
      'uncoveredShort', 'vat', 'whoPays',
    ]),
    ...group('receipt', [
      'base64', 'cashier', 'change', 'copyN', 'copyStamp', 'coupon', 'creditNote', 'date', 'discount', 'history', 'historyNote', 'icv', 'insurance',
      'invoice', 'none', 'original', 'patientPays', 'qr', 'receipt', 'refund', 'taxInvoice', 'total', 'totalExVat', 'vat', 'vatNo', ...['seller', 'vatNumber', 'timestamp', 'total', 'vatTotal'].map((k) => `qrField.${k}`),
    ]),
    ...group('integrations', [
      'action', 'arrival', 'attempts', 'channel', 'entity', 'finished', 'lag', 'lagSeconds', 'neverRecalled', 'noArrival', 'noAttempt', 'operator',
      'recalled', 'recalls', 'received', 'reference', 'stamped', 'status', 'store',
    ]),
    ...group('raw', ['copy', 'copyAll', 'copied', 'copyFailed', 'failed', 'intro', 'noRow', 'reading']),
    ...group('lines', [
      'approvedQty', 'batch', 'capped', 'category', 'discount', 'exchange', 'expiry', 'group', 'gtin', 'insuranceSplit', 'isReturnLine', 'lot', 'noPick',
      'patientShare', 'patientVat', 'payerShare', 'payerVat', 'pickId', 'pickKind', 'picksTitle', 'returnedOf', 'returnsTitle', 'rsd',
      'ruleUnits', 'serial', 'uncovered', 'unit', 'unitNet', 'unitPaid',
    ]),
    ...group('overview', ['coupons', 'integrations', 'returnable']),
  ]

  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s: the gate, the menu, the search, every code, column, tab, money figure and flag', (_lang, locale) => {
    const keys = [
      'title',
      'subtitle',
      ...ACCESS.map((k) => `access.${k}`),
      'menu.group',
      'menu.transactions',
      ...['label', 'box', 'store', 'storePlaceholder', 'from', 'to', 'rangeHint', 'reversed', 'submit', 'required'].map((k) => `search.${k}`),
      'matchedAs.chip',
      'matchedAs.none',
      ...MATCHED_AS.map((k) => `matchedAs.${k}`),
      ...KINDS.map((k) => `kind.${k}`),
      ...STATES.map((s) => `state.${s}`),
      ...ORIGINS.map((o) => `origin.${o}`),
      ...RETURNED_STATES.map((r) => `returned.${r}`),
      ...COLUMN_IDS.map((c) => `col.${c}`),
      ...CONSOLE_TABS.map((tab) => `tabs.${tab}`),
      'tabs.label',
      'tabs.refresh',
      ...MONEY.map((m) => `money.${m}`),
      ...FLAGS.map((f) => `flag.${f}`),
      ...['prompt', 'empty', 'failed', 'reading', 'truncated', 'openHint'].map((k) => `list.${k}`),
      ...['back', 'reading', 'failed', 'notFound', 'connectedTitle', 'connectedPending', 'auditTitle'].map((k) => `console.${k}`),
      // Ticket 1014: the timeline, the match rules and the new tabs' words.
      ...AUDIT_FILTERS.map((f) => `audit.filter.${f}`),
      ...MATCH_RULES.map((r) => `matchRule.${r}`),
      ...TICKET_1014_KEYS,
    ]
    for (const key of keys) expect([key, hasLocaleKey(locale, key)]).toEqual([key, true])
    expect(hasLocaleKey(locale, 'list.count_other')).toBe(true)
    expect(hasLocaleKey(locale, 'flag.reprinted_other')).toBe(true)
    expect(hasLocaleKey(locale, 'raw.rows_other')).toBe(true)
  })

  it('the box and the hint say what the ticket says, in English', () => {
    expect(localeAt(en, 'search.box')).toBe('Mobile, receipt, ZATCA invoice, delivery/order no. or TransactionId')
    expect(localeAt(en, 'search.rangeHint')).toBe('A mobile search covers the last 90 days unless dates are set.')
    expect(localeAt(en, 'list.truncated')).toMatch(/^Showing the first 500/)
  })
})
