/**
 * The week editor's 30-hour timeline, pure (oms 1003): bar geometry and pointer drags.
 *
 * The axis runs 0–1800 minutes (00:00 to 06:00 of the next day) with a midnight line at 1440 (80%). Bars are placed
 * by `inset-inline-start` and `inline-size`, never `left`, so the timeline mirrors under Arabic; a pointer delta in
 * pixels flips its sign under `rtl`, because moving right is moving toward the inline START there.
 */
import type { Direction } from '@/core/theme/direction'
import type { DutyStretchInput } from './wire'
import { MINUTES_PER_DAY, QUARTER, hhmm, toStretch } from './week'

export const AXIS_MINUTES = 1800
/** The axis labels every three hours. */
export const AXIS_TICKS = [0, 180, 360, 540, 720, 900, 1080, 1260, 1440, 1620, 1800] as const

const pct = (minutes: number) => `${Math.round((minutes / AXIS_MINUTES) * 100 * 1000) / 1000}%`

/** Where a stretch's bar sits on the axis (clipped at the axis end). */
export function barGeometry(openMinute: number, endMinute: number): { insetInlineStart: string; inlineSize: string } {
  const start = Math.max(0, Math.min(openMinute, AXIS_MINUTES))
  const end = Math.max(start, Math.min(endMinute, AXIS_MINUTES))
  return { insetInlineStart: pct(start), inlineSize: pct(end - start) }
}

/** A point on the axis (a tick, the midnight line), from the inline start. */
export const axisOffset = (minute: number) => pct(minute)

/** A pointer's horizontal travel → minutes along the axis, snapped to the quarter hour, sign flipped under rtl. */
export function snapDelta(dx: number, trackWidth: number, dir: Direction): number {
  if (trackWidth <= 0) return 0
  const minutes = Math.round(((dx / trackWidth) * AXIS_MINUTES) / QUARTER) * QUARTER
  const signed = dir === 'rtl' ? -minutes : minutes
  return signed === 0 ? 0 : signed
}

/** Where on the axis a pointer at `x` px from the track's inline start sits, snapped. */
export function minuteAt(x: number, trackWidth: number): number {
  if (trackWidth <= 0) return 0
  return Math.round(((x / trackWidth) * AXIS_MINUTES) / QUARTER) * QUARTER
}

export type DragMode = 'move' | 'start' | 'end'

/** The latest opening a stretch may have (23:45). */
const LAST_OPEN = MINUTES_PER_DAY - QUARTER

/**
 * A stretch moved or resized by `delta` minutes. The opening stays in [00:00, 23:45]; the end stays a quarter after
 * the opening at least, within the axis, and short of 24 hours (the server refuses a stretch of 24 h or more). An end
 * past midnight becomes a next-day close — the flag the server needs, never inferred by it.
 */
export function dragStretch(stretch: DutyStretchInput, mode: DragMode, delta: number): DutyStretchInput {
  const x = toStretch(stretch)
  if (!x) return stretch
  let open = x.openMinute
  let end = x.endMinute
  if (mode === 'move') {
    const length = end - open
    open = Math.max(0, Math.min(open + delta, LAST_OPEN))
    end = open + length
  } else if (mode === 'start') {
    open = Math.max(0, Math.min(open + delta, end - QUARTER, LAST_OPEN))
  } else {
    end = end + delta
  }
  end = Math.max(open + QUARTER, Math.min(end, AXIS_MINUTES, open + MINUTES_PER_DAY - QUARTER))
  const nextDay = end >= MINUTES_PER_DAY
  return { open: hhmm(open), close: hhmm(end), closesNextDay: nextDay }
}
