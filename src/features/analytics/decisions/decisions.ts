/**
 * The Decisions page's rules (oms 1057, BackOffice spec 4922): which tabs show, what the reading asks for, and how a
 * month's results split. Pure: the tabs draw from here.
 *
 * Team reads every person's decisions with names, but offers NO sort at all (rows come newest first from the server) and
 * no total per person: a person is a filter, never an order or a ranking (spec 4922).
 */
import type { Permissions } from '@/core/permissions'
import type { DecisionCountsResult, DecisionReadingQuery } from '@/core/models/business-decisions'
import { canReadMonth, canReadOwn, canReadTeam } from './access'

/** The page's i18n namespace. */
export const NS = 'decisions'

/** Every tab, in strip order. */
export const TAB_IDS = ['mine', 'team', 'month', 'usage'] as const
export type DecisionsTab = (typeof TAB_IDS)[number]

const TAB_CAN: Record<DecisionsTab, (p: Permissions) => boolean> = {
  mine: canReadOwn,
  team: canReadTeam,
  month: canReadMonth,
  usage: canReadTeam,
}

/** The tabs the reader may open, in strip order. A tab without its grant is absent. */
export const visibleTabs = (p: Permissions): DecisionsTab[] => TAB_IDS.filter((id) => TAB_CAN[id](p))

/** The tab the URL names when visible, else the first visible; null when none. */
export const openTab = (visible: readonly DecisionsTab[], asked: string | null): DecisionsTab | null =>
  visible.find((id) => id === asked) ?? visible[0] ?? null

const DAY = /^\d{4}-\d{2}-\d{2}$/
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/

/** The filters the reading tabs keep in the URL. `person` is Team's only. */
export const FILTER_KEYS = ['kind', 'category', 'family', 'reason', 'person', 'from', 'to'] as const

/**
 * The reading's query from the URL: blanks dropped, days only as `yyyy-MM-dd`, the person only on Team. Nothing else is
 * ever sent: no sort, no order.
 */
export function readingQuery(params: URLSearchParams, tab: 'mine' | 'team'): DecisionReadingQuery {
  const query: DecisionReadingQuery = {}
  for (const key of FILTER_KEYS) {
    if (key === 'person' && tab !== 'team') continue
    const value = params.get(key)?.trim()
    if (!value) continue
    if ((key === 'from' || key === 'to') && !DAY.test(value)) continue
    query[key] = value
  }
  return query
}

/** The month the URL names (`yyyy-MM`), blank otherwise: the server reads this month. */
export const monthOf = (params: URLSearchParams): string => {
  const month = params.get('month')?.trim() ?? ''
  return MONTH.test(month) ? month : ''
}

/** The results of a month, split: the measured ones (expected beside measured, never subtracted) apart from the rest. */
export interface ResultSplit {
  measured: { count: number; expected: number | null; measuredValue: number | null; changePct: number | null; comparedChangePct: number | null }
  notMeasurable: { count: number; reasons: { reason: string; count: number }[] }
  waiting: number
  due: number
}

export function resultSplit(result: DecisionCountsResult): ResultSplit {
  const reasons = Object.entries(result.notMeasurableByReason ?? {})
    .filter(([, count]) => count > 0)
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason))
  return {
    measured: {
      count: result.measured,
      expected: result.expected,
      measuredValue: result.measuredValue,
      changePct: result.changePct,
      comparedChangePct: result.comparedChangePct,
    },
    notMeasurable: { count: result.notMeasurable, reasons },
    waiting: result.waiting,
    due: result.due,
  }
}

/** The figures a decision was taken against, in this order; any other after them, by key. */
export const FIGURE_KEYS = [
  'ourEffectivePrice',
  'theirPrice',
  'gapPercent',
  'recommendedPrice',
  'clusterFrom',
  'clusterTo',
  'nightsOff',
  'nightsCounted',
  'moveWorthSar',
  'worthSarPerYear',
  'salesSar',
  'ownMedianSar',
  'proposedMedianSar',
  'decisionCount',
] as const

export interface FigureLine {
  key: string
  value: number
  /** A key with its own label; an unknown one is shown by its key. */
  known: boolean
}

export function figureLines(figures: Record<string, number> | null | undefined): FigureLine[] {
  const all = figures ?? {}
  const known = FIGURE_KEYS.filter((key) => typeof all[key] === 'number').map((key) => ({ key, value: all[key], known: true }))
  const other = Object.keys(all)
    .filter((key) => !(FIGURE_KEYS as readonly string[]).includes(key) && typeof all[key] === 'number')
    .sort()
    .map((key) => ({ key, value: all[key], known: false }))
  return [...known, ...other]
}

/** A name in the reader's language (`ar*` → Arabic), the other when that one is blank. */
export function nameIn(lang: string, nameEn: string, nameAr: string): string {
  const ar = lang.toLowerCase().startsWith('ar')
  return (ar ? nameAr || nameEn : nameEn || nameAr) ?? ''
}
