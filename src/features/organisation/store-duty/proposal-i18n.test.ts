/**
 * oms 1004's keys in `store-duty` (EN and AR): every key the proposal screens build from a code — refusals, kinds,
 * reasons, weekdays, levels, missing states, form problems — exists in both languages. Parity of the whole file is the
 * shell's `i18n-keys.test.ts`.
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/store-duty.json'
import ar from '@/locales/ar/store-duty.json'
import { DUTY_PROPOSAL_CODES } from './proposal-refusals'
import { REASON_CODES, type ProposeProblem } from './propose-form'
import { DUTY_KINDS } from './wire'

const at = (locale: unknown, key: string) =>
  key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale)

const PROBLEMS: ProposeProblem[] = ['fromRequired', 'toRequired', 'toBeforeFrom', 'reasonRequired', 'periodRequired', 'outsidePeriod']

const keys = [
  ...DUTY_PROPOSAL_CODES.map((c) => `propose.refusal.${c}`),
  ...DUTY_KINDS.flatMap((k) => [`propose.kind.${k}`, `propose.kindHint.${k}`]),
  ...REASON_CODES.map((r) => `propose.reasons.${r}`),
  ...PROBLEMS.map((p) => `propose.problem.${p}`),
  ...[1, 2, 3, 4, 5, 6, 7].map((d) => `awaiting.day.${d}`),
  ...['OPS_SUPERVISOR', 'OPS_SENIOR', 'OPS_DISTRICT', 'OPS_DIRECTOR', 'DUTY_ADMIN'].map((l) => `awaiting.level.${l}`),
  ...['WAITING', 'NOTHING_PROPOSED'].map((s) => `missing.state.${s}`),
  'awaiting.closed',
  'awaiting.open24',
  'propose.waitingFor',
  'propose.waitingForNobody',
]

describe('proposal keys built from codes exist in EN and AR', () => {
  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s', (_name, locale) => {
    for (const key of keys) expect([key, typeof at(locale, key)]).toEqual([key, 'string'])
  })

  it('the Arabic "waiting for" line takes the same three values as the English', () => {
    for (const v of ['{{name}}', '{{level}}', '{{position}}']) expect(at(ar, 'propose.waitingFor')).toContain(v)
  })
})
