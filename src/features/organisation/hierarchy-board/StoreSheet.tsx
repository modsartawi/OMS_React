import { useQuery } from '@tanstack/react-query'
import { ChevronRight } from 'lucide-react'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { apiErrorMessage } from '@/core/api'
import type { OrgBoardStore } from '@/core/organisation/board'
import { canViewStoreDuty } from '@/core/organisation/access'
import { usePermissions } from '@/core/permissions'
import { buttonClass } from '@/core/ui/control-classes'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import SideSheet from '@/core/ui/SideSheet'
import SideSheetHeader from '@/core/ui/SideSheetHeader'
import { SHEET_BODY } from '@/core/ui/sheet-table'
import { formatPair, formatRange } from '@/core/util/bidi'
import type { LocalDate } from '@/core/util/date-window'
import { localizedName } from '@/core/util/localized-name'
import Button from '@/core/ui/Button'
import { ChangeLogTable } from './ChangeLogDialog'
import { LevelLabel } from './PositionBits'
import Pill from './Pill'
import { useBoardActions } from './board-actions'
import type { BoardNode } from './board-tree'
import { changeLogQuery, hoursTodayQuery } from './queries'
import { classFromLog, hoursOn } from './store-sheet'

export interface StoreSheetProps {
  store: OrgBoardStore
  /** The path from the top of the line to the store's patch; [] = unplaced. */
  place: readonly BoardNode[]
  /** The board's as-of day; null = today. */
  day: LocalDate | null
  /** The board's day as answered (yyyy-MM-dd). */
  boardDay: string
  onClose: () => void
}

/**
 * The store side sheet (ticket 1001): its place (patch › senior › district), its class, its log, and "Duty: today's
 * hours ›" — a link to the duty page by URL (features never import each other), with the hours from
 * `StoreDutyWeb/Hours` when the viewer holds `StoreDuty:03`.
 */
export default function StoreSheet({ store, place, day, boardDay, onClose }: StoreSheetProps) {
  const { t, i18n } = useTranslation('hierarchy-board')
  const titleId = useId()
  const perms = usePermissions()
  const duty = canViewStoreDuty(perms)
  const log = useQuery(changeLogQuery({ storeCode: store.storeCode }))
  const hours = useQuery({ ...hoursTodayQuery(store.storeCode, day), enabled: duty })
  const storeClass = log.data ? classFromLog(log.data) : null
  const actions = useBoardActions()
  const editor = actions && !actions.readOnly ? actions : null
  const today = hoursOn(hours.data, boardDay)
  // Patch first, up to the top: "patch › senior › district › director".
  const upward = [...place].reverse()

  return (
    <SideSheet onClose={onClose} width="w-[34rem]" aria-labelledby={titleId} data-store-sheet={store.storeCode}>
      <SideSheetHeader
        titleId={titleId}
        eyebrow={t('sheet.eyebrow')}
        title={<Ltr>{formatPair(store.storeCode, store.nameEn)}</Ltr>}
        closeLabel={t('sheet.close')}
        onClose={onClose}
      />
      <div className={SHEET_BODY}>
        <section className="flex flex-col gap-1" data-sheet-place>
          <h3 className="text-xs font-semibold text-muted-foreground">{t('sheet.place')}</h3>
          {upward.length === 0 ? (
            <Pill tone="warn">{t('sheet.unplaced')}</Pill>
          ) : (
            <ol className="flex flex-wrap items-center gap-1 text-sm">
              {upward.map((n, i) => (
                <li key={n.position.positionId} className="flex items-center gap-1">
                  {i > 0 && <ChevronRight className="size-3.5 text-muted-foreground rtl:rotate-180" aria-hidden />}
                  <bdi className={i === 0 ? 'font-semibold' : ''}>{localizedName(n.position, i18n.language)}</bdi>
                  <span className="text-[11px] text-muted-foreground">
                    <LevelLabel levelCode={n.position.levelCode} />
                  </span>
                </li>
              ))}
            </ol>
          )}
          {store.plannedMove && (
            <span className="text-xs">
              <Pill tone="post" dashed>
                {t('cards.movePlanned')}
              </Pill>{' '}
              <Ltr>{store.plannedMove.effectiveDate.slice(0, 10)}</Ltr>
            </span>
          )}
        </section>

        <section className="flex flex-col gap-1" data-sheet-class>
          <h3 className="text-xs font-semibold text-muted-foreground">{t('sheet.class')}</h3>
          {storeClass ? (
            <span className="text-sm">
              <Pill tone="mute">
                <Ltr>{storeClass.classCode}</Ltr>
              </Pill>{' '}
              <span className="text-xs text-muted-foreground">
                {t('sheet.classSince')} <Ltr>{storeClass.since}</Ltr>
              </span>
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">{log.isPending ? t('panel.loading') : t('sheet.classUnknown')}</span>
          )}
          {editor && (
            <div>
              <Button
                variant="outlined"
                onClick={() => editor.open({ kind: 'storeClass', storeCode: store.storeCode, storeName: store.nameEn, current: storeClass?.classCode ?? null })}
                data-set-class={store.storeCode}
              >
                {t('sheet.setClass')}
              </Button>
            </div>
          )}
        </section>

        <section className="flex flex-col gap-1" data-sheet-duty>
          <h3 className="text-xs font-semibold text-muted-foreground">{t('sheet.duty')}</h3>
          {duty && (
            <span className="text-sm" data-sheet-hours={today.kind}>
              {today.kind === 'none' && (hours.isPending ? t('panel.loading') : t('sheet.hours.none'))}
              {today.kind === 'closed' && t('sheet.hours.closed')}
              {today.kind === 'open24' && t('sheet.hours.open24')}
              {today.kind === 'open' && (
                <span className="flex flex-wrap gap-2">
                  {today.stretches.map((s) => (
                    <span key={s.open}>
                      <Ltr>{formatRange(s.open, s.close)}</Ltr>
                      {s.nextDay && <span className="text-[11px] text-muted-foreground"> {t('sheet.hours.nextDay')}</span>}
                    </span>
                  ))}
                </span>
              )}
            </span>
          )}
          {hours.isError && <ErrorBanner message={apiErrorMessage(hours.error, t('sheet.hours.failed'))} className="p-2" />}
          <Link to={`/organisation/store-duty?store=${encodeURIComponent(store.storeCode)}`} className={buttonClass('link', 'self-start')} data-sheet-duty-link>
            {t('sheet.dutyLink')}
            <ChevronRight className="size-3.5 rtl:rotate-180" aria-hidden />
          </Link>
        </section>

        <section className="flex flex-col gap-1" data-sheet-log>
          <h3 className="text-xs font-semibold text-muted-foreground">{t('sheet.log')}</h3>
          {log.isError ? (
            <ErrorBanner message={apiErrorMessage(log.error, t('log.failed'))} className="p-2" />
          ) : log.data ? (
            <ChangeLogTable lines={log.data} compact />
          ) : (
            <p className="text-xs text-muted-foreground">{t('panel.loading')}</p>
          )}
        </section>
      </div>
    </SideSheet>
  )
}
