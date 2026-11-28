import { useTranslation } from 'react-i18next'
import type { OrgBoardStore, OrgDeputyCover } from '@/core/organisation/board'
import Button from '@/core/ui/Button'
import Ltr from '@/core/ui/Ltr'
import { fsi } from '@/core/util/bidi'
import Pill from './Pill'
import { coveredOn } from './board-tree'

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
 */
export default function StoreCards({ stores, deputies, day, onOpen, hits }: StoreCardsProps) {
  const { t } = useTranslation('hierarchy-board')
  if (stores.length === 0) return <p className="text-sm text-muted-foreground">{t('cards.empty')}</p>
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-2" data-store-cards>
      {stores.map((s) => (
        <li
          key={s.storeCode}
          data-card={s.storeCode}
          data-hit={hits?.has(s.storeCode) || undefined}
          className={`flex flex-col gap-1 rounded-lg border bg-card p-2 ${hits?.has(s.storeCode) ? 'border-attention ring-2 ring-attention' : 'border-border'} ${s.closed ? 'opacity-70' : ''}`}
        >
          <div className="flex flex-wrap items-center gap-1">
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
      ))}
    </ul>
  )
}
