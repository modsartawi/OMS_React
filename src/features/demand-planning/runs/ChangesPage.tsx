import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import type { ColDef } from 'ag-grid-community'
import { apiErrorMessage } from '@/core/api'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import GridPager from '@/core/ui/GridPager'
import ScreenGate from '@/core/ui/ScreenGate'
import StatusBadge from '@/core/ui/StatusBadge'
import { canOpenDemandPlanning } from './access'
import {
  CHANGE_TABS,
  CHANGES_PAGE,
  changesQuery,
  changesSearch,
  MEASURED_PAGE,
  measuredRow,
  requestRow,
  type ChangesAsk,
  type MeasuredRow,
  type RequestRow,
} from './changes'
import { CHANGES_KEY, changesApi } from './changes-api'
import { useChangeText } from './change-text'
import DpGrid from './DpGrid'
import RequestLink from './RequestLink'
import { switchedOff } from './supply'

const NS = 'demand-planning-runs'

/**
 * Demand planning — change requests (oms 1033, BackOffice 4730 / 4731 / 4734): every change to the masters, in tabs —
 * waiting, approved, refused, and the approved ones measured eight weeks on against peer stores. A row: the number (it opens
 * the request), the change, where, the period, the effect on the next order, who asked. Behind `DemandPlanning:03`; a 404
 * is `DemandPlanning:Masters:Changes` off on the server.
 */
export default function ChangesPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canOpenDemandPlanning} ns={NS} title={t('changes.title')} subtitle={t('changes.subtitle')}>
      <Changes />
    </ScreenGate>
  )
}

function Changes() {
  const { t } = useTranslation(NS)
  const [params, setParams] = useSearchParams()
  const ask = changesQuery(params.toString())
  const go = (next: Partial<ChangesAsk>) => setParams(new URLSearchParams(changesSearch({ ...ask, page: 1, ...next })))
  const measured = ask.tab === 'measured'
  const pageSize = measured ? MEASURED_PAGE : CHANGES_PAGE

  const list = useQuery({
    queryKey: [...CHANGES_KEY, 'list', ask.tab, ask.failed, ask.page],
    queryFn: async (): Promise<{ total: number; rows: RequestRow[] | MeasuredRow[] }> => {
      if (measured) {
        const answer = await changesApi.measured(ask.failed ? 'failed' : 'measured', ask.page, pageSize)
        return { total: answer.total, rows: answer.requests.map(measuredRow) }
      }
      const answer = await changesApi.list(ask.tab, ask.page, pageSize)
      return { total: answer.total, rows: answer.requests.map(requestRow) }
    },
    retry: false,
  })

  return (
    <div className="flex min-w-0 flex-col gap-3" data-dp-changes="">
      <div role="tablist" aria-label={t('changes.tabsLabel')} className="flex flex-wrap gap-2">
        {CHANGE_TABS.map((tab) => (
          <Chip key={tab} variant="tab" on={ask.tab === tab} onClick={() => go({ tab, failed: false })} data-dp-changes-tab={tab}>
            {t(`changes.tab.${tab}`)}
          </Chip>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">{t(`changes.hint.${ask.tab}`)}</p>
      {measured && (
        <div className="flex gap-2">
          <Chip on={!ask.failed} onClick={() => go({ failed: false })} data-dp-changes-measured="measured">
            {t('changes.measured.status.measured')}
          </Chip>
          <Chip on={ask.failed} onClick={() => go({ failed: true })} data-dp-changes-measured="failed">
            {t('changes.measured.status.failed')}
          </Chip>
        </div>
      )}

      {list.isPending && <p className="text-sm text-muted-foreground">{t('changes.loading')}</p>}
      {switchedOff(list.error) ? (
        <p className="text-sm text-muted-foreground" data-dp-changes-off="">
          {t('changes.off')}
        </p>
      ) : (
        list.isError && <ErrorBanner className="p-2.5" title={t('changes.failedTitle')} message={apiErrorMessage(list.error, t('changes.failed'))} />
      )}
      {list.data &&
        (list.data.rows.length === 0 ? (
          <p className="text-sm text-muted-foreground" data-dp-changes-empty="">
            {t('changes.empty')}
          </p>
        ) : measured ? (
          <MeasuredGrid rows={list.data.rows as MeasuredRow[]} />
        ) : (
          <RequestsGrid rows={list.data.rows as RequestRow[]} decided={ask.tab !== 'waiting'} />
        ))}
      {list.data && list.data.total > pageSize && (
        <GridPager page={ask.page} pageSize={pageSize} totalMatches={list.data.total} busy={list.isFetching} onPage={(page) => go({ page })} />
      )}
    </div>
  )
}

function useBaseColumns<T extends RequestRow>(): ColDef<T>[] {
  const { t } = useTranslation(NS)
  const text = useChangeText()
  return useMemo<ColDef<T>[]>(
    () => [
      {
        colId: 'request',
        headerName: t('changes.col.request'),
        width: 150,
        valueGetter: (p) => p.data?.id ?? '',
        cellRenderer: (p: { data?: T }) => (p.data ? <RequestLink id={p.data.id} /> : null),
      },
      { colId: 'change', headerName: t('changes.col.change'), width: 190, valueGetter: (p) => (p.data ? text.change(p.data) : '') },
      { colId: 'what', headerName: t('changes.col.what'), width: 160, valueGetter: (p) => (p.data ? text.what(p.data) : '') },
      { colId: 'where', headerName: t('changes.col.where'), width: 170, valueGetter: (p) => (p.data ? text.where(p.data) : '') },
      { colId: 'period', headerName: t('changes.col.period'), width: 200, valueGetter: (p) => (p.data ? text.period(p.data) : '') },
      { colId: 'value', headerName: t('changes.col.value'), width: 110, valueGetter: (p) => (p.data ? text.value(p.data) : '') },
    ],
    [t, text],
  )
}

function RequestsGrid({ rows, decided }: { rows: RequestRow[]; decided: boolean }) {
  const { t } = useTranslation(NS)
  const text = useChangeText()
  const base = useBaseColumns<RequestRow>()
  const columns = useMemo<ColDef<RequestRow>[]>(
    () => [
      ...base,
      {
        // Spec 4791: a proposal is marked by its source (cover targets, an event, a promotion); a person's request says so.
        colId: 'source',
        headerName: t('changes.col.source'),
        width: 170,
        valueGetter: (p) => (p.data ? text.proposedBy(p.data.proposal) : ''),
        cellRenderer: (p: { data?: RequestRow; value?: string }) =>
          p.data ? <span data-dp-changes-source={p.data.proposal?.source ?? 'person'}>{p.value}</span> : null,
      },
      {
        colId: 'basis',
        headerName: t('changes.col.basis'),
        width: 300,
        valueGetter: (p) => (p.data ? text.basis(p.data.proposal) : ''),
        tooltipValueGetter: (p) => (p.data ? text.basis(p.data.proposal) : ''),
        cellRenderer: (p: { data?: RequestRow; value?: string }) =>
          p.data?.proposal ? <span data-dp-changes-basis={p.data.proposal.basis}>{p.value}</span> : null,
      },
      {
        colId: 'effect',
        headerName: t('changes.col.effect'),
        width: 170,
        valueGetter: (p) => (p.data ? text.effect(p.data) : ''),
        cellRenderer: (p: { data?: RequestRow; value?: string }) =>
          p.data ? (
            <span data-dp-changes-effect={p.data.effect}>
              {p.data.net == null ? <StatusBadge sev={p.data.effect === 'failed' ? 'bad' : 'mute'}>{p.value}</StatusBadge> : p.value}
            </span>
          ) : null,
      },
      { colId: 'asked', headerName: t('changes.col.asked'), width: 190, valueGetter: (p) => (p.data ? t('changes.by', { user: p.data.createdBy, at: p.data.asked }) : '') },
      ...(decided
        ? [
            {
              colId: 'decided',
              headerName: t('changes.col.decided'),
              width: 190,
              valueGetter: (p: { data?: RequestRow }) => (p.data ? t('changes.by', { user: p.data.decidedBy, at: p.data.decided }) : ''),
            },
          ]
        : []),
    ],
    [t, text, base, decided],
  )
  return <DpGrid rows={rows} columns={columns} rowId={(r) => r.id} marker={{ 'data-dp-changes-grid': '' }} />
}

const pointsText = (t: (k: string, o?: Record<string, unknown>) => string, value: number | null) =>
  value == null ? t('changes.measured.unknown') : t('changes.measured.points', { value: value > 0 ? `+${value}` : String(value) })

function MeasuredGrid({ rows }: { rows: MeasuredRow[] }) {
  const { t } = useTranslation(NS)
  const base = useBaseColumns<MeasuredRow>()
  const columns = useMemo<ColDef<MeasuredRow>[]>(
    () => [
      ...base.filter((c) => c.colId !== 'value'),
      { colId: 'effective', headerName: t('changes.col.effectiveDay'), width: 120, valueGetter: (p) => p.data?.effectiveDay ?? '' },
      {
        colId: 'stores',
        headerName: t('changes.col.stores'),
        width: 150,
        valueGetter: (p) => (p.data ? t('changes.measured.stores', { scope: p.data.scopeStores, peers: p.data.peerStores }) : ''),
      },
      {
        colId: 'sales',
        headerName: t('changes.col.sales'),
        width: 150,
        type: 'numericColumn',
        valueGetter: (p) => (p.data ? pointsText(t, p.data.salesVsPeers) : ''),
        tooltipValueGetter: (p) =>
          p.data ? t('changes.measured.detail', { scope: pointsText(t, p.data.salesScope), peers: pointsText(t, p.data.salesPeers) }) : '',
      },
      {
        colId: 'stockDays',
        headerName: t('changes.col.stockDays'),
        width: 150,
        type: 'numericColumn',
        valueGetter: (p) => (p.data ? pointsText(t, p.data.stockDaysVsPeers) : ''),
        tooltipValueGetter: (p) =>
          p.data ? t('changes.measured.detail', { scope: pointsText(t, p.data.stockDaysScope), peers: pointsText(t, p.data.stockDaysPeers) }) : '',
      },
      {
        colId: 'reading',
        headerName: t('changes.col.reading'),
        flex: 1,
        minWidth: 200,
        valueGetter: (p) => (p.data ? t(`changes.measured.reading.${p.data.reading}`, { defaultValue: p.data.reading }) : ''),
        tooltipValueGetter: (p) => (p.data ? [p.data.before && t('changes.measured.windows', { before: p.data.before, after: p.data.after }), p.data.error].filter(Boolean).join('\n') : ''),
        cellRenderer: (p: { data?: MeasuredRow; value?: string }) =>
          p.data ? (
            <span data-dp-changes-reading={p.data.reading}>
              <StatusBadge sev={p.data.reading === 'sold-more' ? 'ok' : p.data.reading === 'stock-without-sales' ? 'warn' : p.data.reading === 'failed' ? 'bad' : 'mute'}>
                {p.value}
              </StatusBadge>
            </span>
          ) : null,
      },
    ],
    [t, base],
  )
  return <DpGrid rows={rows} columns={columns} rowId={(r) => r.id} marker={{ 'data-dp-changes-measured-grid': '' }} />
}
