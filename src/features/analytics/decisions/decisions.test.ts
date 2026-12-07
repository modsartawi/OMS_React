/**
 * oms 1057 (BackOffice spec 4922, tickets 4932-4934): the Decisions page's rules — which tabs a reader may open, the
 * reading's filters (never a sort, never by person on Mine), and how a month's results split measured from not
 * measurable.
 */
import { describe, expect, it } from 'vitest'
import { permissionsOf } from '@/core/permissions'
import type { DecisionCountsResult } from '@/core/models/business-decisions'
import { canOpenDecisions, canReadMonth, canReadOwn, canReadTeam } from './access'
import { figureLines, monthOf, nameIn, openTab, readingQuery, resultSplit, visibleTabs } from './decisions'

const holding = (...screens: string[]) => permissionsOf({ screens })

describe('the tabs and their grants', () => {
  it('Mine needs 01, Team and Usage 06, Month 05; each tab is absent without its grant', () => {
    expect(visibleTabs(holding('BusinessDecisions:01'))).toEqual(['mine'])
    expect(visibleTabs(holding('BusinessDecisions:06'))).toEqual(['team', 'usage'])
    expect(visibleTabs(holding('BusinessDecisions:05'))).toEqual(['month'])
    expect(visibleTabs(holding('BusinessDecisions:01', 'BusinessDecisions:05', 'BusinessDecisions:06'))).toEqual(['mine', 'team', 'month', 'usage'])
    expect(visibleTabs(holding('BusinessDecisions:02', 'Analytics:03'))).toEqual([])
  })

  it('the page opens with any one of the three grants, and the predicates read one grant each', () => {
    expect(canOpenDecisions(holding('BusinessDecisions:05'))).toBe(true)
    expect(canOpenDecisions(holding('BusinessDecisions:02'))).toBe(false)
    expect(canReadOwn(holding('BusinessDecisions:06'))).toBe(false)
    expect(canReadTeam(holding('BusinessDecisions:01'))).toBe(false)
    expect(canReadMonth(holding('BusinessDecisions:06'))).toBe(false)
  })

  it('opens the tab the URL names when it is visible, else the first visible', () => {
    expect(openTab(['mine', 'team'], 'team')).toBe('team')
    expect(openTab(['mine', 'team'], 'month')).toBe('mine')
    expect(openTab(['month'], null)).toBe('month')
    expect(openTab([], 'mine')).toBeNull()
  })
})

describe('the reading filters', () => {
  const params = new URLSearchParams('tab=team&kind=price-alert&family=TIMING&person=u-7&from=2026-11-01&to=2026-11-30&sort=byName&category=')

  it('Team sends its filters with the person, drops blanks and never sends a sort', () => {
    expect(readingQuery(params, 'team')).toEqual({ kind: 'price-alert', family: 'TIMING', person: 'u-7', from: '2026-11-01', to: '2026-11-30' })
  })

  it('Mine never sends a person: it is the reader own', () => {
    expect(readingQuery(params, 'mine')).toEqual({ kind: 'price-alert', family: 'TIMING', from: '2026-11-01', to: '2026-11-30' })
  })

  it('a day that is not yyyy-MM-dd is not sent (the server default period stands)', () => {
    expect(readingQuery(new URLSearchParams('from=1/11/2026&to=2026-11-3'), 'mine')).toEqual({})
  })
})

describe('the month', () => {
  it('reads yyyy-MM from the URL, blank otherwise (the server reads this month)', () => {
    expect(monthOf(new URLSearchParams('month=2026-11'))).toBe('2026-11')
    expect(monthOf(new URLSearchParams('month=2026-13'))).toBe('')
    expect(monthOf(new URLSearchParams('month=Nov'))).toBe('')
    expect(monthOf(new URLSearchParams(''))).toBe('')
  })

  const result: DecisionCountsResult = {
    due: 9,
    measured: 4,
    waiting: 2,
    notMeasurable: 3,
    notMeasurableByReason: { PROMOTION: 1, 'moved-again': 2, ZERO: 0 },
    expected: 1200.5,
    measuredValue: 840,
    changePct: 3.2,
    comparedChangePct: 1.1,
  }

  it('splits the measured results (expected beside measured) from the not-measurable ones, by reason, most first', () => {
    expect(resultSplit(result)).toEqual({
      measured: { count: 4, expected: 1200.5, measuredValue: 840, changePct: 3.2, comparedChangePct: 1.1 },
      notMeasurable: { count: 3, reasons: [{ reason: 'moved-again', count: 2 }, { reason: 'PROMOTION', count: 1 }] },
      waiting: 2,
      due: 9,
    })
  })

  it('nothing measured: no expected and no measured value, never a zero', () => {
    const split = resultSplit({ ...result, measured: 0, expected: null, measuredValue: null, changePct: null, comparedChangePct: null })
    expect(split.measured).toEqual({ count: 0, expected: null, measuredValue: null, changePct: null, comparedChangePct: null })
  })
})

describe('the figures at the moment of the decision', () => {
  it('known figures in a fixed order, unknown ones after them, by key', () => {
    expect(figureLines({ zeta: 1, theirPrice: 9.5, ourEffectivePrice: 10.25, gapPercent: -7.3 })).toEqual([
      { key: 'ourEffectivePrice', value: 10.25, known: true },
      { key: 'theirPrice', value: 9.5, known: true },
      { key: 'gapPercent', value: -7.3, known: true },
      { key: 'zeta', value: 1, known: false },
    ])
    expect(figureLines({})).toEqual([])
  })
})

describe('a name in the reader language', () => {
  it('Arabic for ar*, English otherwise, the other when one is blank', () => {
    expect(nameIn('ar-SA', 'Manager', 'مدير')).toBe('مدير')
    expect(nameIn('en', 'Manager', 'مدير')).toBe('Manager')
    expect(nameIn('ar', 'Manager', '')).toBe('Manager')
    expect(nameIn('en', '', 'مدير')).toBe('مدير')
  })
})
