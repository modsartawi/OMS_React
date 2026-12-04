/**
 * oms 1018 — the `demand-planning-runs` namespace ships English and Arabic together, the Arabic file mirroring the English
 * keys exactly, and every key the page builds from data (an order kind, a status, a start block) exists in both.
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/demand-planning-runs.json'
import ar from '@/locales/ar/demand-planning-runs.json'
import {
  COMPARISON_KINDS,
  ORDER_KINDS,
  OUTCOMES,
  REASONS,
  RELEASE_METHODS,
  RELEASE_MODES,
  RUN_STATUSES,
  SHARING_RULES,
} from '@/core/models/demand-planning'

function leaves(node: unknown, prefix = ''): string[] {
  if (typeof node !== 'object' || node === null) return [prefix]
  return Object.entries(node).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k))
}

const has = (locale: unknown, key: string) =>
  key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale) !== undefined

describe('demand-planning-runs — en and ar mirror each other', () => {
  it('the same keys', () => {
    expect(leaves(ar).sort()).toEqual(leaves(en).sort())
  })

  it('the same interpolations in every sentence', () => {
    const vars = (text: string) => [...text.matchAll(/{{(\w+)}}/g)].map((m) => m[1]).sort()
    for (const key of leaves(en)) {
      const get = (l: unknown) => String(key.split('.').reduce<unknown>((n, p) => (n as Record<string, unknown>)[p], l))
      expect([key, vars(get(ar))]).toEqual([key, vars(get(en))])
    }
  })
})

describe('demand-planning-runs — the keys the page builds exist', () => {
  it.each([en, ar])('every kind, status, block, column and access sentence', (locale) => {
    const keys = [
      ...ORDER_KINDS.map((k) => `kind.${k}`),
      ...RUN_STATUSES.map((s) => `status.${s}`),
      ...['warehouse', 'storageLocation', 'stores', 'tooMany'].map((b) => `start.block.${b}`),
      ...['started', 'kind', 'warehouse', 'order', 'by', 'progress', 'status', 'lines'].map((c) => `runs.col.${c}`),
      ...['store', 'status', 'lines', 'attempts', 'error'].map((c) => `stores.col.${c}`),
      ...['checking', 'deniedTitle', 'deniedHint', 'unreachableTitle', 'unreachableHint'].map((a) => `access.${a}`),
      ...['item', 'description', 'storageLocation', 'averageSale', 'stock', 'reorderPoint', 'fillUpLevel', 'packageSize', 'quantity'].map(
        (c) => `order.col.${c}`,
      ),
      // oms 1020: every reason, outcome, mode, method, sharing rule, comparison kind and release block has its plain label.
      ...REASONS.map((r) => `reason.${r}`),
      'reason.other',
      'reason.none',
      ...OUTCOMES.map((o) => `outcome.${o}`),
      ...RELEASE_MODES.map((m) => `mode.${m}`),
      ...RELEASE_METHODS.map((m) => `method.${m}`),
      ...SHARING_RULES.map((r) => `sharing.${r}`),
      ...COMPARISON_KINDS.map((k) => `comparison.kind.${k}`),
      ...['off', 'direct', 'running', 'released', 'wave'].map((b) => `release.block.${b}`),
      'menu.unmet',
      'menu.comparison',
      'order.release',
      'menu.demandPlanning',
      'menu.runs',
      'title',
      'subtitle',
    ]
    for (const key of keys) expect([key, has(locale, key)]).toEqual([key, true])
  })
})
