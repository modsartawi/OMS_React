import { useTranslation } from 'react-i18next'
import type { OrgBoardPosition } from '@/core/organisation/board'
import Ltr from '@/core/ui/Ltr'
import { fsi, formatRange } from '@/core/util/bidi'
import { localizedName } from '@/core/util/localized-name'
import Pill from './Pill'
import { deputyPills, firstName } from './board-tree'

/** The levels the board names; any other code is shown as it arrives (a machine value). */
const KNOWN_LEVELS = new Set(['OPS_DIRECTOR', 'OPS_DISTRICT', 'OPS_SENIOR', 'OPS_SUPERVISOR', 'OPX_REGIONAL', 'OPX_SENIOR', 'OPX_SUPERVISOR', 'PRO_SUPERVISOR'])

/** A position's level, in words when the board knows it. */
export function LevelLabel({ levelCode }: { levelCode: string }) {
  const { t } = useTranslation('hierarchy-board')
  return KNOWN_LEVELS.has(levelCode) ? <>{t(`tree.level.${levelCode}`)}</> : <Ltr>{levelCode}</Ltr>
}

/** Who holds the position: the holder's name, or "vacant" and who acts for it ("nobody" at the top). */
export function HolderLine({ position }: { position: Pick<OrgBoardPosition, 'positionId' | 'holder' | 'vacant' | 'acting'> }) {
  const { t, i18n } = useTranslation('hierarchy-board')
  if (!position.vacant && position.holder)
    return <bdi data-holder={position.positionId}>{localizedName(position.holder, i18n.language)}</bdi>
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <Pill tone="warn" dashed data-vacant={position.positionId}>
        {t('tree.vacant')}
      </Pill>
      <span className="text-muted-foreground" data-acting={position.positionId}>
        {position.acting ? (
          <>
            {t('tree.acting')} <bdi>{localizedName(position.acting, i18n.language)}</bdi>
          </>
        ) : (
          t('tree.nobodyActs')
        )}
      </span>
    </span>
  )
}

/** One pill per cover not yet ended on `day`: "Deputy Sami" (+ the store count of a partial cover), or planned. */
export function DeputyPills({ position, day }: { position: Pick<OrgBoardPosition, 'deputies'>; day: string }) {
  const { t, i18n } = useTranslation('hierarchy-board')
  return (
    <>
      {deputyPills(position.deputies, day).map(({ cover, planned, storeCount }) => {
        const name = cover.deputy ? firstName(localizedName(cover.deputy, i18n.language)) : ''
        return (
          <Pill
            key={cover.coverId}
            tone={planned ? 'post' : 'ok'}
            dashed={planned}
            data-deputy={cover.coverId}
            title={t('tree.deputyDates', { range: fsi(formatRange(cover.fromDate.slice(0, 10), cover.toDate.slice(0, 10))) })}
          >
            {planned ? t('tree.deputyPlanned') : t('tree.deputy')} <bdi>{name}</bdi>
            {storeCount !== null && (
              <span className="opacity-80" title={t('tree.deputyStores', { count: fsi(storeCount) })}>
                <Ltr>{storeCount}</Ltr>
              </span>
            )}
          </Pill>
        )
      })}
    </>
  )
}
