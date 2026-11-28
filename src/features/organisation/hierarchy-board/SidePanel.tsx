import { useQuery } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { apiErrorMessage } from '@/core/api'
import type { OrgBoardStore } from '@/core/organisation/board'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import type { LocalDate } from '@/core/util/date-window'
import { formatPair, fsi } from '@/core/util/bidi'
import { localizedName } from '@/core/util/localized-name'
import ChangeKind from './ChangeKind'
import Pill, { type PillTone } from './Pill'
import StoreCards from './StoreCards'
import { holderHasLeftQuery, peopleQuery, plannedQuery, seatedWithoutLoginQuery, unplacedQuery } from './queries'
import { openSideTab, sideTabsFor, type SideTab } from './side-tabs'
import type { OrgSeatedPerson } from './wire'

const PANEL_ID = 'hierarchy-board-side-panel'
const BADGE_TONE: Partial<Record<SideTab, PillTone>> = { unplaced: 'warn', holderLeft: 'bad', noLogin: 'bad', planned: 'post' }

export interface SidePanelProps {
  readOnly: boolean
  /** The board's as-of day; null = today. */
  day: LocalDate | null
  /** The board's day as the server answered it (yyyy-MM-dd). */
  boardDay: string
  onOpenStore: (store: OrgBoardStore) => void
}

/**
 * The side panel (ticket 1001): Unplaced, Holder has left, Seated without a login, Planned and People for the editor;
 * Planned and People for a manager or viewer (`sideTabsFor`). Each tab label carries its count. Read-only here: the
 * list actions (End seat…, Cancel) are ticket 1002's, shown disabled.
 */
export default function SidePanel({ readOnly, day, boardDay, onOpenStore }: SidePanelProps) {
  const { t } = useTranslation('hierarchy-board')
  const tabs = sideTabsFor(readOnly)
  const [requested, setRequested] = useState<SideTab | null>(null)
  const open = openSideTab(requested, tabs)
  const editor = !readOnly

  const unplaced = useQuery({ ...unplacedQuery(day), enabled: editor })
  const holderLeft = useQuery({ ...holderHasLeftQuery(day), enabled: editor })
  const noLogin = useQuery({ ...seatedWithoutLoginQuery(day), enabled: editor })
  const planned = useQuery(plannedQuery())
  const people = useQuery({ ...peopleQuery(day), enabled: open === 'people' })

  const badges: Record<SideTab, number | null> = {
    unplaced: unplaced.data?.count ?? null,
    holderLeft: holderLeft.data?.length ?? null,
    noLogin: noLogin.data?.length ?? null,
    planned: planned.data?.length ?? null,
    people: null,
  }

  return (
    <aside className="flex min-h-0 flex-col gap-2 rounded-lg border border-border bg-card p-2" aria-label={t('panel.title')} data-side-panel>
      <div role="tablist" aria-label={t('panel.title')} className="flex flex-wrap gap-1">
        {tabs.map((tab) => (
          <Chip key={tab} variant="tab" on={open === tab} id={`${PANEL_ID}-${tab}`} aria-controls={PANEL_ID} onClick={() => setRequested(tab)} data-side-tab={tab}>
            {t(`panel.tab.${tab}`)}
            {badges[tab] !== null && (
              <span className="ms-1" data-side-badge={tab}>
                <Pill tone={BADGE_TONE[tab] ?? 'mute'}>
                  <Ltr>{badges[tab]}</Ltr>
                </Pill>
              </span>
            )}
          </Chip>
        ))}
      </div>
      <div role="tabpanel" id={PANEL_ID} aria-labelledby={`${PANEL_ID}-${open}`} className="min-h-0 overflow-auto" data-side-panel-open={open}>
        {open === 'unplaced' && (
          <Loaded query={unplaced} empty={t('panel.unplaced.empty')} count={(d) => d.stores.length}>
            {(d) => (
              <div className="flex flex-col gap-2">
                <p className="text-xs text-muted-foreground">{t('panel.unplaced.hint')}</p>
                <StoreCards stores={d.stores} deputies={[]} day={boardDay} onOpen={onOpenStore} />
              </div>
            )}
          </Loaded>
        )}
        {open === 'holderLeft' && (
          <Loaded query={holderLeft} empty={t('panel.holderLeft.empty')} count={(d) => d.length}>
            {(d) => <SeatedList people={d} hint={t('panel.holderLeft.hint')} action={t('panel.holderLeft.endSeat')} kind="holderLeft" />}
          </Loaded>
        )}
        {open === 'noLogin' && (
          <Loaded query={noLogin} empty={t('panel.noLogin.empty')} count={(d) => d.length}>
            {(d) => <SeatedList people={d} hint={t('panel.noLogin.hint')} kind="noLogin" />}
          </Loaded>
        )}
        {open === 'planned' && (
          <Loaded query={planned} empty={t('panel.planned.empty')} count={(d) => d.length}>
            {(d) => (
              <ul className="flex flex-col gap-2 text-xs" data-planned-list>
                {d.map((c) => (
                  <li key={c.changeSetId} className="flex flex-col gap-1 rounded-md border border-border p-2" data-planned={c.changeSetId}>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Pill tone="post" dashed>
                        <Ltr>{c.effectiveDate.slice(0, 10)}</Ltr>
                      </Pill>
                      <span className="font-medium">
                        <ChangeKind kind={c.kind} />
                      </span>
                      {c.subjects.map((code) => (
                        <span key={code} className="text-muted-foreground">
                          <Ltr>{code}</Ltr>
                        </span>
                      ))}
                    </div>
                    {(c.reasonCode || c.note) && (
                      <span className="text-muted-foreground">
                        {c.reasonCode && <Ltr>{c.reasonCode}</Ltr>} {c.note && <bdi>{c.note}</bdi>}
                      </span>
                    )}
                    <div>
                      <Button variant="outlined" disabled title={t('actions.coming')} data-planned-cancel={c.changeSetId}>
                        {t('panel.planned.cancel')}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Loaded>
        )}
        {open === 'people' && (
          <Loaded query={people} empty={t('panel.people.empty')} count={(d) => d.length}>
            {(d) => <PeopleList people={d} />}
          </Loaded>
        )}
      </div>
    </aside>
  )
}

/** A tab's body through its query: loading, a failure (its message, never swallowed), empty, or the rows. */
function Loaded<T>({
  query,
  empty,
  count,
  children,
}: {
  query: { data: T | undefined; isPending: boolean; isError: boolean; error: unknown; fetchStatus: string }
  empty: string
  count: (data: T) => number
  children: (data: T) => ReactNode
}) {
  const { t } = useTranslation('hierarchy-board')
  if (query.isError) return <ErrorBanner message={apiErrorMessage(query.error, t('panel.failed'))} className="p-2" />
  if (query.data === undefined) return <p className="p-2 text-xs text-muted-foreground">{t('panel.loading')}</p>
  if (count(query.data) === 0) return <p className="p-2 text-xs text-muted-foreground">{empty}</p>
  return <>{children(query.data)}</>
}

function SeatedList({ people, hint, action, kind }: { people: OrgSeatedPerson[]; hint: string; action?: string; kind: string }) {
  const { t, i18n } = useTranslation('hierarchy-board')
  return (
    <ul className="flex flex-col gap-2 text-xs" data-seated-list={kind}>
      {people.map((p) => (
        <li key={`${p.personId}-${p.positionId}`} className="flex flex-col gap-1 rounded-md border border-danger-border p-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <bdi className="font-medium">{localizedName(p, i18n.language)}</bdi>
            <span className="text-muted-foreground">
              <Ltr>{p.employeeNumber}</Ltr>
            </span>
            {p.holdsBy === 'COVER' && <Pill tone="ok">{t('tree.deputy')}</Pill>}
          </div>
          <span>
            {t('panel.holds')} <bdi>{p.positionNameEn}</bdi>
          </span>
          {p.disabledAt && (
            <span>
              {t('panel.holderLeft.since')} <Ltr>{p.disabledAt.slice(0, 10)}</Ltr>
            </span>
          )}
          <span className="text-muted-foreground">{hint}</span>
          {action && (
            <div>
              <Button variant="outlined" disabled title={t('actions.coming')}>
                {action}
              </Button>
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}

function PeopleList({ people }: { people: { personId: string; employeeNumber: string; nameEn: string; nameAr: string; jobTitle: string; seatPositionId: string | null; seatPositionNameEn: string }[] }) {
  const { t, i18n } = useTranslation('hierarchy-board')
  return (
    <ul className="flex flex-col gap-1 text-xs" data-people-list>
      {people.map((p) => (
        <li key={p.personId} className="flex flex-wrap items-center gap-1.5 rounded-md border border-border px-2 py-1">
          <bdi className="font-medium">{localizedName(p, i18n.language)}</bdi>
          <span className="text-muted-foreground">
            <Ltr>{p.jobTitle ? formatPair(p.employeeNumber, p.jobTitle) : p.employeeNumber}</Ltr>
          </span>
          {p.seatPositionId && (
            <Pill tone="mute" title={fsi(p.seatPositionNameEn)}>
              {t('panel.people.seated')}
            </Pill>
          )}
        </li>
      ))}
    </ul>
  )
}
