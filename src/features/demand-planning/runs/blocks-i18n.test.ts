/**
 * oms 1031 — Blocks and uplifts speaks English and Arabic: every key the page builds, from its own words and from the
 * server's codes (a kind, a scope, a state, a tab, a form field), exists in both locales. The en/ar mirror itself is
 * `i18n-keys.test.ts`.
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/demand-planning-runs.json'
import ar from '@/locales/ar/demand-planning-runs.json'
import { BLOCK_ITEM_SCOPES, BLOCK_KINDS, BLOCK_STORE_SCOPES } from '@/core/models/demand-planning-blocks'
import { BLOCK_TABS, type DraftField, type RowState } from './blocks'

const has = (locale: unknown, key: string) =>
  typeof key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale) === 'string'

const STATES: RowState[] = ['inForce', 'ending', 'review', 'waiting', 'ended']
const FIELDS: DraftField[] = ['itemKey', 'storeKey', 'from', 'to', 'percent', 'reason']

describe('Blocks and uplifts — the keys exist in both locales', () => {
  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s', (_, locale) => {
    const keys = [
      'menu.masters',
      'menu.blocks',
      ...['title', 'subtitle', 'loading', 'off', 'failedTitle', 'failed', 'empty', 'tabsLabel', 'waitingNote', 'capped', 'request'].map(
        (k) => `blocks.${k}`,
      ),
      ...BLOCK_TABS.flatMap((tab) => [`blocks.tab.${tab}`, `blocks.hint.${tab}`]),
      ...BLOCK_KINDS.flatMap((k) => [`blocks.kind.${k}`, `blocks.kinds.${k}`]),
      ...['store', 'item', 'apply', 'clear'].map((k) => `blocks.filter.${k}`),
      ...['kind', 'what', 'where', 'from', 'to', 'raise', 'reason', 'state', 'request'].map((c) => `blocks.col.${c}`),
      ...STATES.map((s) => `blocks.state.${s}`),
      'blocks.state.endsToday',
      'blocks.state.endsTomorrow',
      ...['always', 'noEnd', 'percent'].map((k) => `blocks.value.${k}`),
      ...['imported', 'request'].map((o) => `blocks.origin.${o}`),
      ...BLOCK_STORE_SCOPES.map((s) => `blocks.storeScope.${s}`),
      ...BLOCK_ITEM_SCOPES.map((s) => `blocks.itemScope.${s}`),
      ...BLOCK_STORE_SCOPES.map((s) => `why.storeScope.${s}`),
      ...BLOCK_ITEM_SCOPES.map((s) => `why.itemScope.${s}`),
      ...[
        'title',
        'open',
        'cancel',
        'kind',
        'what',
        'whatKey',
        'where',
        'whereKey',
        'from',
        'to',
        'toHintBlock',
        'toHintUplift',
        'percent',
        'reason',
        'submit',
        'sending',
        'failedTitle',
        'failed',
        'noGrant',
        'nothingInForce',
      ].map((k) => `blocks.form.${k}`),
      ...FIELDS.map((f) => `blocks.form.error.${f}`),
      // The request a proposal opened is said by the masters' one toast (`masterChange.opened`), then its page opens.
    ]
    for (const key of keys) expect([key, has(locale, key)]).toEqual([key, true])
  })
})
