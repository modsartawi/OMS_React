/**
 * oms 1050 (BackOffice spec 4791 ticket 4799): the supply room's forecast accuracy, read off the room's `forecast` member as
 * the server ships it. The page computes no figure: it reads the bias's sign into words, lays the rows out per warehouse and
 * per class, and keeps one night per week of the 13 weeks behind.
 */
import { describe, expect, it } from 'vitest'
import type { CcForecastFigures, CcSupplyForecast } from '@/core/models/command-center'
import { biasWord, forecastSection } from './supply-forecast'

const figures = (over: Partial<CcForecastFigures>): CcForecastFigures => ({
  warehouse: '',
  speedClass: 'fast',
  category: '',
  storeItems: 10,
  forecastUnits: 110,
  soldUnits: 100,
  absErrorUnits: 20,
  biasUnits: 10,
  error: 0.2,
  bias: 0.1,
  ...over,
})

const forecast = (over: Partial<CcSupplyForecast> = {}): CcSupplyForecast => ({
  warehouse: '',
  available: true,
  night: '2026-12-04T00:00:00',
  keptSince: '2026-09-01T00:00:00',
  daysKept: 94,
  daysNeeded: 28,
  classes: [figures({}), figures({ speedClass: 'medium', error: 0.35, bias: -0.12 })],
  categories: [figures({ category: 'C1' }), figures({ category: '', error: null, bias: null })],
  warehouses: [
    figures({ warehouse: 'DR01', speedClass: 'fast', error: 0.18, bias: 0.05 }),
    figures({ warehouse: 'DR01', speedClass: 'medium', error: 0.3, bias: -0.2 }),
    figures({ warehouse: 'DR02', speedClass: 'fast', error: 0.25, bias: 0 }),
  ],
  history: [],
  ...over,
})

describe('biasWord: the sign of the bias in words', () => {
  it('a forecast that ran over ordered too much; under, too little', () => {
    expect(biasWord(0.0857)).toBe('over')
    expect(biasWord(-0.031)).toBe('under')
  })

  it('a bias that shows as 0.0% is on the mark, and none (nothing sold) cannot be told', () => {
    expect(biasWord(0)).toBe('even')
    expect(biasWord(0.0004)).toBe('even')
    expect(biasWord(-0.0004)).toBe('even')
    expect(biasWord(0.0005)).toBe('over')
    expect(biasWord(null)).toBe('unknown')
  })
})

describe('forecastSection', () => {
  it('is absent when the route does not return it (switched off, a restricted reader, an older server)', () => {
    expect(forecastSection({ forecast: undefined })).toEqual({ state: 'absent' })
    expect(forecastSection({ forecast: null })).toEqual({ state: 'absent' })
  })

  it('says "not available yet" under 28 days, with the days kept of the days needed', () => {
    const view = forecastSection({ forecast: forecast({ available: false, night: null, daysKept: 12, keptSince: '2026-11-23T00:00:00' }) })
    expect(view).toEqual({ state: 'notYet', daysKept: 12, daysNeeded: 28, keptSince: '2026-11-23' })
    const none = forecastSection({ forecast: forecast({ available: false, night: null, daysKept: 0, keptSince: null }) })
    expect(none).toEqual({ state: 'notYet', daysKept: 0, daysNeeded: 28, keptSince: '' })
  })

  it('a read that failed is told apart from "not available yet" (BackOffice spec 4791 review: `readFailed`)', () => {
    const failed = forecastSection({ forecast: forecast({ readFailed: true, available: false, night: null, daysKept: 0, keptSince: null }) })
    expect(failed).toEqual({ state: 'readFailed' })
    // An older server sends no flag: still "not available yet".
    expect(forecastSection({ forecast: forecast({ available: false, night: null, daysKept: 3 }) }).state).toBe('notYet')
  })

  it('lays the warehouses out one row each, a cell per speed class in the order the server sent the classes', () => {
    const view = forecastSection({ forecast: forecast() })
    if (view.state !== 'ready') throw new Error(view.state)
    expect(view.night).toBe('2026-12-04')
    expect(view.classes).toEqual(['fast', 'medium'])
    expect(view.warehouses.map((w) => w.warehouse)).toEqual(['DR01', 'DR02'])
    expect(view.warehouses[0].cells.map((c) => [c.speedClass, c.error, c.bias, c.biasWord])).toEqual([
      ['fast', 0.18, 0.05, 'over'],
      ['medium', 0.3, -0.2, 'under'],
    ])
    // DR02 has no medium row: an empty cell, never a zero.
    expect(view.warehouses[1].cells.map((c) => [c.speedClass, c.error, c.biasWord])).toEqual([
      ['fast', 0.25, 'even'],
      ['medium', null, 'unknown'],
    ])
    expect(view.warehouses[1].cells[1]).toMatchObject({ storeItems: null, measured: false })
    expect(view.warehouses[1].cells[0].measured).toBe(true)
  })

  it('the chain row per class and the categories grouped under their class', () => {
    const view = forecastSection({
      forecast: forecast({
        categories: [
          figures({ speedClass: 'fast', category: 'C1' }),
          figures({ speedClass: 'fast', category: '', error: null, bias: null }),
          figures({ speedClass: 'medium', category: 'C1', error: 0.4, bias: -0.3 }),
        ],
      }),
    })
    if (view.state !== 'ready') throw new Error(view.state)
    expect(view.chain.map((c) => [c.speedClass, c.error, c.biasWord])).toEqual([
      ['fast', 0.2, 'over'],
      ['medium', 0.35, 'under'],
    ])
    expect(view.categories.map((g) => [g.speedClass, g.rows.map((r) => [r.category, r.biasWord])])).toEqual([
      ['fast', [['C1', 'over'], ['', 'unknown']]],
      ['medium', [['C1', 'under']]],
    ])
  })

  it('keeps the latest stored night of each of the 13 weeks behind, newest first; a week with none is a gap', () => {
    const point = (night: string, speedClass: string, error: number | null, bias: number | null) => ({ night: `${night}T00:00:00`, speedClass, error, bias })
    const view = forecastSection({
      forecast: forecast({
        history: [
          point('2026-09-05', 'fast', 0.5, 0.5), // 90 days before the night: the 13th week (2026-09-05 .. 2026-09-11)
          point('2026-11-26', 'fast', 0.31, 0.01), // the second week (2026-11-21 .. 2026-11-27): an older night of it
          point('2026-11-27', 'fast', 0.3, 0.02), // the second week's latest night
          point('2026-11-27', 'medium', 0.4, -0.1),
          point('2026-12-04', 'fast', 0.2, 0.1),
        ],
      }),
    })
    if (view.state !== 'ready') throw new Error(view.state)
    expect(view.weeks).toHaveLength(13)
    expect(view.weeks.map((w) => w.weekEnding).slice(0, 3)).toEqual(['2026-12-04', '2026-11-27', '2026-11-20'])
    expect(view.weeks[12].weekEnding).toBe('2026-09-11')
    expect(view.weeks[0].night).toBe('2026-12-04')
    expect(view.weeks[0].cells.map((c) => [c.speedClass, c.measured, c.error, c.biasWord])).toEqual([
      ['fast', true, 0.2, 'over'],
      ['medium', false, null, 'unknown'],
    ])
    expect(view.weeks[1].night).toBe('2026-11-27')
    expect(view.weeks[1].cells.map((c) => [c.speedClass, c.error])).toEqual([
      ['fast', 0.3],
      ['medium', 0.4],
    ])
    expect(view.weeks[2]).toMatchObject({ night: '', cells: [] })
    expect(view.weeks[12]).toMatchObject({ night: '2026-09-05' })
    expect(view.weeks[12].cells[0].error).toBe(0.5)
  })
})
