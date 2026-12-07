import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import { job } from '@/core/reporting/test-fixtures'
import type { ReportJobDetail } from '@/core/reporting/api'
import type { ReportDefinition } from './api'
import { ITEM_COMPARE } from './console-fixtures'
import { ReportForm } from './ReportingConsolePage'
import type { DisplayState } from './ReportDisplay'
import { drawConsole } from './test-render'

// Ticket 4832 (spec stories 15-18): a Quick report's action bar offers Display beside Run in background (a Heavy one only
// the background); a Display waits on its job and draws the result in place with the parameters folded to one line and
// "Change parameters"; past the wait it says it moved to the background, and the user may leave.

const QUICK: ReportDefinition = { ...ITEM_COMPARE, key: 'QuickOne', mode: 'Quick', displayWaitSeconds: 30 }

const DONE: ReportJobDetail = {
  job: job({ jobId: 'JD', jobNumber: '261206-101500-001', title: 'Quick one', startedAs: 'Display' }),
  tables: [],
  parameters: [
    { label: 'Period', value: '2026-11-01 – 2026-11-30' },
    { label: 'Stores', value: 'S001, S002' },
  ],
}

const Grid = () => createElement('div', { 'data-grid': '' })

const draw = (definition: ReportDefinition, initialDisplay?: DisplayState, lng: 'en' | 'ar' = 'en') =>
  drawConsole(createElement(ReportForm, { definition, lang: lng, initialDisplay, Grid }), lng)

describe('Display on the report page', () => {
  it('a Quick report offers Display beside Run in background', () => {
    const html = draw(QUICK)
    expect(html).toContain('data-run-display')
    expect(html).toContain('data-run-background')
    expect(html).toMatch(/data-run-display[^>]*>.*Display/s)
  })

  it('a Heavy report offers only Run in background', () => {
    const html = draw(ITEM_COMPARE)
    expect(html).not.toContain('data-run-display')
    expect(html).toContain('data-run-background')
  })

  it('while waiting it says the result will show here, and neither button runs again', () => {
    const html = draw(QUICK, { phase: 'waiting', job: { jobId: 'JD', jobNumber: '261206-101500-001' } })
    expect(html).toContain('data-display-waiting="JD"')
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*data-run-display/)
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*data-run-background/)
  })

  it('a shown result is drawn in place, the parameters folded to one line with Change parameters', () => {
    const html = draw(QUICK, { phase: 'shown', detail: DONE })
    expect(html).toContain('data-result-viewer="JD"')
    expect(html).toContain('data-parameters-line')
    const plain = html.replace(/[⁦-⁩]/g, '')
    expect(plain).toMatch(/data-parameters-line[^>]*>.*Period: 2026-11-01 – 2026-11-30 · Stores: S001, S002/s)
    expect(html).toMatch(/data-change-parameters[^>]*>.*Change parameters/s)
    expect(html, 'the form is folded away').not.toContain('data-parameters-card')
  })

  it('past the wait it moved to the background, and says the user may leave', () => {
    const html = draw(QUICK, { phase: 'moved', job: { jobId: 'JD', jobNumber: '261206-101500-001' } })
    expect(html).toContain('data-display-moved="JD"')
    expect(html).toContain('moved to the background')
    expect(html).toContain('href="/reporting/runs"')
    expect(html).not.toContain('data-result-viewer')
  })

  it('in Arabic', () => {
    const html = draw(QUICK, { phase: 'moved', job: { jobId: 'JD', jobNumber: '261206-101500-001' } }, 'ar')
    expect(html).toContain('data-display-moved="JD"')
    expect(html).not.toContain('moved to the background')
    expect(draw(QUICK, undefined, 'ar')).not.toMatch(/data-run-display[^>]*>[^<]*Display/)
  })
})
