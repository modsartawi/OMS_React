import { useTranslation } from 'react-i18next'
import type { OrgBoardStore, OrgDeputyCover } from '@/core/organisation/board'
import Button from '@/core/ui/Button'
import Ltr from '@/core/ui/Ltr'
import { fsi } from '@/core/util/bidi'
import Pill from './Pill'
import { useBoardActions } from './board-actions'
import { coveredOn } from './board-tree'
import { dragPayload } from './selection'

export interface StoreCardsProps {
  stores: readonly OrgBoardStore[]
  /** The covers that reach these stores (the focused position's), for the "deputy" pill. */
  deputies: readonly OrgDeputyCover[]
  day: string
  /** Open the store's side sheet. */
  onOpen: (store: OrgBoardStore) => void
  /** Stores the search picked (an amber ring). */
  hits?: ReadonlySet<string>
}

/**
 * The store cards of the focused position (ticket 1001), read-only: the code (mono), the name (the server has only
 * the English one, shown in a `<bdi>` in both languages), and the pills deputy / move planned / closed / yours.
 * The store class pill waits on BackOffice (`OrgBoardStore` carries no class; wire-organisation §5).
 *
 * Ticket 1002: for the editor each card has a select box (the tray) and drags — the whole selection when it is
 * selected, else itself alone — onto a patch. A read-only board's cards neither select nor drag.
 */
export default function StoreCards({ stores, deputies, day, onOpen, hits }: StoreCardsProps) {
  const { t } = useTranslation('hierarchy-board')
  const actions = useBoardActions()
  const live = actions && !actions.readOnly ? actions : null
  if (stores.length === 0) return <p className="text-sm text-muted-foreground">{t('cards.empty')}</p>
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-2" data-store-cards>
      {stores.map((s) => {
        const selected = live?.selection.storeCodes.includes(s.storeCode) ?? false
        return (
        <li
          key={s.storeCode}
          data-card={s.storeCode}
          data-hit={hits?.has(s.storeCode) || undefined}
          data-selected={selected || undefined}
          draggable={live ? true : undefined}
          onDragStart={
            live
              ? (e) => {
                  const drag = dragPayload(live.selection, s.storeCode)
                  e.dataTransfer.setData('text/plain', drag.storeCodes.join(' '))
                  e.dataTransfer.effectAllowed = 'move'
                  live.setDrag(drag)
                }
              : undefined
          }
          onDragEnd={live ? () => live.setDrag(null) : undefined}
          className={`flex flex-col gap-1 rounded-lg border p-2 ${selected ? 'bg-primary-050' : 'bg-card'} ${hits?.has(s.storeCode) ? 'border-attention ring-2 ring-attention' : selected ? 'border-primary' : 'border-border'} ${s.closed ? 'opacity-70' : ''} ${live ? 'cursor-grab' : ''}`}
        >
          <div className="flex flex-wrap items-center gap-1">
            {live && (
              <input
                type="checkbox"
                checked={selected}
                onChange={() => live.select({ type: 'toggle', storeCode: s.storeCode })}
                aria-label={t('cards.select', { code: fsi(s.storeCode) })}
                data-select-card={s.storeCode}
              />
            )}
            <Button
              variant="text"
              onClick={() => onOpen(s)}
              className="px-1 font-mono font-bold text-foreground"
              title={t('cards.open', { code: fsi(s.storeCode) })}
              data-open-store={s.storeCode}
            >
              <Ltr>{s.storeCode}</Ltr>
            </Button>
            {coveredOn(deputies, s.storeCode, day) && <Pill tone="ok">{t('cards.deputy')}</Pill>}
            {s.plannedMove && (
              <Pill tone="post" dashed title={t('cards.movePlannedOn', { date: fsi(s.plannedMove.effectiveDate.slice(0, 10)) })}>
                {t('cards.movePlanned')}
              </Pill>
            )}
            {s.closed && <Pill tone="mute">{t('cards.closed')}</Pill>}
            {s.yours && <Pill tone="primary">{t('tree.yours')}</Pill>}
          </div>
          <span className="truncate text-xs text-muted-foreground">
            <bdi>{s.nameEn}</bdi>
          </span>
        </li>
        )
      })}
    </ul>
  )
}
