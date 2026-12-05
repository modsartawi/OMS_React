/**
 * oms 1049 (BackOffice spec 4791, ticket 4792): the test bench's rules — the methods side by side with the better figure named,
 * by speed class and by category; a refused period's history date; the start form's blocks; polling while a run is open.
 */
import { describe, expect, it } from 'vitest'
import { ApiError } from '@/core/api'
import type { BenchRun, BenchScore } from '@/core/models/demand-planning-forecast'
import { benchBlock, benchPoll, benchRefusal, compareByGroup, compareTotals, isNoCategory, verdict, verdictSentence } from './bench'

const score = (over: Partial<BenchScore>): BenchScore => ({
  method: 'today',
  speedClass: 'all',
  category: 'all',
  storeItems: 0,
  lines: 0,
  units: 0,
  emptyShelfDays: 0,
  unitsShort: 0,
  soldUnits: 0,
  stockUnitsAvg: 0,
  stockValueAvg: 0,
  stockDays: 0,
  ...over,
})

// Two methods over two classes and two categories, 30 days. Totals are the server's own (`all`/`all`).
const scores: BenchScore[] = [
  score({ method: 'today', emptyShelfDays: 40, unitsShort: 25, stockValueAvg: 1200, stockUnitsAvg: 300, stockDays: 18, units: 900, lines: 60 }),
  score({ method: 'in-stock-days', emptyShelfDays: 28, unitsShort: 25, stockValueAvg: 1250.5, stockUnitsAvg: 310, stockDays: 18.6, units: 950, lines: 62 }),
  score({ method: 'today', speedClass: 'fast', category: 'A', emptyShelfDays: 10, soldUnits: 300, stockUnitsAvg: 100, stockValueAvg: 500 }),
  score({ method: 'today', speedClass: 'fast', category: 'B', emptyShelfDays: 6, soldUnits: 100, stockUnitsAvg: 60, stockValueAvg: 200 }),
  score({ method: 'today', speedClass: 'slow', category: 'A', emptyShelfDays: 24, soldUnits: 20, stockUnitsAvg: 140, stockValueAvg: 500 }),
  score({ method: 'in-stock-days', speedClass: 'fast', category: 'A', emptyShelfDays: 4, soldUnits: 300, stockUnitsAvg: 110, stockValueAvg: 520 }),
  score({ method: 'in-stock-days', speedClass: 'fast', category: 'B', emptyShelfDays: 6, soldUnits: 100, stockUnitsAvg: 60, stockValueAvg: 200 }),
  score({ method: 'in-stock-days', speedClass: 'slow', category: 'A', emptyShelfDays: 18, soldUnits: 20, stockUnitsAvg: 140, stockValueAvg: 530.5 }),
]

const run = (over: Partial<BenchRun> = {}): BenchRun => ({
  benchRunId: '01BENCH',
  warehouse: 'DR01',
  from: '2026-10-01T00:00:00',
  to: '2026-10-30T00:00:00',
  methods: ['today', 'in-stock-days'],
  state: 'done',
  startedBy: 'ali',
  addedTime: '2026-12-05T08:00:00',
  finishedTime: '2026-12-05T08:03:00',
  error: '',
  attempts: 1,
  salesFrom: '2024-01-01T00:00:00',
  stockFrom: null,
  stores: 2,
  storeItems: 40,
  days: 30,
  note: '',
  scores,
  ...over,
})

describe('compareTotals — the methods side by side, the better figure named', () => {
  it('one row per figure, a column per method in the run’s order, and which method is better', () => {
    const rows = compareTotals(run())
    const by = (metric: string) => rows.find((r) => r.metric === metric)!
    expect(rows.map((r) => r.metric)).toEqual(['emptyShelfDays', 'unitsShort', 'stockValueAvg', 'stockUnitsAvg', 'stockDays', 'units', 'lines'])
    expect(by('emptyShelfDays')).toEqual({ metric: 'emptyShelfDays', values: { today: 40, 'in-stock-days': 28 }, better: 'in-stock-days' })
    expect(by('stockValueAvg').better).toBe('today')
    expect(by('unitsShort').better).toBe('same')
    // Units and lines ordered are not judged: more is neither better nor worse.
    expect(by('units').better).toBeNull()
    expect(by('lines').better).toBeNull()
  })

  it('a method with no score reads as absent, and then nothing is judged', () => {
    const rows = compareTotals(run({ methods: ['today', 'shelf-minimum'] }))
    expect(rows[0].values).toEqual({ today: 40, 'shelf-minimum': null })
    expect(rows[0].better).toBeNull()
  })

  it('no score at all (a run not done): no rows', () => {
    expect(compareTotals(run({ scores: [], state: 'running' }))).toEqual([])
  })
})

describe('compareByGroup — by speed class and by category', () => {
  it('by speed class: the categories summed, in the classes’ order, the better method named', () => {
    const rows = compareByGroup(run(), 'speedClass', 'emptyShelfDays')
    expect(rows).toEqual([
      { key: 'fast', values: { today: 16, 'in-stock-days': 10 }, better: 'in-stock-days' },
      { key: 'slow', values: { today: 24, 'in-stock-days': 18 }, better: 'in-stock-days' },
    ])
  })

  it('a speed class the page does not know sorts after the known ones, never first', () => {
    const odd = [...scores, score({ method: 'today', speedClass: 'zz-unknown', category: 'A', emptyShelfDays: 1 })]
    expect(compareByGroup(run({ scores: odd }), 'speedClass', 'emptyShelfDays').map((r) => r.key)).toEqual(['fast', 'slow', 'zz-unknown'])
  })

  it('the server’s no-category sentinel (and an empty key) is "no category", never shown as its code', () => {
    expect(['(unclassified)', '', 'Skin care'].map(isNoCategory)).toEqual([true, true, false])
  })

  it('by category: the classes summed, by name', () => {
    expect(compareByGroup(run(), 'category', 'stockValueAvg')).toEqual([
      { key: 'A', values: { today: 1000, 'in-stock-days': 1050.5 }, better: 'today' },
      { key: 'B', values: { today: 200, 'in-stock-days': 200 }, better: 'same' },
    ])
  })

  it('stock days of a group are its stock over its sale a day, not a sum of days', () => {
    // fast: today 160 held on 400 sold over 30 days = 12 days; slow: 140 held on 20 sold = 210 days.
    expect(compareByGroup(run(), 'speedClass', 'stockDays').map((r) => [r.key, r.values.today])).toEqual([
      ['fast', 12],
      ['slow', 210],
    ])
  })
})

describe('verdict — the goal in words: fewer empty-shelf days for about the same stock value', () => {
  it('names the method with the fewest empty-shelf days, how many fewer, and the stock value beside it', () => {
    expect(verdict(run())).toEqual({ best: 'in-stock-days', against: 'today', fewerDays: 12, valueChange: 4.2 })
  })

  it('none with a single method, or when every method leaves the same days', () => {
    expect(verdict(run({ methods: ['today'] }))).toBeNull()
    const same = scores.map((s) => (s.speedClass === 'all' ? { ...s, emptyShelfDays: 40 } : s))
    expect(verdict(run({ scores: same }))).toBeNull()
  })

  it('set against a method strictly worse, never one that ties the best ("0 fewer days")', () => {
    // today and in-stock-days tie on 28; the third leaves 35: the verdict sets the best against that one.
    const third = score({ method: 'average', emptyShelfDays: 35, stockValueAvg: 1000 })
    const tied = [...scores.map((s) => (s.speedClass === 'all' && s.method === 'today' ? { ...s, emptyShelfDays: 28 } : s)), third]
    expect(verdict(run({ methods: ['today', 'in-stock-days', 'average'], scores: tied }))).toEqual({ best: 'today', against: 'average', fewerDays: 7, valueChange: 20 })
  })

  it('the stock value change is unknown when the method set against held none, never "the same stock value"', () => {
    const none = scores.map((s) => (s.speedClass === 'all' && s.method === 'today' ? { ...s, stockValueAvg: 0 } : s))
    expect(verdict(run({ scores: none }))).toEqual({ best: 'in-stock-days', against: 'today', fewerDays: 12, valueChange: null })
  })

  it('the sentence: more, less or the same stock value, or a stock value that cannot be compared', () => {
    const v = { best: 'a', against: 'b', fewerDays: 3 }
    expect([4.2, -1, 0, null].map((valueChange) => verdictSentence({ ...v, valueChange }))).toEqual(['more', 'less', 'same', 'unknown'])
  })
})

describe('benchRefusal — a period before the history held says where the history starts', () => {
  const refused = (data: unknown, code = 'DP-BENCH-HISTORY') =>
    new ApiError('business', 'before the history', 400, [{ errorCode: code, errorMessage: 'x' } as never], data)

  it('reads the day the history starts, and the day the period needed', () => {
    expect(benchRefusal(refused({ code: 'DP-BENCH-HISTORY', historyFrom: '2025-03-01', neededFrom: '2024-10-01', benchRunId: '01B' }))).toEqual({
      historyFrom: '2025-03-01',
      neededFrom: '2024-10-01',
    })
  })

  it('no history held at all: the date is empty, still a history refusal', () => {
    expect(benchRefusal(refused({ code: 'DP-BENCH-HISTORY', historyFrom: null }))).toEqual({ historyFrom: '', neededFrom: '' })
  })

  it('another refusal, or not a refusal, is not this one', () => {
    expect(benchRefusal(refused({ code: 'DP-BENCH-INVALID' }, 'DP-BENCH-INVALID'))).toBeNull()
    expect(benchRefusal(new Error('boom'))).toBeNull()
  })
})

describe('benchBlock — why Start cannot be pressed yet', () => {
  const today = '2026-12-05'
  const ok = { warehouse: 'DR01', from: '2026-10-01', to: '2026-10-30', methods: ['today'] }

  it('a warehouse, a period in order and in the past, a method', () => {
    expect(benchBlock(ok, today)).toBeNull()
    expect(benchBlock({ ...ok, warehouse: '' }, today)).toBe('warehouse')
    expect(benchBlock({ ...ok, from: '' }, today)).toBe('period')
    expect(benchBlock({ ...ok, from: '2026-11-01' }, today)).toBe('period')
    expect(benchBlock({ ...ok, to: today }, today)).toBe('past')
    expect(benchBlock({ ...ok, methods: [] }, today)).toBe('methods')
  })

  it('at most 366 days (the server’s MaxDays)', () => {
    expect(benchBlock({ ...ok, from: '2025-09-30', to: '2026-10-01' }, today)).toBe('tooLong')
    expect(benchBlock({ ...ok, from: '2025-10-01', to: '2026-10-01' }, today)).toBeNull()
  })
})

describe('benchPoll — re-read while a run waits or replays', () => {
  it('polls a waiting or running run, stops once it is done, failed or refused', () => {
    expect(benchPoll([run({ state: 'waiting' })])).toBe(5000)
    expect(benchPoll([run({ state: 'done' }), run({ state: 'running' })])).toBe(5000)
    expect(benchPoll([run({ state: 'done' }), run({ state: 'failed' }), run({ state: 'refused' })])).toBe(false)
    expect(benchPoll(undefined)).toBe(false)
  })
})
