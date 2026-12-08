/**
 * oms 1064 — the `store-targets` namespace ships English and Arabic together: the Arabic file mirrors the English keys and
 * interpolations exactly, no sentence is empty, the Arabic is Arabic, and every key the pages build from data (a state, a
 * level, a step's status, where it stands, a block) exists in both.
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/store-targets.json'
import ar from '@/locales/ar/store-targets.json'
import { ST_LEVELS, ST_REQUEST_STATES } from '@/core/models/store-targets'
import { ASK_BLOCKS, REASON_BLOCKS } from '@/core/store-targets/requests'

function leaves(node: unknown, prefix = ''): string[] {
  if (typeof node !== 'object' || node === null) return [prefix]
  return Object.entries(node).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k))
}

const get = (locale: unknown, key: string) => key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale)

describe('store-targets — en and ar mirror each other', () => {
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

describe('store-targets — the keys the pages build exist', () => {
  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s', (_, locale) => {
    const keys = [
      ...['group', 'requests', 'approvals', 'answers', 'reasons'].map((k) => `menu.${k}`),
      ...['checking', 'deniedTitle', 'deniedHint', 'unreachableTitle', 'unreachableHint'].map((k) => `access.${k}`),
      ...ST_REQUEST_STATES.map((s) => `state.${s}`),
      'state.unknown',
      ...ST_LEVELS.map((l) => `level.${l}`),
      ...['draft', 'waiting', 'withOwner', 'refused', 'declined', 'answered', 'unknown', 'nobody', 'with'].map((k) => `stands.${k}`),
      ...['sent', 'owner'].map((k) => `steps.${k}`),
      ...['pending', 'sent', 'waiting', 'done', 'refused', 'skipped', 'answered', 'declined', 'unknown'].map((k) => `steps.status.${k}`),
      ...['refused', 'declined', 'answered'].map((k) => `closing.${k}`),
      ...ASK_BLOCKS.map((b) => `ask.block.${b}`),
      ...['type', 'size'].map((k) => `ask.fileRefused.${k}`),
      ...['note', 'tooLong'].flatMap((b) => [`decide.block.${b}`, `answer.block.${b}`]),
      ...REASON_BLOCKS.map((b) => `reasons.block.${b}`),
      ...['both', 'before', 'after', 'none'].map((k) => `reasons.when.${k}`),
      ...['needsFile', 'beforePublish', 'afterPublish', 'active'].map((k) => `reasons.flag.${k}`),
      ...['open', 'closed', 'all'].map((k) => `list.tab.${k}`),
      ...['en', 'ar'].map((k) => `lang.${k}`),
    ]
    for (const key of keys) expect([key, typeof get(locale, key)]).toEqual([key, 'string'])
  })
})
