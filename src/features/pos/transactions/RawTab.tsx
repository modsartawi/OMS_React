import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Copy, Loader2 } from 'lucide-react'
import { apiErrorMessage } from '@/core/api'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import StatusBadge from '@/core/ui/StatusBadge'
import { copyText, type CopyOutcome } from '@/core/util/copy-text'
import { posTransactionsApi, rawKey } from './api'
import { Mono } from './parts'

const pretty = (v: unknown) => JSON.stringify(v, null, 2)
const COPY_STATUS_MS = 2500

/**
 * The Raw tab (ticket 1014; BackOffice spec 4695, `GET PosTransactionConsole/{transactionId}/Raw`): every mirror row
 * behind the transaction, table by table, as stored, as JSON — the sync console's `SnapshotDrawer` look (one left-to-right
 * monospace island on native `<details>`), with a copy per table and for the whole.
 *
 * Shown only with `canSeeRaw` (`:06`, `./layout`). The door is read when the tab opens — only the open panel is mounted —
 * and on Refresh, never prefetched: each read is audited by the server as `RAW`. The rows carry customer and payment
 * data: drawn and copied on request, never logged, never in the URL.
 */
export default function RawTab({ transactionId }: { transactionId: string }) {
  const { t } = useTranslation('pos-transactions')
  const read = useQuery({
    queryKey: rawKey(transactionId),
    queryFn: () => posTransactionsApi.raw(transactionId),
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: Infinity,
    gcTime: 0,
  })
  const [outcome, setOutcome] = useState<{ what: string; outcome: CopyOutcome } | null>(null)
  useEffect(() => {
    if (!outcome) return
    const timer = window.setTimeout(() => setOutcome(null), COPY_STATUS_MS)
    return () => window.clearTimeout(timer)
  }, [outcome])
  const copy = (what: string, value: unknown) => void copyText(pretty(value)).then((o) => setOutcome({ what, outcome: o }))

  if (read.isError) return <ErrorBanner title={t('raw.failed')} message={apiErrorMessage(read.error, t('raw.failed'))} className="p-3" />
  if (!read.data)
    return (
      <p className="flex items-center gap-2 text-xs text-muted-foreground" role="status">
        <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
        {t('raw.reading')}
      </p>
    )
  const tables = read.data.tables
  const all = Object.fromEntries(tables.map((x) => [x.table, x.rows]))
  return (
    <div className="flex min-w-0 flex-col gap-1.5" data-raw-tables={tables.length}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">{t('raw.intro')}</p>
        <span className="flex items-center gap-2">
          <span role="status" className="text-xs text-muted-foreground">
            {outcome && outcome.what === '*' ? t(outcome.outcome === 'copied' ? 'raw.copied' : 'raw.copyFailed') : ''}
          </span>
          <Button variant="outlined" onClick={() => copy('*', all)} data-raw-copy="*">
            <Copy className="h-3.5 w-3.5" aria-hidden />
            {t('raw.copyAll')}
          </Button>
        </span>
      </div>
      {tables.map(({ table, rows }) => (
        <details key={table} className="min-w-0 rounded-md border border-border/60 bg-card" open={table === 'PosTransactionHeader'} data-raw-table={table}>
          <summary className="flex cursor-pointer items-center justify-between gap-2 px-3 py-1.5 text-[0.8125rem]">
            <Mono>{table}</Mono>
            <span className="flex items-center gap-2">
              {outcome && outcome.what === table && (
                <span className="text-xs text-muted-foreground">{t(outcome.outcome === 'copied' ? 'raw.copied' : 'raw.copyFailed')}</span>
              )}
              <StatusBadge sev={rows.length ? 'mute' : 'warn'}>{rows.length ? t('raw.rows', { count: rows.length }) : t('raw.noRow')}</StatusBadge>
              {rows.length > 0 && (
                <Button
                  variant="link"
                  className="text-xs"
                  onClick={(e) => {
                    e.preventDefault()
                    copy(table, rows)
                  }}
                  data-raw-copy={table}
                >
                  {t('raw.copy')}
                </Button>
              )}
            </span>
          </summary>
          <pre className="max-h-96 overflow-auto border-t border-border/60 px-3 py-2 font-mono text-[11px] leading-snug" dir="ltr">
            {pretty(rows.length === 1 ? rows[0] : rows)}
          </pre>
        </details>
      ))}
    </div>
  )
}
