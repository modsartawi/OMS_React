import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { clampPaneHeight, PANE_DEFAULT, PANE_STEP } from './resizable-pane'

const KEY = 'cc.promotionsHeight'

/**
 * The promotions area under the basket, with a drag bar above it (walk 1010, 2026-11-28: *"sometimes it
 * grows too much and I can't see the items list"*). The agent sets its height; it never goes under
 * `PANE_MIN` and never takes the basket under `BASKET_MIN` (`clampPaneHeight`). Arrow keys move the bar,
 * a double-click (or Home) puts it back, and the height is remembered on this browser.
 */
export default function ResizablePromotions({ children }: { children: ReactNode }) {
  const { t } = useTranslation('callcenter')
  const pane = useRef<HTMLDivElement>(null)
  const drag = useRef<{ y: number; h: number } | null>(null)
  const [height, setHeight] = useState<number>(() => {
    const saved = Number(globalThis.localStorage?.getItem(KEY))
    return Number.isFinite(saved) && saved > 0 ? saved : PANE_DEFAULT
  })

  const set = (next: number) => setHeight(clampPaneHeight(next, pane.current?.parentElement?.clientHeight ?? null))

  useEffect(() => {
    globalThis.localStorage?.setItem(KEY, String(Math.round(height)))
  }, [height])

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    drag.current = { y: e.clientY, h: height }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return
    // Dragging up makes the promotions taller: the bar sits on top of them.
    set(drag.current.h + (drag.current.y - e.clientY))
  }
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    drag.current = null
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
  }
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowUp') set(height + PANE_STEP)
    else if (e.key === 'ArrowDown') set(height - PANE_STEP)
    else if (e.key === 'Home') set(PANE_DEFAULT)
    else return
    e.preventDefault()
  }

  return (
    <>
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label={t('promotions.resize')}
        aria-valuenow={Math.round(height)}
        title={t('promotions.resize')}
        tabIndex={0}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onDoubleClick={() => set(PANE_DEFAULT)}
        onKeyDown={onKey}
        className="group flex h-2.5 shrink-0 cursor-row-resize touch-none items-center justify-center border-t border-border-strong bg-muted/30 outline-none focus-visible:bg-primary-050"
        data-cc-promotions-resize
      >
        <span
          className="h-1 w-12 rounded-full bg-border-strong group-hover:bg-primary-500 group-focus-visible:bg-primary-500"
          aria-hidden
        />
      </div>
      <div ref={pane} style={{ height }} className="shrink-0 overflow-auto" data-cc-promotions-pane>
        {children}
      </div>
    </>
  )
}
