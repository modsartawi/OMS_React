import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import { barGeometry, dragStretch, snapDelta } from './timeline'
import WeekTimeline from './WeekTimeline'
import { drawDuty } from './store-test-render'

describe('Rtl_TimelineMirrors', () => {
  it('a bar is placed from the inline start on the 30-hour axis, never from the left', () => {
    // 09:00 → 540/1800 = 30%; 09:00–21:00 = 720/1800 = 40%.
    expect(barGeometry(540, 1260)).toEqual({ insetInlineStart: '30%', inlineSize: '40%' })
    // An overnight bar past the axis end is clipped at 06:00⁺¹ (1800).
    expect(barGeometry(1440, 1900)).toEqual({ insetInlineStart: '80%', inlineSize: '20%' })
  })

  it('a drag snaps to the quarter hour, and its sign flips under rtl', () => {
    // 1800 minutes over 900 px: 2 minutes a pixel. 20 px → 40 min → 45 (nearest quarter).
    expect(snapDelta(20, 900, 'ltr')).toBe(45)
    expect(snapDelta(20, 900, 'rtl')).toBe(-45)
    expect(snapDelta(-20, 900, 'rtl')).toBe(45)
    expect(snapDelta(3, 900, 'ltr')).toBe(0)
    expect(snapDelta(10, 0, 'ltr')).toBe(0)
  })

  it('moving or resizing keeps the stretch on the axis and flags a next-day close', () => {
    const s = { open: '20:00', close: '23:00', closesNextDay: false }
    expect(dragStretch(s, 'move', 180)).toEqual({ open: '23:00', close: '02:00', closesNextDay: true })
    expect(dragStretch(s, 'end', 60)).toEqual({ open: '20:00', close: '00:00', closesNextDay: true })
    expect(dragStretch(s, 'start', -2000)).toEqual({ open: '00:00', close: '23:00', closesNextDay: false })
    expect(dragStretch(s, 'end', -1000)).toEqual({ open: '20:00', close: '20:15', closesNextDay: false })
  })

  it('the timeline markup positions with inset-inline-start and has no physical left', () => {
    const days = [
      { dayNo: 1, open24: false, stretches: [{ open: '09:00', close: '13:00', closesNextDay: false }, { open: '20:00', close: '02:00', closesNextDay: true }] },
      { dayNo: 2, open24: true, stretches: [] },
    ]
    for (const lng of ['en', 'ar'] as const) {
      const html = drawDuty(createElement(WeekTimeline, { days, onChange: () => {} }), lng)
      expect(html).toContain('inset-inline-start:30%')
      expect(html).not.toMatch(/\bleft:|\bright:/)
      expect(html).not.toMatch(/\b(ml|mr|pl|pr|left|right)-\d/)
    }
  })
})
