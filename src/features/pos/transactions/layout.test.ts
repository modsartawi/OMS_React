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
    expect(consoleTabs(consoleLayout(1440))).toEqual(['overview', 'lines', 'conditions', 'tenders'])
    expect(consoleTabs(consoleLayout(1100))).toEqual(['overview', 'lines', 'conditions', 'tenders', 'audit'])
    expect(CONSOLE_TABS).toContain('audit')
  })
})

describe('the open tab', () => {
  const wide = consoleTabs(consoleLayout(1440))
  const narrow = consoleTabs(consoleLayout(1100))

  it('is the address’s tab when the screen offers it', () => {
    expect(resolveTab('conditions', wide)).toBe('conditions')
    expect(resolveTab('audit', narrow)).toBe('audit')
  })

  it('falls back to Overview for no tab, an unknown one, or Audit once the column is back', () => {
    expect(resolveTab(null, wide)).toBe('overview')
    expect(resolveTab('raw', wide)).toBe('overview')
    expect(resolveTab('audit', wide)).toBe('overview')
  })
})
