import type { JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { usePermissions } from '@/core/permissions'
import Chip from '@/core/ui/Chip'
import ScreenGate from '@/core/ui/ScreenGate'
import { canOpenDecisions } from './access'
import { NS, openTab, visibleTabs, type DecisionsTab } from './decisions'
import MonthTab from './MonthTab'
import ReadingTab from './ReadingTab'
import UsageTab from './UsageTab'

/**
 * Decisions (oms 1057, BackOffice spec 4922): the business's decisions over every kind, read back. Mine (the reader's own,
 * `BusinessDecisions:01`), Team (everyone's with names and the filters, `:06`; no sort and no total per person), Month (the
 * counts by kind and category with no names, `:05`) and Usage (how each role uses the system, `:06`). A tab is absent
 * without its grant; the page opens with any one of them. The open tab rides in `?tab=`. The page root carries the
 * language's direction.
 */
export default function DecisionsPage() {
  const { t, i18n } = useTranslation(NS)
  return (
    <div dir={i18n.dir(i18n.language)} data-decisions="">
      <ScreenGate can={canOpenDecisions} ns={NS} title={t('title')} subtitle={t('subtitle')}>
        <Tabs />
      </ScreenGate>
    </div>
  )
}

const PANELS: Record<DecisionsTab, () => JSX.Element> = {
  mine: () => <ReadingTab tab="mine" />,
  team: () => <ReadingTab tab="team" />,
  month: () => <MonthTab />,
  usage: () => <UsageTab />,
}

function Tabs() {
  const { t } = useTranslation(NS)
  const permissions = usePermissions()
  const [params, setParams] = useSearchParams()
  const visible = visibleTabs(permissions)
  const open = openTab(visible, params.get('tab'))
  if (open === null) return <p className="text-sm text-muted-foreground">{t('tabs.none')}</p>
  const Panel = PANELS[open]
  return (
    <>
      <div role="tablist" aria-label={t('tabs.label')} className="flex flex-wrap gap-1">
        {visible.map((tab) => (
          <Chip
            key={tab}
            variant="tab"
            on={open === tab}
            id={`bd-tab-${tab}`}
            aria-controls="bd-tab-panel"
            onClick={() => tab !== open && setParams(new URLSearchParams({ tab }), { replace: true })}
            data-tab={tab}
          >
            {t(`tabs.${tab}`)}
          </Chip>
        ))}
      </div>
      <div role="tabpanel" id="bd-tab-panel" aria-labelledby={`bd-tab-${open}`} data-tab-panel={open} className="pt-3">
        <Panel />
      </div>
    </>
  )
}
