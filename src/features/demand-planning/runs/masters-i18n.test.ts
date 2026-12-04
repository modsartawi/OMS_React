/**
 * oms 1032 — Item lists and Cover settings speak English and Arabic: every key the pages build from the server's codes
 * (a source, an approver, a scope, a setting, a refusal) exists in both locales. The en/ar mirror is `i18n-keys.test.ts`.
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/demand-planning-runs.json'
import ar from '@/locales/ar/demand-planning-runs.json'
import { APPROVERS } from '@/core/models/demand-planning-changes'
import { LIST_SOURCES } from '@/core/models/demand-planning-masters'
import { ITEM_SCOPES, ROUND_TYPES, STORE_SCOPES } from '@/core/models/demand-planning-why'
import { COVER_KINDS, type SettingRefusal } from './cover'
import type { ListRefusal } from './item-lists'

const has = (locale: unknown, key: string) =>
  typeof key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale) === 'string'

const LIST_REFUSALS: ListRefusal[] = ['place', 'item', 'from', 'period', 'reason', 'alreadyIn', 'notIn']
const SETTING_REFUSALS: SettingRefusal[] = ['value', 'from', 'period', 'reason', 'sameValue']
const PLACES = ['store', 'cluster']

describe('Item lists and Cover settings — the keys exist in both locales', () => {
  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s', (_, locale) => {
    const keys = [
      'menu.masters',
      'menu.itemLists',
      'menu.cover',
      ...['submit', 'opened', 'off', 'failedTitle', 'failed', 'noGrant'].map((k) => `masterChange.${k}`),
      ...APPROVERS.map((a) => `masterChange.approver.${a}`),
      ...['title', 'subtitle', 'scope', 'day', 'show', 'ask', 'loading', 'off', 'failedTitle', 'failed', 'clusterNote', 'inList', 'all', 'search'].map(
        (k) => `itemLists.${k}`,
      ),
      ...['always', 'from', 'noEnd', 'request', 'imported'].map((k) => `itemLists.${k}`),
      ...PLACES.flatMap((p) => [`itemLists.scopes.${p}`, `itemLists.key.${p}`, `itemLists.exceptions.${p}`, `itemLists.change.title.${p}`]),
      ...LIST_SOURCES.flatMap((s) => [`itemLists.source.${s}`, `itemLists.count.${s}`]),
      ...['item', 'category', 'grade', 'cluster', 'source', 'rule', 'state'].map((c) => `itemLists.col.${c}`),
      'itemLists.state.inForce',
      'itemLists.state.later',
      'itemLists.exceptions.none',
      ...['action', 'add', 'remove', 'item', 'from', 'to', 'toHint', 'reason'].map((k) => `itemLists.change.${k}`),
      ...LIST_REFUSALS.map((r) => `itemLists.change.refusal.${r}`),
      ...['button', 'title', 'close', 'day', 'refusal.day', 'refusal.reason'].map((k) => `itemLists.end.${k}`),
      ...['title', 'subtitle', 'store', 'item', 'day', 'show', 'onlyOne', 'ask', 'loading', 'off', 'failedTitle', 'failed'].map((k) => `cover.${k}`),
      ...['setting', 'value', 'setBy', 'rank', 'since', 'request'].map((c) => `cover.col.${c}`),
      ...['button', 'title', 'storeScope', 'itemScope', 'value', 'rank', 'wins', 'loses'].map((k) => `cover.change.${k}`),
      ...SETTING_REFUSALS.map((r) => `cover.change.refusal.${r}`),
      // reused from Why this quantity
      ...COVER_KINDS.map((k) => `why.kind.${k}`),
      ...STORE_SCOPES.map((s) => `why.storeScope.${s}`),
      ...ITEM_SCOPES.map((s) => `why.itemScope.${s}`),
      ...ROUND_TYPES.map((r) => `why.rounding.${r}`),
      ...['category', 'supplier', 'cluster', 'warehouses', 'unknown'].map((k) => `why.place.${k}`),
      ...['none', 'always', 'until', 'order'].map((k) => `why.settings.${k}`),
    ]
    for (const key of keys) expect([key, has(locale, key)]).toEqual([key, true])
  })
})
