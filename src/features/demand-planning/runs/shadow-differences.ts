// The Comparison page's shadow differences (oms 1049, BackOffice spec 4791). Pure: no React, no `t`.

import type { ShadowDifferenceView, ShadowModeDifferences } from '@/core/models/demand-planning-forecast'

/** The two calculation modes, in the page's order: the in-stock average (4793), the shelf minimum (4796). */
export const SHADOW_MODES = ['average', 'slowItems'] as const
export type ShadowMode = (typeof SHADOW_MODES)[number]

export interface ShadowSection extends ShadowModeDifferences {
  key: ShadowMode
  /** `trial` = Shadow (today's quantity ordered), `on` = the new quantity ordered. */
  state: 'trial' | 'on'
  /** Units of the differing lines, new less today's. */
  change: number
  /** Nothing differed. */
  none: boolean
}

/** A section per mode that ran in Shadow or On that day; none when no mode did, or the route is off (no view). */
export function shadowSections(view: ShadowDifferenceView | null | undefined): ShadowSection[] {
  if (!view) return []
  return SHADOW_MODES.flatMap((key) => {
    const m = view[key]
    if (!m) return []
    return [
      {
        ...m,
        rows: m.rows ?? [],
        key,
        state: m.mode === 'On' ? 'on' : 'trial',
        change: Math.round((m.unitsNew - m.unitsToday) * 1000) / 1000,
        none: m.lines === 0,
      } satisfies ShadowSection,
    ]
  })
}
