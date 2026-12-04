/**
 * BackOffice spec 4682, ticket 4688: the store's dated open / close on its card - the planned changes are listed until
 * their day, the editor gets the date controls and a viewer reads them, in English and Arabic.
 */
import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import { LifecycleView } from './LifecyclePanel'
import { plannedUntilTheirDay, type StoreLifecycleView } from './lifecycle-api'
import { drawCard } from './test-render'

const noop = () => {}
const lifecycle = (extra: Partial<StoreLifecycleView> = {}): StoreLifecycleView => ({
  storeCode: 'S101',
  hasLifecycle: true,
  openDate: '2026-12-20T00:00:00',
  closingDate: '2027-01-15T00:00:00',
  state: 'NOT_OPEN_YET',
  planned: [
    { kind: 'CLOSE', date: '2027-01-15T00:00:00' },
    { kind: 'OPEN', date: '2026-12-20T00:00:00' },
  ],
  ...extra,
})
const draw = (today: string, canEdit = false, extra: Partial<StoreLifecycleView> = {}, lng: 'en' | 'ar' = 'en') =>
  drawCard(
    createElement(LifecycleView, {
      lifecycle: lifecycle(extra),
      canEdit,
      today,
      busy: false,
      onSetOpenDate: noop,
      onClose: noop,
      onReopen: noop,
    }),
    lng,
  )

describe('the store lifecycle panel', () => {
  it('planned changes are listed until their day', () => {
    const planned = lifecycle().planned
    expect(plannedUntilTheirDay(planned, '2026-12-19').map((p) => p.kind)).toEqual(['OPEN', 'CLOSE'])
    expect(plannedUntilTheirDay(planned, '2026-12-20').map((p) => p.kind)).toEqual(['CLOSE'])
    expect(plannedUntilTheirDay(planned, '2027-01-14').map((p) => p.kind)).toEqual(['CLOSE'])
    expect(plannedUntilTheirDay(planned, '2027-01-15')).toEqual([])

    const before = draw('2026-12-19')
    expect(before).toContain('data-planned="OPEN"')
    expect(before).toContain('Opens on')
    expect(before).toContain('2026-12-20')
    expect(before).toContain('data-planned="CLOSE"')
    const onTheDay = draw('2026-12-20')
    expect(onTheDay).not.toContain('data-planned="OPEN"')
    expect(onTheDay).toContain('data-planned="CLOSE"')
    expect(draw('2027-01-15')).toContain('No planned change.')
  })

  it('gives the editor the date controls and a viewer none', () => {
    const editor = draw('2026-12-19', true)
    expect(editor).toContain('data-set-open-date')
    expect(editor).toContain('data-close')
    expect(editor).toContain('data-reopen')
    const viewer = draw('2026-12-19', false)
    expect(viewer).not.toContain('data-set-open-date')
    expect(viewer).not.toContain('data-reopen')
    expect(viewer).toMatch(/<input[^>]*data-closing-date[^>]*>/)
    expect(viewer.match(/<input[^>]*data-closing-date[^>]*>/)?.[0]).toMatch(/readonly/i)
    expect(draw('2026-12-19', true, { closingDate: null, planned: [] })).not.toContain('data-reopen')
  })

  it('draws in Arabic', () => {
    const html = draw('2026-12-19', false, {}, 'ar')
    expect(html).toContain('لم يُفتتح بعد')
    expect(html).toContain('يُفتتح في')
  })
})
