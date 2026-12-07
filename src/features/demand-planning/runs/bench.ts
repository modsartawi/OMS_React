// The test bench's rules (oms 1049, BackOffice spec 4791 ticket 4792). Pure: no React, no `t`.
//
// A bench run replays a past period of a warehouse under each method it was asked for and scores it per method x speed
// class x category, with a total per method (`all`/`all`). The page shows the methods side by side and NAMES the better
// figure; the spec's goal is the same stock value with fewer empty-shelf days.

import { apiErrorCode, apiErrorData } from '@/core/api'
import { SPEED_CLASSES, type BenchRun, type BenchScore } from '@/core/models/demand-planning-forecast'
import { POLL_MS } from './runs'

/** The figures compared, in the table's order. */
export const BENCH_METRICS = ['emptyShelfDays', 'unitsShort', 'stockValueAvg', 'stockUnitsAvg', 'stockDays', 'units', 'lines'] as const
export type BenchMetric = (typeof BENCH_METRICS)[number]

/** The figures where less is better; units and lines ordered are shown, never judged. */
const LOWER_IS_BETTER: readonly BenchMetric[] = ['emptyShelfDays', 'unitsShort', 'stockValueAvg', 'stockUnitsAvg', 'stockDays']

/** The figures a group table can show. */
export const GROUP_METRICS = ['emptyShelfDays', 'unitsShort', 'stockValueAvg', 'stockDays'] as const
export type GroupMetric = (typeof GROUP_METRICS)[number]

/** A method's figure, or null when the run holds no score for it. */
export type MethodValues = Record<string, number | null>

/** The method with the better figure; `same` when they tie; null when the figure is not judged or a method has none. */
export type Better = string | 'same' | null

export interface TotalRow {
  metric: BenchMetric
  values: MethodValues
  better: Better
}

export interface GroupRow {
  key: string
  values: MethodValues
  better: Better
}

const round = (n: number, places: number) => {
  const f = 10 ** places
  return Math.round(n * f) / f
}

function betterOf(values: MethodValues, judged: boolean): Better {
  const entries = Object.entries(values)
  if (!judged || entries.length < 2 || entries.some(([, v]) => v === null)) return null
  const min = Math.min(...entries.map(([, v]) => v as number))
  const best = entries.filter(([, v]) => v === min)
  return best.length === entries.length ? 'same' : best.length === 1 ? best[0][0] : null
}

/** The run's methods in its own order; a run that lists none is read off its scores. */
function methodsOf(run: BenchRun): string[] {
  if (run.methods?.length) return run.methods
  return [...new Set((run.scores ?? []).map((s) => s.method))]
}

const totalOf = (run: BenchRun, method: string): BenchScore | undefined =>
  (run.scores ?? []).find((s) => s.method === method && s.speedClass === 'all' && s.category === 'all')

/** The methods' totals side by side: a row per figure, a value per method, the better method named. */
export function compareTotals(run: BenchRun): TotalRow[] {
  if (!run.scores?.length) return []
  const methods = methodsOf(run)
  return BENCH_METRICS.map((metric) => {
    const values: MethodValues = Object.fromEntries(methods.map((m) => [m, totalOf(run, m)?.[metric] ?? null]))
    return { metric, values, better: betterOf(values, LOWER_IS_BETTER.includes(metric)) }
  })
}

/** Stock held over the sale a day: the server's `BenchScore.DaysOf`, two places; 0 when nothing sold. */
const stockDays = (stockUnits: number, sold: number, days: number) => (sold > 0 && days > 0 ? round((stockUnits * days) / sold, 2) : 0)

/**
 * One figure by speed class (the categories summed) or by category (the classes summed), a value per method and the better
 * named. Classes in their order (fast … new), categories by name. Stock days are worked out from the group's own stock and sale.
 */
export function compareByGroup(run: BenchRun, by: 'speedClass' | 'category', metric: GroupMetric): GroupRow[] {
  const methods = methodsOf(run)
  const cells = (run.scores ?? []).filter((s) => s.speedClass !== 'all' && s.category !== 'all')
  const keys = [...new Set(cells.map((s) => s[by]))]
  // A class the page does not know sorts after the known ones (indexOf's -1 would put it first).
  const order = (k: string) => {
    const at = (SPEED_CLASSES as readonly string[]).indexOf(k)
    return at < 0 ? SPEED_CLASSES.length : at
  }
  keys.sort(by === 'speedClass' ? (a, b) => order(a) - order(b) : (a, b) => a.localeCompare(b))
  return keys.map((key) => {
    const values: MethodValues = Object.fromEntries(
      methods.map((m) => {
        const mine = cells.filter((s) => s.method === m && s[by] === key)
        if (mine.length === 0) return [m, null]
        const sum = (f: keyof BenchScore) => mine.reduce((n, s) => n + Number(s[f] ?? 0), 0)
        const value = metric === 'stockDays' ? stockDays(sum('stockUnitsAvg'), sum('soldUnits'), run.days) : round(sum(metric), 3)
        return [m, value]
      }),
    )
    return { key, values, better: betterOf(values, true) }
  })
}

/** The server's category for an item with none (`UnmetDemandReads.Unclassified`); the page writes it in words. */
export const BENCH_NO_CATEGORY = '(unclassified)'

/** A category key that names no category: the server's sentinel, or an empty key. */
export const isNoCategory = (key: string): boolean => !key || key === BENCH_NO_CATEGORY

export interface Verdict {
  /** The method with the fewest empty-shelf days. */
  best: string
  /**
   * The method it is set against: the first listed that leaves strictly more empty-shelf days (today's, as a rule) — never
   * one that ties the best, which would read "0 fewer days".
   */
  against: string
  fewerDays: number
  /**
   * The stock value held, best against the other, in percent (one place); negative = less stock. Null when the other held no
   * stock value: there is no share of nothing, and it is not "the same".
   */
  valueChange: number | null
}

/** The goal in words: which method leaves the fewest empty-shelf days, and what it costs in stock value. */
export function verdict(run: BenchRun): Verdict | null {
  const methods = methodsOf(run).filter((m) => totalOf(run, m))
  if (methods.length < 2) return null
  const days = (m: string) => totalOf(run, m)!.emptyShelfDays
  const best = methods.reduce((a, b) => (days(b) < days(a) ? b : a))
  const against = methods.find((m) => days(m) > days(best))
  if (!against) return null
  const value = (m: string) => totalOf(run, m)!.stockValueAvg
  const base = value(against)
  return {
    best,
    against,
    fewerDays: round(days(against) - days(best), 3),
    valueChange: base === 0 ? null : round(((value(best) - base) * 100) / base, 1),
  }
}

/** The verdict's sentences: more, less or the same stock value held, or one that cannot be compared (the other held none). */
export const VERDICT_SENTENCES = ['more', 'less', 'same', 'unknown'] as const
export type VerdictSentence = (typeof VERDICT_SENTENCES)[number]

/** Which sentence a verdict reads in: by the sign of its stock value change. */
export function verdictSentence(v: Verdict): VerdictSentence {
  if (v.valueChange === null) return 'unknown'
  return v.valueChange > 0 ? 'more' : v.valueChange < 0 ? 'less' : 'same'
}

/** `DemandPlanningBenchRefusal.History`. */
export const HISTORY_REFUSAL = 'DP-BENCH-HISTORY'

/** A period refused for history: the day the sales history starts (`''` when none is held) and the day the period needed. */
export function benchRefusal(error: unknown): { historyFrom: string; neededFrom: string } | null {
  const data = apiErrorData(error) as { code?: unknown; historyFrom?: unknown; neededFrom?: unknown } | null
  if (apiErrorCode(error) !== HISTORY_REFUSAL && data?.code !== HISTORY_REFUSAL) return null
  const day = (v: unknown) => (typeof v === 'string' ? v.slice(0, 10) : '')
  return { historyFrom: day(data?.historyFrom), neededFrom: day(data?.neededFrom) }
}

/** The server's `DemandPlanningBench.MaxDays`. */
export const MAX_BENCH_DAYS = 366

export type BenchBlock = 'warehouse' | 'period' | 'past' | 'tooLong' | 'methods'

const DAY = /^\d{4}-\d{2}-\d{2}$/

/** Why Start cannot be pressed yet (the server's own checks, said before asking), or null. Days `yyyy-MM-dd`, local. */
export function benchBlock(input: { warehouse: string; from: string; to: string; methods: string[] }, today: string): BenchBlock | null {
  if (!input.warehouse) return 'warehouse'
  if (!DAY.test(input.from) || !DAY.test(input.to) || input.from > input.to) return 'period'
  if (input.to >= today) return 'past'
  const local = (day: string) => {
    const [y, m, d] = day.split('-').map(Number)
    return new Date(y, m - 1, d).getTime()
  }
  const days = Math.round((local(input.to) - local(input.from)) / 86_400_000) + 1
  if (days > MAX_BENCH_DAYS) return 'tooLong'
  if (input.methods.length === 0) return 'methods'
  return null
}

/** A run still to be replayed. */
export const benchOpen = (run: Pick<BenchRun, 'state'>): boolean => run.state === 'waiting' || run.state === 'running'

/** Poll while any listed run is open. */
export const benchPoll = (runs: readonly Pick<BenchRun, 'state'>[] | undefined): number | false => (runs?.some(benchOpen) ? POLL_MS : false)
