import { useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Trans, useTranslation } from 'react-i18next'
import { AgGridReact } from 'ag-grid-react'
import type { ColDef } from 'ag-grid-community'
import { FileSpreadsheet, Loader2 } from 'lucide-react'
// Side-effect import: registers AG Grid Community modules within this chunk.
import '@/core/ag-grid-setup'
import { apiErrorMessage } from '@/core/api'
import type {
  DispatchDeliveriesQuery,
  DispatchDeliveriesSummary,
  DispatchDeliveryHeatmapCell,
  DispatchDeliveryRow,
} from '@/core/models/dispatch-scorecard'
import { notify } from '@/core/services/notify'
import { OMS_GRID_HEADER_HEIGHT, OMS_GRID_ROW_HEIGHT, omsGridTheme } from '@/core/theme/ag-grid-theme'
import { OMS_GRID_BASE_COL_DEF } from '@/core/theme/grid-base'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import { formatDateTime } from '@/core/util/date-format'
import { saveBlob } from '@/core/util/download-file'
import { dispatchScorecardApi } from './api'
import { hourCellParts, rateText, secondsText } from './deliveries'
import { deliveryColumns } from './deliveries-columns'
import { refusalKey } from './range'

const DEFAULT_COL_DEF: ColDef = {
  ...OMS_GRID_BASE_COL_DEF,
  resizable: true,
  suppressHeaderMenuButton: true,
  wrapHeaderText: true,
  autoHeaderHeight: true,
}

/**
 * The Deliveries tab (oms 1011, BackOffice spec 4634): the summary strip and one row per competed delivery for the
 * range and filters, and Export Excel, which downloads the server's workbook for the SAME query (`query`, built once
 * by `deliveriesQuery`). The analysis sheets live in the workbook only; the tab never draws them.
 *
 * `query` is `null` when the range makes no call (over 92 days, reversed or half-typed): nothing is read or exported.
 */
export default function DeliveriesTab({ query }: { query: DispatchDeliveriesQuery | null }) {
  const { t } = useTranslation('dispatch-scorecard')
  const read = useQuery({
    queryKey: ['oms', 'dispatch-scorecard', 'deliveries', query],
    queryFn: () => dispatchScorecardApi.deliveries(query!),
    enabled: query !== null,
    retry: false,
  })
  const columns = useMemo(() => deliveryColumns(t), [t])
  const [exporting, setExporting] = useState(false)

  async function exportXlsx() {
    if (!query) return
    setExporting(true)
    try {
      const file = await dispatchScorecardApi.deliveriesExport(query)
      saveBlob(file.filename || t('deliveries.export.fileName'), file.blob)
    } catch (err) {
      const refusal = refusalKey(err)
      notify.error(t('deliveries.export.failed'), refusal ? t(refusal) : apiErrorMessage(err, t('deliveries.export.failedDetail')))
    } finally {
      setExporting(false)
    }
  }

  const refusal = read.isError ? refusalKey(read.error) : null
  const rows = read.isError ? [] : (read.data?.rows ?? [])

  return (
    <div className="flex min-w-0 flex-col gap-3" data-sc-deliveries="">
      {read.isError && (
        <div data-sc-refusal={refusal ?? ''}>
          <ErrorBanner
            className="p-2.5"
            title={t('deliveries.failedTitle')}
            message={refusal ? t(refusal) : apiErrorMessage(read.error, t('deliveries.failed'))}
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3">
        {read.data?.asOf && (
          <span className="text-xs text-muted-foreground" data-sc-as-of={read.data.asOf}>
            <Trans t={t} i18nKey="asOf" values={{ at: formatDateTime(read.data.asOf) }} components={{ at: <Ltr /> }} />
          </span>
        )}
        <Button variant="outlined" disabled={query === null || exporting || !read.isSuccess || rows.length === 0} onClick={() => void exportXlsx()} data-sc-export="deliveries">
          {exporting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          ) : (
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden />
          )}
          {t('deliveries.export.button')}
        </Button>
      </div>

      {read.data?.summary && !read.isError && <SummaryStrip summary={read.data.summary} />}

      <div className="relative h-[calc(100vh-30rem)] min-h-96 min-w-0" data-sc-grid="deliveries">
        <AgGridReact<DispatchDeliveryRow>
          theme={omsGridTheme}
          rowData={rows}
          columnDefs={columns}
          defaultColDef={DEFAULT_COL_DEF}
          getRowId={({ data }) => data.calloutId}
          rowHeight={OMS_GRID_ROW_HEIGHT}
          headerHeight={OMS_GRID_HEADER_HEIGHT}
          tooltipShowDelay={400}
          animateRows={false}
          loading={read.isFetching && !read.data}
          noRowsOverlayComponent={NoRows}
          suppressNoRowsOverlay={read.isError || query === null}
        />
      </div>
      <p className="text-xs text-muted-foreground" data-sc-note="deliveries">
        {t('deliveries.note')}
      </p>
    </div>
  )
}

/** The headline figures, as sent: nothing here is computed. A figure with nothing behind it reads the dash. */
function SummaryStrip({ summary }: { summary: DispatchDeliveriesSummary }) {
  const { t } = useTranslation('dispatch-scorecard')
  const dash = t('dash')
  const or = (text: string) => text || dash
  const tiles: { key: string; value: ReactNode }[] = [
    { key: 'deliveries', value: <Ltr>{String(summary.deliveries)}</Ltr> },
    { key: 'takeRate', value: <Ltr>{or(rateText(summary.takeRate))}</Ltr> },
    {
      key: 'fallback',
      value: (
        <span className="flex flex-col">
          <Ltr>{String(summary.fallback)}</Ltr>
          <span className="text-[11px] font-normal text-muted-foreground">
            <Trans
              t={t}
              i18nKey="deliveries.summary.fallbackSplit"
              values={{
                fellBack: String(summary.fellBack),
                notCompeted: String(summary.notCompeted),
              }}
              components={{ a: <Ltr />, b: <Ltr /> }}
            />
          </span>
        </span>
      ),
    },
    {
      key: 'medianToTake',
      value: <Ltr>{or(secondsText(summary.medianSecondsToTake))}</Ltr>,
    },
    { key: 'nearMisses', value: <Ltr>{String(summary.nearMisses)}</Ltr> },
    {
      key: 'nearestWon',
      value: <Ltr>{or(rateText(summary.nearestWonRate))}</Ltr>,
    },
    { key: 'failedTakes', value: <Ltr>{String(summary.failedTakes)}</Ltr> },
    {
      key: 'bestHours',
      value: <Hours cells={summary.enoughHourData ? summary.bestHours : []} />,
    },
    {
      key: 'worstHours',
      value: <Hours cells={summary.enoughHourData ? summary.worstHours : []} />,
    },
  ]
  return (
    <dl
      className="flex flex-wrap gap-2 rounded-lg border border-border/60 bg-card/40 p-3"
      aria-label={t('deliveries.summary.label')}
      title={t('deliveries.summary.ratedHint')}
      data-sc-summary=""
    >
      {tiles.map((tile) => (
        <div key={tile.key} className="flex min-w-28 flex-col gap-0.5 rounded-md px-2 py-1" data-sc-summary-tile={tile.key}>
          <dt className="text-xs text-muted-foreground">{t(`deliveries.summary.${tile.key}`)}</dt>
          <dd className="text-sm font-semibold tabular-nums">{tile.value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Best or worst hours, one line each; none (too little data) says so rather than crowning one lucky hour. */
function Hours({ cells }: { cells: DispatchDeliveryHeatmapCell[] }) {
  const { t } = useTranslation('dispatch-scorecard')
  const tt = t as unknown as (key: string) => string
  if (cells.length === 0) return <span className="text-xs font-normal text-muted-foreground">{t('deliveries.summary.notEnoughHours')}</span>
  return (
    <ul className="flex flex-col text-xs font-normal">
      {cells.map((cell) => {
        const parts = hourCellParts(cell, tt)
        return (
          <li key={`${cell.weekday}-${cell.hour}`}>
            <Trans t={t} i18nKey="deliveries.summary.hour" values={parts} components={{ d: <bdi />, h: <Ltr /> }} />
          </li>
        )
      })}
    </ul>
  )
}

function NoRows() {
  const { t } = useTranslation('dispatch-scorecard')
  return <span className="text-sm text-muted-foreground">{t('deliveries.empty')}</span>
}
