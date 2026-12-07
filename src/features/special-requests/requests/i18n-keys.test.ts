/**
 * oms 1047 — the `special-requests` namespace ships English and Arabic together: the Arabic file mirrors the English keys and
 * interpolations exactly, no sentence is empty, and every key the pages build from data (a state, a line's words, a reason,
 * an event, a block, a kind) exists in both. 1048 adds its words here and extends the lists.
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/special-requests.json'
import ar from '@/locales/ar/special-requests.json'
import { SR_EVENT_KINDS, SR_KINDS, SR_LINE_REASONS, SR_REQUEST_STATES } from '@/core/models/special-requests'
import { LINE_WORD_KEYS } from '@/core/special-requests/requests'
import { RAISE_BLOCKS } from './form'
import { REQUEST_WAIT_WORD_KEYS, SR_LIST_STATES } from '@/core/special-requests/lists'
import { SR_INSURANCE_STATES } from '@/core/models/special-requests'

function leaves(node: unknown, prefix = ''): string[] {
  if (typeof node !== 'object' || node === null) return [prefix]
  return Object.entries(node).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k))
}

const get = (locale: unknown, key: string) => key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale)

describe('special-requests — en and ar mirror each other', () => {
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

  it('the Arabic is Arabic: every sentence but the language names carries Arabic letters', () => {
    for (const key of leaves(ar).filter((k) => k !== 'lang.en' && k !== 'lang.ar'))
      expect([key, /[؀-ۿ]/.test(String(get(ar, key)))]).toEqual([key, true])
  })
})

describe('special-requests — the keys the pages build exist', () => {
  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s', (_, locale) => {
    const keys = [
      'menu.group',
      'menu.store',
      ...['checking', 'deniedTitle', 'deniedHint', 'unreachableTitle', 'unreachableHint'].map((k) => `access.${k}`),
      ...SR_REQUEST_STATES.map((s) => `state.${s}`),
      'state.arrived',
      'state.unknown',
      ...SR_KINDS.map((k) => `kind.${k}`),
      ...LINE_WORD_KEYS.map((k) => `line.${k}`),
      ...SR_LINE_REASONS.map((r) => `reason.${r}`),
      ...SR_EVENT_KINDS.map((e) => `event.${e}`),
      ...RAISE_BLOCKS.map((b) => `raise.block.${b}`),
      ...['open', 'closed', 'all'].map((k) => `store.tab.${k}`),
      ...['type', 'size'].map((k) => `raise.fileRefused.${k}`),
      'handOver.block.receipt',
      'cancel.block.reason',
      'cancel.block.tooLong',
      ...['en', 'ar'].map((k) => `lang.${k}`),
      // oms 1048: the lists.
      ...['insurance', 'purchasing', 'all'].map((k) => `menu.${k}`),
      ...['insuranceAccess', 'purchasingAccess', 'allAccess'].flatMap((p) =>
        ['checking', 'deniedTitle', 'deniedHint', 'unreachableTitle', 'unreachableHint'].map((k) => `${p}.${k}`),
      ),
      ...REQUEST_WAIT_WORD_KEYS.map((k) => `wait.${k}`),
      ...['reason', 'note', 'tooLong', 'date', 'item'].map((k) => `lists.block.${k}`),
      ...SR_INSURANCE_STATES.flatMap((s) => [`insurance.tab.${s}`, `insurance.empty.${s}`]),
      ...['approve', 'sendBack', 'refuse'].flatMap((m) => [`insurance.send.${m}`, `insurance.sent.${m}`]),
      ...['expect', 'code', 'refuse'].flatMap((m) => [`purchasing.send.${m}`, `purchasing.sent.${m}`]),
      ...SR_LIST_STATES.map((s) => `state.${s}`),
    ]
    for (const key of keys) expect([key, typeof get(locale, key)]).toEqual([key, 'string'])
  })
})
