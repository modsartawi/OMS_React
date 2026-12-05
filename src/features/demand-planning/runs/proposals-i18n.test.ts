// oms 1039: every key the Proposals page builds from data is in both locale files, the isolating slots match, and the
// Arabic is Arabic. (The en/ar mirror of every key is `i18n-keys.test.ts`'s.)
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/demand-planning-runs.json'
import ar from '@/locales/ar/demand-planning-runs.json'
import { MEASURE_READINGS, TRIP_STATES } from '@/core/models/demand-planning-transfers'
import { PROPOSAL_TABS } from './proposals'

const get = (locale: unknown, key: string) =>
  key.split('.').reduce<unknown>((n, p) => (n as Record<string, unknown> | undefined)?.[p], locale)
const slots = (text: string) => [...text.matchAll(/<(\w+)>/g)].map((m) => m[1]).sort()

const KEYS = [
  ...TRIP_STATES.map((s) => `proposals.state.${s}`),
  'proposals.state.unknown',
  ...PROPOSAL_TABS.map((t) => `proposals.tab.${t}`),
  'proposals.tab.deadstockOff',
  ...['shortage', 'deadstock', 'approved'].map((t) => `proposals.empty.${t}`),
  ...['decided', 'approvedByYou', 'refusedByYou', 'notApprovable', 'notFound', 'off', 'failed', 'approved', 'refused'].map(
    (d) => `proposals.decide.${d}`,
  ),
  'proposals.reason.unanswered',
  'proposals.col.refusedByDrs',
  ...['required', 'tooLong', 'title', 'reason', 'hint', 'cancel', 'confirm'].map((r) => `proposals.refuse.${r}`),
  ...['checking', 'deniedTitle', 'deniedHint', 'unreachableTitle', 'unreachableHint'].map((a) => `proposals.access.${a}`),
  ...['none', 'waiting', 'running', 'done', 'failed'].map((s) => `proposals.nightStatus.${s}`),
  ...['one', 'two', 'three', 'four'].map((s) => `proposals.onApproval.${s}`),
  ...['keeps', 'cover', 'pairs', 'minimum', 'excluded', 'deadstock'].map((r) => `proposals.rules.${r}`),
  // BackOffice 4753: the measured tab.
  ...MEASURE_READINGS.map((r) => `proposals.measured.reading.${r}`),
  ...['shortage', 'deadstock'].map((c) => `proposals.measured.case.${c}`),
  ...['failed', 'waiting'].map((w) => `proposals.measured.week.${w}`),
  ...['received', 'sold', 'share', 'reading'].map((c) => `proposals.measured.col.${c}`),
  ...[
    'from',
    'to',
    'note',
    'off',
    'failedTitle',
    'empty',
    'totalShare',
    'totalTrips',
    'title',
    'received',
    'receivedNoDoc',
    'window',
    'share',
    'soldBeyond',
  ].map((k) => `proposals.measured.${k}`),
  'menu.transfers',
  'menu.proposals',
]

describe('demand-planning-runs proposals — en and ar', () => {
  it.each([en, ar])('hold every key the page builds', (locale) => {
    for (const key of KEYS) expect([key, typeof get(locale, key)]).toEqual([key, 'string'])
  })

  it('keep the same isolating slots in every sentence', () => {
    const leaves = (node: unknown, prefix: string): string[] =>
      typeof node === 'object' && node !== null ? Object.entries(node).flatMap(([k, v]) => leaves(v, `${prefix}.${k}`)) : [prefix]
    for (const key of leaves(get(en, 'proposals'), 'proposals'))
      expect([key, slots(String(get(ar, key)))]).toEqual([key, slots(String(get(en, key)))])
  })

  it('the Arabic is Arabic', () => {
    for (const key of KEYS.filter((k) => !k.includes('access.deniedHint')))
      expect([key, String(get(ar, key))]).toEqual([key, expect.stringMatching(/[؀-ۿ]/)])
  })
})

describe('a percentage is one value (finding 9)', () => {
  it.each([en, ar])('no sentence carries a % outside the isolate of the share', (locale) => {
    for (const key of ['totalShare', 'share', 'percent'].map((k) => `proposals.measured.${k}`))
      expect([key, String(get(locale, key))]).toEqual([key, expect.not.stringMatching(/%/)])
  })
})
