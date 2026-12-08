/**
 * oms 1060 — the `insurance-cancellation` namespace ships English and Arabic together: registered, the Arabic mirrors the
 * English keys and interpolations exactly, no sentence is empty, the Arabic is Arabic, and every key the pages BUILD from
 * data (a state, an event, a block, a group, a column, a list) has words in both. Prior art: special requests (oms 1047).
 */
import { describe, expect, it } from 'vitest'
import i18n from '@/core/i18n'
import en from '@/locales/en/insurance-cancellation.json'
import ar from '@/locales/ar/insurance-cancellation.json'
import type { RaiseBlock, ReasonFormBlock, RejectBlock } from './rules'
import { IC_EVENT_KINDS, IC_FIGURE_GROUPS, IC_REASON_LISTS, IC_STATES } from './wire'

function leaves(node: unknown, prefix = ''): string[] {
  if (typeof node !== 'object' || node === null) return [prefix]
  return Object.entries(node).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k))
}
const get = (locale: unknown, key: string) => key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale)

/** Sentences with no word in them: the language names, a payer option's shape, the dash of "no hours". */
const NO_WORDS = ['lang.en', 'lang.ar', 'team.payerOption', 'figures.noHours']

describe('insurance-cancellation — registered, en and ar mirror each other', () => {
  it('is registered in both languages', () => {
    expect(i18n.hasResourceBundle('en', 'insurance-cancellation')).toBe(true)
    expect(i18n.hasResourceBundle('ar', 'insurance-cancellation')).toBe(true)
  })

  it('the same keys', () => {
    expect(leaves(ar).sort()).toEqual(leaves(en).sort())
  })

  it('the same interpolations in every sentence, and no empty sentence', () => {
    const vars = (text: string) => [...text.matchAll(/{{(\w+)}}/g)].map((m) => m[1]).sort()
    for (const key of leaves(en)) {
      expect([key, vars(String(get(ar, key)))]).toEqual([key, vars(String(get(en, key)))])
      expect([key, String(get(ar, key)).trim() !== '', String(get(en, key)).trim() !== '']).toEqual([key, true, true])
    }
  })

  it('the Arabic is Arabic: every sentence with words carries Arabic letters', () => {
    for (const key of leaves(ar).filter((k) => !NO_WORDS.includes(k))) expect([key, /[؀-ۿ]/.test(String(get(ar, key)))]).toEqual([key, true])
  })
})

describe('insurance-cancellation — the keys the pages build exist', () => {
  const RAISE_BLOCKS: RaiseBlock[] = ['invoice', 'open', 'reason', 'note', 'tooLong']
  const REJECT_BLOCKS: RejectBlock[] = ['reason', 'note', 'tooLong']
  const REASON_BLOCKS: ReasonFormBlock[] = ['code', 'nameEn', 'nameAr', 'tooLong', 'sortOrder']
  const GATE = ['checking', 'deniedTitle', 'deniedHint', 'unreachableTitle', 'unreachableHint']
  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s', (_, locale) => {
    const keys = [
      ...['store', 'team', 'figures', 'reasons'].map((k) => `menu.${k}`),
      ...['access', 'teamAccess', 'figuresAccess', 'reasonsAccess'].flatMap((p) => GATE.map((k) => `${p}.${k}`)),
      ...IC_STATES.map((s) => `state.${s}`),
      'state.unknown',
      ...['overdue', 'due'].map((k) => `wait.${k}`),
      ...IC_EVENT_KINDS.map((e) => `event.${e}`),
      'event.other',
      ...['Executed', 'Rejected', 'Withdrawn'].map((s) => `request.closed.${s}`),
      ...['waiting', 'answered', 'all'].map((k) => `store.tab.${k}`),
      ...['number', 'day'].map((k) => `raise.by.${k}`),
      ...['type', 'size'].map((k) => `raise.fileRefused.${k}`),
      ...RAISE_BLOCKS.map((b) => `raise.block.${b}`),
      ...REJECT_BLOCKS.map((b) => `answer.block.${b}`),
      'block.tooLong',
      ...['yes', 'no', 'unread'].map((k) => `facts.return.${k}`),
      ...['totals', ...IC_FIGURE_GROUPS].flatMap((g) => [`figures.group.${g}`, `figures.head.${g}`]),
      ...['requests', 'executed', 'rejected', 'withdrawn', 'waiting', 'overdue', 'avgHours', 'p90Hours'].map((c) => `figures.col.${c}`),
      ...['order', 'tooLong'].map((b) => `figures.block.${b}`),
      ...IC_REASON_LISTS.map((k) => `reasons.kind.${k}`),
      ...REASON_BLOCKS.map((b) => `reasons.block.${b}`),
      ...['en', 'ar'].map((k) => `lang.${k}`),
    ]
    for (const key of keys) expect([key, typeof get(locale, key)]).toEqual([key, 'string'])
  })
})
