import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown, Wrench } from 'lucide-react'
import { takesEscape } from '@/core/commands/key-layer'
import Button from '@/core/ui/Button'
import { POPOVER } from '@/core/ui/overlay'
import { fsi } from '@/core/util/bidi'
import RepairDialog, { type RepairTarget } from './RepairDialog'
import { repairMenu, type RepairId, type RepairUnit } from './repair'

/**
 * **Repair** (spec 5019, ADR 0159; oms 1074) — one document's named repairs, the home of every one (`repair.ts`'s
 * registry): Unvoid for invoice (5020), Swap serial (5024), and those to come. Draw it only with `canRepairPickSupport`;
 * the doors check `PickSupportRepair,06` themselves.
 *
 * Every registered repair is listed: one that applies opens its dialog; one that does not is disabled, with why under
 * it. The server re-checks under the lock, so "applies" here is a promise of nothing — only of not offering what the
 * document's state already rules out.
 */
export default function RepairMenu({ target, unit, onRepaired }: { target: RepairTarget; unit?: RepairUnit; onRepaired?: () => void }) {
  const { t } = useTranslation('pick-support')
  // Where the open menu sits: FIXED under its button, so a host's `overflow-x-auto` table neither clips it nor scrolls.
  const [open, setOpen] = useState<CSSProperties | null>(null)
  const [repairing, setRepairing] = useState<RepairId | null>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const entries = repairMenu(target)
  const refocusButton = () => wrapRef.current?.querySelector<HTMLButtonElement>('[data-ps-repair-open]')?.focus()

  const isOpen = open !== null
  const toggle = () => {
    if (open) return setOpen(null)
    const button = wrapRef.current?.querySelector<HTMLButtonElement>('[data-ps-repair-open]')
    if (!button) return
    const r = button.getBoundingClientRect()
    // The menu's end edge meets the button's end edge, in either reading direction.
    const rtl = getComputedStyle(button).direction === 'rtl'
    setOpen(rtl ? { top: r.bottom + 4, left: r.left } : { top: r.bottom + 4, right: document.documentElement.clientWidth - r.right })
  }
  const close = (refocus: boolean) => {
    setOpen(null)
    if (refocus) refocusButton()
  }
  useEffect(() => {
    if (!isOpen) return
    menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')?.focus({ preventScroll: true })
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(null)
    }
    const onKey = (e: KeyboardEvent) => {
      if (!takesEscape(e, menuRef.current)) return
      e.preventDefault()
      setOpen(null)
      refocusButton()
    }
    // A fixed menu would drift off its button: a scroll or a resize closes it.
    const onMove = () => setOpen(null)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onMove, true)
    window.addEventListener('resize', onMove)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onMove, true)
      window.removeEventListener('resize', onMove)
    }
  }, [isOpen])

  function onKeyDown(e: ReactKeyboardEvent) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const items = [...(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? [])]
    const at = items.indexOf(document.activeElement as HTMLButtonElement)
    const step = e.key === 'ArrowDown' ? 1 : -1
    const next = at < 0 ? (step > 0 ? 0 : items.length - 1) : (at + step + items.length) % items.length
    items[next]?.focus({ preventScroll: true })
  }

  return (
    <div ref={wrapRef} className="relative inline-block" data-ps-repair-menu={target.documentNo}>
      <Button
        variant="outlined"
        aria-haspopup="menu"
        aria-expanded={open !== null}
        onClick={toggle}
        data-ps-repair-open={target.documentNo}
      >
        <Wrench className="h-3.5 w-3.5" aria-hidden />
        {t('repair.menu')}
        <ChevronDown className="h-3.5 w-3.5" aria-hidden />
      </Button>
      {open && (
        <div
          ref={menuRef}
          style={open}
          role="menu"
          aria-label={t('repair.menuLabel', { documentNo: fsi(target.documentNo) })}
          onKeyDown={onKeyDown}
          className={'fixed z-50 flex w-80 flex-col gap-1 p-1.5 text-foreground ' + POPOVER}
        >
          {entries.map((e) => (
            <div key={e.id} className="flex flex-col items-start gap-0.5 rounded-md px-1 py-1" data-ps-repair-entry={e.id} data-ps-repair-why={e.why ?? ''}>
              <Button
                variant="text"
                role="menuitem"
                disabled={e.why !== null}
                title={t(`repair.${e.id}.hint`)}
                onClick={() => {
                  close(false)
                  setRepairing(e.id)
                }}
                data-ps-repair-item={e.id}
              >
                {t(`repair.${e.id}.label`)}
              </Button>
              <span className="ps-2 text-xs text-muted-foreground">{e.why === null ? t(`repair.${e.id}.hint`) : t(`repair.why.${e.why}`)}</span>
            </div>
          ))}
        </div>
      )}
      {repairing && <RepairDialog repair={repairing} target={target} unit={unit} onClose={() => setRepairing(null)} onRepaired={onRepaired} />}
    </div>
  )
}
