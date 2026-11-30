/**
 * Spec 4563 code review — the Not invoiced tile names its aging days only once the list has answered: before that it
 * reads a neutral label, never "after 0 days".
 */
import { describe, expect, it } from 'vitest'
import type { TFunction } from 'i18next'
import { tileText } from './words'

const t = ((key: string, opts?: Record<string, unknown>) => (opts ? `${key}${JSON.stringify(opts)}` : key)) as unknown as TFunction

describe('the tiles’ words', () => {
  it('Not invoiced before the list answered: a neutral label', () => {
    expect(tileText(t, 'NOT_INVOICED', null)).toBe('tile.NOT_INVOICED_loading')
  })

  it('Not invoiced once answered: the server’s aging days', () => {
    expect(tileText(t, 'NOT_INVOICED', 3)).toBe('tile.NOT_INVOICED{"days":"⁨3⁩"}')
  })

  it('every other tile: its own words', () => {
    expect(tileText(t, 'attention', null)).toBe('tile.attention')
    expect(tileText(t, 'all', 3)).toBe('tile.all')
  })
})
