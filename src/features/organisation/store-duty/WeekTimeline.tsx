import { useRef, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'
import IconButton from '@/core/ui/IconButton'
import Ltr from '@/core/ui/Ltr'
import { fsi } from '@/core/util/bidi'
import { documentDirection } from '@/core/theme/direction'
import type { DutyDayInput } from './wire'
import { AXIS_TICKS, axisOffset, barGeometry, dragStretch, minuteAt, snapDelta, type DragMode } from './timeline'
import { MINUTES_PER_DAY, NEXT_DAY_MARK, addStretch, hhmm, rangeOf, removeStretch, setOpen24, setStretch, stretchRange, toStretch } from './week'

export interface WeekTimelineProps {
  days: readonly DutyDayInput[]
  onChange: (days: DutyDayInput[]) => void
  /** Nothing moves: no drag, no add, no remove. */
  readOnly?: boolean
}

interface Drag {
  dayNo: number
  index: number
  mode: DragMode
  x: number
  width: number
  from: DutyDayInput['stretches'][number]
}

/**
 * The 30-hour week timeline (oms 1003; the 4409 prototype's variant A): one row per weekday, a track from 00:00 to
 * 06:00⁺¹ with a tick every three hours and a midnight line, one bar per opening stretch. Drag a bar to move it, an
 * edge to resize it, double-click the track to add a two-hour stretch; every move snaps to the quarter hour.
 *
 * Mirrors under Arabic: bars, ticks and handles are placed from the inline start (`./timeline`), and the pointer's
 * delta flips its sign under `rtl`.
 */
export default function WeekTimeline({ days, onChange, readOnly = false }: WeekTimelineProps) {
  const { t } = useTranslation('store-duty')
  const drag = useRef<Drag | null>(null)

  const begin = (e: ReactPointerEvent<HTMLElement>, dayNo: number, index: number, mode: DragMode) => {
    if (readOnly) return
    const track = e.currentTarget.closest('[data-track]')
    if (!track) return
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    const day = days.find((d) => d.dayNo === dayNo)
    if (!day) return
    drag.current = { dayNo, index, mode, x: e.clientX, width: track.getBoundingClientRect().width, from: day.stretches[index] }
  }
  const move = (e: ReactPointerEvent<HTMLElement>) => {
    const d = drag.current
    if (!d) return
    const delta = snapDelta(e.clientX - d.x, d.width, documentDirection())
    onChange(setStretch(days, d.dayNo, d.index, dragStretch(d.from, d.mode, delta)))
  }
  const end = () => {
    drag.current = null
  }
  const addAt = (e: ReactMouseEvent<HTMLDivElement>, dayNo: number) => {
    if (readOnly) return
    const rect = e.currentTarget.getBoundingClientRect()
    const fromStart = documentDirection() === 'rtl' ? rect.right - e.clientX : e.clientX - rect.left
    const minute = Math.min(minuteAt(fromStart, rect.width), MINUTES_PER_DAY - 1)
    onChange(addStretch(days, dayNo, minute))
  }

  return (
    <div className="flex flex-col gap-1" data-week-timeline="">
      <div className="grid grid-cols-[6rem_1fr_7rem] items-end gap-2 text-[10px] text-muted-foreground">
        <span />
        <div className="relative h-4">
          {AXIS_TICKS.map((m) => (
            <span key={m} className="absolute -translate-x-1/2 rtl:translate-x-1/2" style={{ insetInlineStart: axisOffset(m) }}>
              <Ltr>{m >= MINUTES_PER_DAY ? hhmm(m) + NEXT_DAY_MARK : hhmm(m)}</Ltr>
            </span>
          ))}
        </div>
        <span />
      </div>
      {days.map((day) => (
        <div key={day.dayNo} className="grid grid-cols-[6rem_1fr_7rem] items-center gap-2" data-day-row={day.dayNo}>
          <span className="text-xs font-medium">{t(`week.days.${day.dayNo}`)}</span>
          <div
            className="relative h-7 rounded-sm border border-border bg-muted/40"
            data-track=""
            onDoubleClick={(e) => addAt(e, day.dayNo)}
            title={readOnly ? undefined : t('week.trackHint')}
          >
            {AXIS_TICKS.slice(1, -1).map((m) => (
              <span
                key={m}
                aria-hidden
                className={`absolute inset-y-0 ${m === MINUTES_PER_DAY ? 'border-s-2 border-foreground/60' : 'border-s border-dotted border-border'}`}
                style={{ insetInlineStart: axisOffset(m) }}
                data-midnight={m === MINUTES_PER_DAY ? '' : undefined}
              />
            ))}
            {day.open24 ? (
              <div
                className="absolute inset-y-1 flex items-center justify-center rounded-sm bg-primary/25 text-[10px] font-medium"
                style={{ ...barGeometry(0, MINUTES_PER_DAY), backgroundImage: 'repeating-linear-gradient(90deg, transparent 0 6px, color-mix(in oklab, var(--primary) 25%, transparent) 6px 8px)' }}
                data-bar="open24"
              >
                {t('week.open24')}
              </div>
            ) : (
              day.stretches.map((s, index) => {
                const x = toStretch(s)
                if (!x) return null
                const overnight = x.closesNextDay
                return (
                  <div
                    key={index}
                    className={`group absolute inset-y-1 flex touch-none items-center justify-center overflow-hidden rounded-sm border border-primary bg-primary/20 text-[10px] ${readOnly ? '' : 'cursor-grab'}`}
                    style={{
                      ...barGeometry(x.openMinute, x.endMinute),
                      ...(overnight
                        ? { backgroundImage: 'repeating-linear-gradient(45deg, transparent 0 4px, color-mix(in oklab, var(--primary) 30%, transparent) 4px 6px)' }
                        : {}),
                    }}
                    onPointerDown={(e) => begin(e, day.dayNo, index, 'move')}
                    onPointerMove={move}
                    onPointerUp={end}
                    onPointerCancel={end}
                    data-bar={overnight ? 'overnight' : 'stretch'}
                  >
                    {!readOnly && (
                      <span
                        aria-hidden
                        className="absolute inset-y-0 start-0 w-1.5 cursor-ew-resize bg-primary/50"
                        onPointerDown={(e) => begin(e, day.dayNo, index, 'start')}
                        onPointerMove={move}
                        onPointerUp={end}
                        onPointerCancel={end}
                        data-handle="start"
                      />
                    )}
                    <span className="truncate px-2">
                      <Ltr>{stretchRange(x)}</Ltr>
                    </span>
                    {!readOnly && (
                      <span
                        aria-hidden
                        className="absolute inset-y-0 end-0 w-1.5 cursor-ew-resize bg-primary/50"
                        onPointerDown={(e) => begin(e, day.dayNo, index, 'end')}
                        onPointerMove={move}
                        onPointerUp={end}
                        onPointerCancel={end}
                        data-handle="end"
                      />
                    )}
                  </div>
                )
              })
            )}
          </div>
          <div className="flex items-center gap-1 text-xs">
            <label className="inline-flex items-center gap-1">
              <input
                type="checkbox"
                checked={day.open24}
                disabled={readOnly}
                onChange={(e) => onChange(setOpen24(days, day.dayNo, e.target.checked))}
                data-open24={day.dayNo}
              />
              {t('week.open24Short')}
            </label>
            {!readOnly &&
              !day.open24 &&
              day.stretches.map((s, index) => (
                <IconButton
                  key={index}
                  size="compact"
                  label={t('week.removeStretch', { range: fsi(rangeOf(s)) })}
                  onClick={() => onChange(removeStretch(days, day.dayNo, index))}
                  data-remove-stretch={`${day.dayNo}:${index}`}
                >
                  <X className="size-3" aria-hidden />
                </IconButton>
              ))}
          </div>
        </div>
      ))}
    </div>
  )
}
