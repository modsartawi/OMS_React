/**
 * oms 1051 — the `demand-planning-dead-stock` namespace ships English and Arabic together: the Arabic file mirrors the
 * English keys, interpolations and isolating slots exactly, every key the pages build from data (a route, a reason, a
 * state, a refusal) exists in both, and the Arabic is Arabic. Oms 1052 adds its words here and extends the lists below.
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/demand-planning-dead-stock.json'
import ar from '@/locales/ar/demand-planning-dead-stock.json'
import {
  DEAD_LEAVE_REASONS,
  DEAD_PART_REASONS,
  DEAD_ROUTES,
  RETURN_LINE_STATES,
  RETURN_REFUSAL_REASONS,
  RETURN_STATES,
} from '@/core/models/demand-planning-dead-stock'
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
  ...['approved', 'refused', 'resent', 'decided', 'approvedByYou', 'refusedByYou', 'notFound', 'line', 'empty', 'notApprovable', 'region', 'ownStore', 'off', 'failed'].map(
    (d) => `returns.decide.${d}`,
  ),
  ...['confirmed', 'issued', 'received'].map((q) => `returns.line.${q}`),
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

  it('the Arabic is Arabic (only the role’s name in the denial is not)', () => {
    for (const key of leaves(ar).filter((k) => k !== 'access.deniedHint')) expect([key, String(get(ar, key))]).toEqual([key, expect.stringMatching(/[؀-ۿ]/)])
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
