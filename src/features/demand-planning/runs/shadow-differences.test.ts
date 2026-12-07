/**
 * oms 1049 (BackOffice spec 4791): the Comparison page's shadow differences — per mode (the in-stock average, the shelf minimum),
 * the latest run of the warehouse's day that ran it in Shadow or On, its lines whose two quantities differ and the totals.
 */
import { describe, expect, it } from 'vitest'
import type { ShadowDifferenceView, ShadowModeDifferences } from '@/core/models/demand-planning-forecast'
import { shadowSections } from './shadow-differences'

const mode = (over: Partial<ShadowModeDifferences> = {}): ShadowModeDifferences => ({
  runId: '01RUN',
  mode: 'Shadow',
  lines: 3,
  unitsToday: 18,
  unitsNew: 21,
  higher: 2,
  lower: 1,
  failedStores: 0,
  rows: [],
  ...over,
})

const view = (over: Partial<ShadowDifferenceView> = {}): ShadowDifferenceView => ({
  warehouse: 'DR01',
  day: '2026-12-04',
  average: null,
  slowItems: null,
  ...over,
})

describe('shadowSections', () => {
  it('no mode ran in Shadow or On that day (or the route is off): no section', () => {
    expect(shadowSections(view())).toEqual([])
    expect(shadowSections(undefined)).toEqual([])
  })

  it('a section per mode that ran, the average first; Shadow is a trial, On is on; the units’ change in both ways', () => {
    const sections = shadowSections(view({ slowItems: mode({ mode: 'On', unitsToday: 2, unitsNew: 10 }), average: mode() }))
    expect(sections.map((s) => [s.key, s.state, s.change])).toEqual([
      ['average', 'trial', 3],
      ['slowItems', 'on', 8],
    ])
  })

  it('a mode that ran with no difference says so (none), not an empty table', () => {
    expect(shadowSections(view({ average: mode({ lines: 0, unitsToday: 0, unitsNew: 0, higher: 0, lower: 0 }) }))[0].none).toBe(true)
    expect(shadowSections(view({ average: mode() }))[0].none).toBe(false)
  })
})
