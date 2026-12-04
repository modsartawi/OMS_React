/**
 * oms 1035 — the `demand-planning-other-orders` namespace ships English and Arabic together, the Arabic file mirroring the
 * English keys and interpolations exactly, and every key the pages build from data (an order type, a state, a Send block,
 * where a line is) exists in both. 1036-1038 add their words here and extend the lists below.
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/demand-planning-other-orders.json'
import ar from '@/locales/ar/demand-planning-other-orders.json'
import { EXTRA_ORDER_STATES, ORDER_TYPES } from '@/core/models/demand-planning-other-orders'
import { URGENT_STATES } from '@/core/models/demand-planning-urgent'
import { OPENING_REFUSALS, OPENING_STATES } from '@/core/models/demand-planning-opening'
import { EXTRA_ORDER_REFUSALS } from '@/core/models/demand-planning-other-orders'
import { PUSH_BASES, PUSH_GUARDS, PUSH_MEASURE_STATUSES, PUSH_READINGS, PUSH_REFUSALS } from '@/core/models/demand-planning-pushes'

function leaves(node: unknown, prefix = ''): string[] {
  if (typeof node !== 'object' || node === null) return [prefix]
  return Object.entries(node).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k))
}

const get = (locale: unknown, key: string) =>
  key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale)

describe('demand-planning-other-orders — en and ar mirror each other', () => {
  it('the same keys', () => {
    expect(leaves(ar).sort()).toEqual(leaves(en).sort())
  })

  it('the same interpolations in every sentence, and no empty sentence', () => {
    const vars = (text: string) => [...text.matchAll(/{{(\w+)}}/g)].map((m) => m[1]).sort()
    for (const key of leaves(en)) {
      expect([key, vars(String(get(ar, key)))]).toEqual([key, vars(String(get(en, key)))])
      expect([key, String(get(ar, key)).trim() !== '']).toEqual([key, true])
    }
  })
})

describe('demand-planning-other-orders — the keys the pages build exist', () => {
  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s', (_, locale) => {
    const keys = [
      'title',
      'subtitle',
      'menu.group',
      'menu.manual',
      ...['checking', 'deniedTitle', 'deniedHint', 'unreachableTitle', 'unreachableHint'].map((k) => `access.${k}`),
      ...ORDER_TYPES.map((t) => `type.${t}`),
      ...EXTRA_ORDER_STATES.map((s) => `state.${s}`),
      ...['warehouse', 'reason', 'reasonTooLong', 'lines', 'bad', 'duplicate', 'tooMany'].map((b) => `editor.block.${b}`),
      ...['drawn', 'waiting', 'draft', 'cancelled'].map((w) => `where.${w}`),
      ...['type', 'regularQty', 'extraQty'].map((c) => `typeCol.${c}`),
      ...['label', 'all'].map((k) => `typeFilter.${k}`),
      // oms 1038: the urgent requests' words built from data (a state, an answer, a block, how far the last order got).
      'menu.urgent',
      'menu.urgentStore',
      ...['checking', 'deniedTitle', 'deniedHint', 'unreachableTitle', 'unreachableHint'].flatMap((k) => [`urgentAccess.${k}`, `urgentStoreAccess.${k}`]),
      ...URGENT_STATES.map((s) => `urgentState.${s}`),
      ...['open', 'approved', 'reduced', 'refused', 'expected'].map((k) => `urgentAnswer.${k}`),
      ...['store', 'limit', 'item', 'qty', 'reason', 'noteTooLong'].map((b) => `urgentStore.form.block.${b}`),
      ...['qty', 'more', 'warehouse', 'reason', 'tooLong'].map((b) => `urgent.answer.block.${b}`),
      ...['never', 'pending', 'notSent', 'skipped', 'unknown', 'sent', 'issued', 'issuedShort', 'received', 'notDelivered'].map((k) => `urgent.last.${k}`),
      ...['toAnswer', 'answered', 'storeUsers'].map((k) => `urgent.tabs.${k}`),
    ]
    for (const key of keys) expect([key, typeof get(locale, key)]).toEqual([key, 'string'])
  })
})

describe('demand-planning-other-orders — the opening order keys the page builds exist (oms 1037)', () => {
  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s', (_, locale) => {
    const keys = [
      'opening.menu',
      'opening.title',
      'opening.subtitle',
      ...['checking', 'deniedTitle', 'deniedHint', 'unreachableTitle', 'unreachableHint'].map((k) => `opening.access.${k}`),
      ...OPENING_STATES.map((s) => `opening.state.${s}`),
      ...EXTRA_ORDER_STATES.map((s) => `state.${s}`),
      ...[...OPENING_REFUSALS, ...EXTRA_ORDER_REFUSALS].map((c) => `opening.refusal.${c}`),
      ...['free', 'released', 'drawn', 'removed', 'zero'].map((w) => `opening.where.${w}`),
      ...['empty', 'whole', 'negative', 'tooBig', 'pack'].map((b) => `opening.qtyBlock.${b}`),
      ...['store', 'warehouse', 'cover'].map((b) => `opening.generate.block.${b}`),
      ...['button', 'ask', 'yes', 'no', 'done', 'finished'].map((k) => `opening.finish.${k}`),
    ]
    for (const key of keys) expect([key, typeof get(locale, key)]).toEqual([key, 'string'])
  })
})

describe('demand-planning-other-orders — the push keys the page builds exist (oms 1036)', () => {
  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s', (_, locale) => {
    const keys = [
      'push.menu',
      'push.title',
      'push.subtitle',
      'priority.line',
      'priority.then',
      ...ORDER_TYPES.map((o) => `priority.tier.${o}`),
      ...['checking', 'deniedTitle', 'deniedHint', 'unreachableTitle', 'unreachableHint'].map((k) => `push.access.${k}`),
      ...['plans', 'new', 'measured'].map((k) => `push.tabs.${k}`),
      ...PUSH_BASES.map((b) => `push.basis.${b}`),
      ...PUSH_GUARDS.map((g) => `push.guard.${g}`),
      ...['sent', 'reduced', 'skipped'].map((k) => `push.result.${k}`),
      ...PUSH_READINGS.map((r) => `push.reading.${r}`),
      ...PUSH_MEASURE_STATUSES.map((s) => `push.measureStatus.${s}`),
      ...['store', 'item', 'qty', 'duplicate'].map((f) => `push.uploadField.${f}`),
      ...[...PUSH_REFUSALS, ...EXTRA_ORDER_REFUSALS].map((c) => `push.refusal.${c}`),
      ...['name', 'nameTooLong', 'warehouse', 'reasonTooLong', 'lines', 'bad', 'duplicate', 'tooMany', 'upload', 'ruleItems', 'ruleStores', 'ceiling', 'shelf'].map(
        (b) => `push.block.${b}`,
      ),
      ...EXTRA_ORDER_STATES.map((s) => `state.${s}`),
    ]
    for (const key of keys) expect([key, typeof get(locale, key)]).toEqual([key, 'string'])
  })
})
