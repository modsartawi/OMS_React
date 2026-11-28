import { useTranslation } from 'react-i18next'
import { usePermissions } from '@/core/permissions'
import { canViewStoreDuty, isDutyAdministrator } from '@/core/organisation/access'
import Chip from '@/core/ui/Chip'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import { useUrlQuery } from '@/core/ui/use-url-query'
import AdministrationTab from './AdministrationTab'
import AwaitingMeTab from './AwaitingMeTab'
import CalendarTab from './CalendarTab'
import MissingTab from './MissingTab'
import StoreTab from './StoreTab'
import { useStuckCount } from './periods-api'
import { useAwaitingCount, useMissingCount } from './proposals-api'
import type { DutyTabProps } from './tab-props'
import { dutyQueryFromParams, dutyQueryToParams, openTab, visibleTabs, type DutyQuery, type DutyTab } from './tabs'

/**
 * Store duty (BackOffice spec 4456; oms 1003-1005): each store's opening hours, the proposals waiting for a decision,
 * the missing period hours, the calendar periods and — for the duty administrator — the Administration lists.
 *
 * Behind `canViewStoreDuty` (`StoreDuty:03` on the one permissions answer), failing closed. The page is only the tab
 * shell: each tab is its own file, owned by its ticket (Store 1003; Awaiting me and Missing 1004; Calendar and
 * Administration 1005). Each tab's badge comes from a hook its ticket exports; null shows no badge.
 */
export default function StoreDutyPage() {
  const { t } = useTranslation('store-duty')
  return (
    <ScreenGate can={canViewStoreDuty} ns="store-duty" title={t('title')} subtitle={t('subtitle')}>
      <DutyTabs />
    </ScreenGate>
  )
}

const TAB_PANEL_ID = 'store-duty-tab-panel'

function DutyTabs() {
  const { t } = useTranslation('store-duty')
  const permissions = usePermissions()
  const isAdmin = isDutyAdministrator(permissions)
  const tabs = visibleTabs(permissions)
  const { query, update } = useUrlQuery(dutyQueryFromParams, dutyQueryToParams)
  const open = openTab(query.tab, tabs)

  const badges: Record<DutyTab, number | null> = {
    store: null,
    awaiting: useAwaitingCount(),
    missing: useMissingCount(),
    calendar: null,
    administration: useStuckCount(isAdmin),
  }

  const navigate = (change: Partial<DutyQuery>) => update((prev) => ({ ...prev, ...change }))
  const props: DutyTabProps = { storeCode: query.store, isAdmin, navigate }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3" data-store-duty="">
      <div role="tablist" aria-label={t('tabs.label')} className="flex flex-wrap gap-1 border-b border-border pb-2">
        {tabs.map((tab) => (
          <Chip
            key={tab}
            variant="tab"
            on={open === tab}
            id={`store-duty-tab-${tab}`}
            aria-controls={TAB_PANEL_ID}
            onClick={() => navigate({ tab })}
            data-tab={tab}
          >
            {t(`tabs.${tab}`)}
            {badges[tab] !== null && (
              <span className="ms-1.5 rounded-full bg-muted px-1.5 text-xs text-muted-foreground" data-tab-badge={tab}>
                <Ltr>{badges[tab]}</Ltr>
              </span>
            )}
          </Chip>
        ))}
      </div>
      <div role="tabpanel" id={TAB_PANEL_ID} aria-labelledby={`store-duty-tab-${open}`} className="min-h-0 flex-1" data-tab-panel={open}>
        {open === 'store' && <StoreTab {...props} />}
        {open === 'awaiting' && <AwaitingMeTab {...props} />}
        {open === 'missing' && <MissingTab {...props} />}
        {open === 'calendar' && <CalendarTab {...props} />}
        {open === 'administration' && <AdministrationTab {...props} />}
      </div>
    </div>
  )
}
