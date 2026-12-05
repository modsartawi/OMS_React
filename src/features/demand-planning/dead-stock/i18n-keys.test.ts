/**
 * oms 1051 — the `demand-planning-dead-stock` namespace ships English and Arabic together: the Arabic file mirrors the
 * English keys, interpolations and isolating slots exactly, every key the pages build from data (a route, a reason, a
 * state, a refusal) exists in both, and the Arabic is Arabic. Oms 1052 adds its words here and extends the lists below.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/demand-planning-dead-stock.json'
import ar from '@/locales/ar/demand-planning-dead-stock.json'
import {
  DEAD_LEAVE_REASONS,
  DEAD_MARKS,
  DEAD_PART_REASONS,
  DEAD_ROUTES,
  RETURN_LINE_STATES,
  RETURN_REFUSAL_REASONS,
  RETURN_STATES,
} from '@/core/models/demand-planning-dead-stock'
import { LEDGER_COLUMNS } from './ledger'
import { RETURN_TABS } from './returns'

function leaves(node: unknown, prefix = ''): string[] {
  if (typeof node !== 'object' || node === null) return [prefix]
  return Object.entries(node).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k))
}
const get = (locale: unknown, key: string) => key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale)
const vars = (text: string) => [...text.matchAll(/{{(\w+)}}/g)].map((m) => m[1]).sort()
const slots = (text: string) => [...text.matchAll(/<(\w+)>/g)].map((m) => m[1]).sort()

/** Every key the two pages and the menu build from data or from a list. */
const KEYS = [
  'menu.group',
  'menu.list',
  'menu.returns',
  ...['checking', 'deniedTitle', 'deniedHint', 'unreachableTitle', 'unreachableHint'].map((k) => `access.${k}`),
  // The store's list.
  ...['all', ...DEAD_ROUTES].map((r) => `list.tab.${r}`),
  ...[...DEAD_ROUTES, 'unknown'].map((r) => `list.route.${r}`),
  ...[...DEAD_PART_REASONS, 'unknown'].map((r) => `list.part.${r}`),
  ...[...DEAD_LEAVE_REASONS, 'unknown'].map((r) => `list.left.${r}`),
  ...['transferOff', 'returnsOff'].map((n) => `list.note.${n}`),
  ...['none', 'failed'].map((n) => `list.nightProblem.${n}`),
  ...['days', 'never'].map((s) => `list.sale.${s}`),
  // The returns.
  ...[...RETURN_STATES, 'unknown'].map((s) => `state.${s}`),
  ...[...RETURN_LINE_STATES, 'unknown'].map((s) => `lineState.${s}`),
  ...[...RETURN_REFUSAL_REASONS, 'unknown'].map((r) => `refuseReason.${r}`),
  ...RETURN_TABS.flatMap((t) => [`returns.tab.${t}`, `returns.empty.${t}`]),
  ...['storerefused', 'sendfailed', 'approved', 'unanswered'].map((s) => `returns.card.reason.${s}`),
  ...['reason', 'note', 'noteTooLong'].map((b) => `returns.refuse.block.${b}`),
  // Every refusal the page names in its own words (`afterRefusal`: `error` and `info`), and what it says on success.
  ...['approved', 'refused', 'resent', 'decided', 'approvedByYou', 'refusedByYou', 'notFound', 'changed', 'line', 'empty', 'notApprovable', 'region', 'ownStore', 'off'].map(
    (d) => `returns.decide.${d}`,
  ),
  'returns.decide.failed',
  ...['confirmed', 'issued', 'received'].map((q) => `returns.line.${q}`),
  // The review's fix pass: a part's trip or return that is gone, a store's open return, the lapse, the filters.
  ...['transfer', 'return'].map((r) => `list.gone.${r}`),
  'list.stores.openReturn',
  'returns.card.lapsedAt',
  ...['emptyFiltered', 'openFailed', 'showList', 'typedHint'].map((k) => `returns.${k}`),
  'figures.summary.since',
  'sellsNowhere.unclassified',
  // The last sale, said by `SaleWords` in four places.
  ...['list.sale', 'sellsNowhere.row.sale', 'sellsNowhere.holders.sale'].flatMap((base) => [`${base}.days`, `${base}.never`]),
  // oms 1052: the figures with the ledger, and the items that sell nowhere.
  'menu.figures',
  'menu.sellsNowhere',
  ...['none', ...DEAD_MARKS, 'unknown'].map((m) => `mark.${m}`),
  ...['week', ...LEDGER_COLUMNS].map((c) => `figures.ledger.col.${c}`),
  ...['listAhead', 'writeDownsOff', 'salesNotRead'].map((n) => `figures.note.${n}`),
  ...['chain', 'region', 'store', 'noRegion'].map((s) => `figures.scope.${s}`),
  ...['chain', 'region'].map((b) => `figures.children.title.${b}`),
  ...['region', 'store', 'lines', 'value', 'change4w', 'entered4w', 'left4w'].map((c) => `figures.children.col.${c}`),
  ...['transfer', 'transferNone', 'return', 'returnNone'].map((m) => `figures.measures.${m}`),
  ...['all', 'unmarked', 'marked'].map((m) => `sellsNowhere.markFilterOption.${m}`),
  ...['store', 'warehouse', 'unknown'].map((k) => `sellsNowhere.holders.kind.${k}`),
  ...[...DEAD_ROUTES, 'unknown'].map((r) => `sellsNowhere.holders.route.${r}`),
  ...['mark', 'note', 'noteTooLong'].map((b) => `sellsNowhere.dialog.block.${b}`),
  ...['notYours', 'item', 'off', 'failed'].map((f) => `sellsNowhere.failure.${f}`),
]

describe('demand-planning-dead-stock — en and ar mirror each other', () => {
  it('the same keys', () => {
    expect(leaves(ar).sort()).toEqual(leaves(en).sort())
  })

  it('the same interpolations and isolating slots in every sentence, and no empty sentence', () => {
    for (const key of leaves(en)) {
      expect([key, vars(String(get(ar, key)))]).toEqual([key, vars(String(get(en, key)))])
      expect([key, slots(String(get(ar, key)))]).toEqual([key, slots(String(get(en, key)))])
      expect([key, String(get(ar, key)).trim() !== '', String(get(en, key)).trim() !== '']).toEqual([key, true, true])
    }
  })

  it('the Arabic is Arabic (only the role’s name in the denial and the percent format are not)', () => {
    for (const key of leaves(ar).filter((k) => k !== 'access.deniedHint' && k !== 'figures.percent')) expect([key, String(get(ar, key))]).toEqual([key, expect.stringMatching(/[؀-ۿ]/)])
  })
})

describe('demand-planning-dead-stock — the keys the pages build exist', () => {
  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s', (_, locale) => {
    for (const key of KEYS) expect([key, typeof get(locale, key)]).toEqual([key, 'string'])
  })

  it('🚩 a line left under the minimum value says so, with the minimum; a lapsed return is named in words', () => {
    expect(en.list.left.undervalue).toMatch(/minimum line value.*{{min}}/)
    expect(ar.list.left.undervalue).toMatch(/الحد الأدنى.*{{min}}/)
    expect(en.state.lapsed).toMatch(/^Lapsed/)
    expect(ar.state.lapsed).toMatch(/انقضت مهلته/)
  })

  it('the equation’s sentence says the figures are rounded to the riyal, and that a row still adds up', () => {
    expect(en.figures.ledger.equation).toMatch(/riyal/)
    expect(en.figures.ledger.equation).toMatch(/rounded.*adds up/)
    expect(ar.figures.ledger.equation).toMatch(/مقرّبة/)
  })

  it('oms 1052: every word of a page’s source is a key of both files (no hard-coded text)', () => {
    for (const file of ['FiguresPage.tsx', 'SellsNowherePage.tsx']) {
      const source = readFileSync(new URL(`./${file}`, import.meta.url), 'utf-8')
      const keys = [...source.matchAll(/(?:\bt\(|i18nKey=)['"]([\w.]+)['"]/g)].map((m) => m[1])
      expect(keys.length, file).toBeGreaterThan(15)
      for (const key of new Set(keys)) for (const locale of [en, ar]) expect([file, key, typeof get(locale, key)]).toEqual([file, key, 'string'])
      // No words between tags in the JSX: every word is a `t()`.
      expect([file, source.match(/>\s*[A-Za-z][A-Za-z ,.'-]{2,}\s*</)?.[0] ?? null]).toEqual([file, null])
    }
  })
})

describe('a value is one isolate', () => {
  it.each([en, ar])('every figure, code, date and name in a sentence a page draws with <Trans> sits in a slot', (locale) => {
    // A sentence with a slot isolates every value it carries: no bare {{value}} beside a slotted one.
    for (const key of leaves(locale)) {
      const text = String(get(locale, key))
      if (!/<\w+>/.test(text)) continue
      const bare = text.replace(/<(\w+)>{{\w+}}<\/\1>/g, '')
      expect([key, /{{\w+}}/.test(bare)]).toEqual([key, false])
    }
  })
})
