/**
 * Ticket 1013 (BackOffice spec 4695) — layout B: the connected rail, the centre and the audit timeline column side by side
 * from 1280 px; below that the timeline column folds into an Audit tab. The open tab is the address's `?tab=`; an unknown
 * or withheld tab (Audit on a wide screen) falls back to the first.
 */
import { describe, expect, it } from 'vitest'
import { CONSOLE_TABS, consoleLayout, consoleTabs, FOLD_BELOW_PX, resolveTab } from './layout'

describe('the timeline column folds into a tab below 1280 px', () => {
  it('three columns at 1280 and wider; the end column folds below', () => {
    expect(FOLD_BELOW_PX).toBe(1280)
    expect(consoleLayout(1280)).toEqual({ timeline: 'column' })
    expect(consoleLayout(1920)).toEqual({ timeline: 'column' })
    expect(consoleLayout(1279)).toEqual({ timeline: 'tab' })
    expect(consoleLayout(1024)).toEqual({ timeline: 'tab' })
  })

  it('the Audit tab exists only while folded, last', () => {
    const all = { insured: true, canSeeRaw: true }
    expect(consoleTabs(consoleLayout(1440), all)).toEqual(['overview', 'lines', 'conditions', 'tenders', 'returns', 'insurance', 'receipt', 'integrations', 'raw'])
    expect(consoleTabs(consoleLayout(1100), all)).toEqual(['overview', 'lines', 'conditions', 'tenders', 'returns', 'insurance', 'receipt', 'integrations', 'raw', 'audit'])
    expect(CONSOLE_TABS).toContain('audit')
  })
})

describe('Raw is hidden without :06, and Insurance without a claim (ticket 1014)', () => {
  it('Raw only with canSeeRaw', () => {
    expect(consoleTabs(consoleLayout(1440), { insured: true, canSeeRaw: false })).not.toContain('raw')
    expect(consoleTabs(consoleLayout(1100), { insured: false, canSeeRaw: true })).toContain('raw')
  })

  it('Insurance only on an insured transaction', () => {
    expect(consoleTabs(consoleLayout(1440), { insured: false, canSeeRaw: true })).toEqual(['overview', 'lines', 'conditions', 'tenders', 'returns', 'receipt', 'integrations', 'raw'])
  })

  it('a withheld tab in the address falls back to Overview', () => {
    const plain = consoleTabs(consoleLayout(1440), { insured: false, canSeeRaw: false })
    expect(resolveTab('raw', plain)).toBe('overview')
    expect(resolveTab('insurance', plain)).toBe('overview')
    expect(resolveTab('returns', plain)).toBe('returns')
  })
})

describe('the open tab', () => {
  const none = { insured: false, canSeeRaw: false }
  const wide = consoleTabs(consoleLayout(1440), none)
  const narrow = consoleTabs(consoleLayout(1100), none)

  it('is the address’s tab when the screen offers it', () => {
    expect(resolveTab('conditions', wide)).toBe('conditions')
    expect(resolveTab('audit', narrow)).toBe('audit')
  })

  it('falls back to Overview for no tab, an unknown one, or Audit once the column is back', () => {
    expect(resolveTab(null, wide)).toBe('overview')
    expect(resolveTab('nonsense', wide)).toBe('overview')
    expect(resolveTab('audit', wide)).toBe('overview')
  })
})
