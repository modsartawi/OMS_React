import { useIsFetching, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useLocation, useSearchParams } from 'react-router'
import { RefreshCw } from 'lucide-react'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import { consoleKey } from './api'
import AuditTimeline from './AuditTimeline'
import ConditionsTab from './ConditionsTab'
import InsuranceTab from './InsuranceTab'
import IntegrationsTab from './IntegrationsTab'
import { resolveTab, type ConsoleTab } from './layout'
import LinesTab from './LinesTab'
import OverviewTab from './OverviewTab'
import RawTab from './RawTab'
import ReceiptTab from './ReceiptTab'
import ReturnsTab from './ReturnsTab'
import TendersTab from './TendersTab'
import type { ConsoleAnswer } from './wire'

/**
 * The console's tabs (ticket 1013), the sync console's `StoreTabs` shape: `?tab=` is the open tab (an unknown or withheld
 * one falls back to Overview), switching REPLACES the history entry, and only the open tab's panel is mounted. **Refresh**
 * sits at the strip's end and re-reads the transaction: the console door serves every tab but Raw, whose own door
 * (`…/Raw`, ticket 1014) is read only while its tab is open, under the console's key, so Refresh re-reads it too.
 */
export default function ConsoleTabs({ c, tabs }: { c: ConsoleAnswer; tabs: readonly ConsoleTab[] }) {
  const { t } = useTranslation('pos-transactions')
  const [searchParams, setSearchParams] = useSearchParams()
  const location = useLocation()
  const open = resolveTab(searchParams.get('tab'), tabs)
  const qc = useQueryClient()
  const key = consoleKey(c.header.transactionId)
  const reading = useIsFetching({ queryKey: key }) > 0

  const select = (tab: string) => {
    const next = new URLSearchParams(searchParams)
    next.set('tab', tab)
    // The entry's state carries the search to go Back to: replacing the entry keeps it.
    setSearchParams(next, { replace: true, state: location.state })
  }

  const count: Partial<Record<ConsoleTab, number>> = {
    lines: c.lines.length,
    conditions: c.conditions.length,
    tenders: c.tenders.length,
    returns: c.returns.returns.length || undefined,
    integrations: c.integrations.attempts.length,
    audit: c.audit.length,
  }

  return (
    <div className="min-w-0 overflow-hidden rounded-lg border border-border/60 bg-card" data-pos-tabs={tabs.join(' ')}>
      <div className="flex items-center gap-2 border-b border-border/60 pe-3">
        <div role="tablist" aria-label={t('tabs.label')} className="flex min-w-0 flex-1 flex-wrap gap-1 px-3 py-1.5">
          {tabs.map((tab) => (
            <Chip key={tab} variant="tab" on={open === tab} id={`pos-trx-tab-${tab}`} aria-controls={TAB_PANEL_ID} onClick={() => select(tab)} data-tab={tab}>
              {t(`tabs.${tab}`)}
              {count[tab] !== undefined && <span className="ms-1 text-[10px] opacity-70">{count[tab]}</span>}
            </Chip>
          ))}
        </div>
        <Button variant="outlined" onClick={() => void qc.invalidateQueries({ queryKey: key })} className="shrink-0" data-tab-refresh={open}>
          <RefreshCw className={'h-3.5 w-3.5 ' + (reading ? 'animate-spin' : '')} aria-hidden />
          {t('tabs.refresh')}
        </Button>
      </div>
      <div role="tabpanel" id={TAB_PANEL_ID} aria-labelledby={`pos-trx-tab-${open}`} className="p-3" data-tab-panel={open}>
        {open === 'overview' ? (
          <OverviewTab c={c} onTab={select} />
        ) : open === 'lines' ? (
          <LinesTab key={c.header.transactionId} c={c} />
        ) : open === 'conditions' ? (
          <ConditionsTab c={c} />
        ) : open === 'tenders' ? (
          <TendersTab c={c} />
        ) : open === 'returns' ? (
          <ReturnsTab c={c} />
        ) : open === 'insurance' ? (
          <InsuranceTab c={c} />
        ) : open === 'receipt' ? (
          <ReceiptTab c={c} />
        ) : open === 'integrations' ? (
          <IntegrationsTab c={c} />
        ) : open === 'raw' ? (
          <RawTab transactionId={c.header.transactionId} />
        ) : (
          <AuditTimeline c={c} />
        )}
      </div>
    </div>
  )
}

/** One panel element, reused by every tab — the strip swaps its contents, not its identity. */
const TAB_PANEL_ID = 'pos-trx-tab-panel'
