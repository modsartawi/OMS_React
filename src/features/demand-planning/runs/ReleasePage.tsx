import { useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { ColDef } from 'ag-grid-community'
import { ArrowLeft, Download, Eye, Loader2, Send } from 'lucide-react'
import { apiErrorMessage } from '@/core/api'
import { REASONS, type Release, type ReleaseLine, type ReleasePreview } from '@/core/models/demand-planning'
import { usePermissions } from '@/core/permissions'
import { notify } from '@/core/services/notify'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import StatusBadge from '@/core/ui/StatusBadge'
import { saveBlob } from '@/core/util/download-file'
import { formatPair, fsi } from '@/core/util/bidi'
import { canOpenDemandPlanning, canReleaseDemandPlanning } from './access'
import { RUNS_KEY, runsApi } from './api'
import DpGrid, { num } from './DpGrid'
import { percent, reasonCounts, reasonKey, releaseBlock } from './runs'
import { typeView } from './order-types'
import { OrderTypeFilter, orderTypeColumns, useOrderTypeFilter } from './OrderTypeFilter'
// oms 1036: the order types' priority when the warehouse is short (BackOffice 4739), beside the reasons that name it;
// in core because the release page and the Pushes page both show it.
import PriorityLine from '@/core/demand-planning/PriorityLine'

const NS = 'demand-planning-runs'

/**
 * Demand planning — a run's release (oms 1020, BackOffice 4706 / 4708): the wave code, a preview of what would be sent
 * and every line that would be removed with its reason, the confirm (asked once, never pressed twice), then the kept
 * release, its lines and the upload file. A warehouse whose switch is `Off` has no release here.
 *
 * Behind `DemandPlanning:03`; preview, confirm and the file only with `DemandPlanning:02` (the doors check again).
 */
export default function ReleasePage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canOpenDemandPlanning} ns={NS} title={t('release.title')} subtitle={t('release.subtitle')}>
      <ReleaseView />
    </ScreenGate>
  )
}

function ReleaseView() {
  const { t } = useTranslation(NS)
  const { runId = '' } = useParams()
  const permissions = usePermissions()
  const queryClient = useQueryClient()
  const [waveCode, setWaveCode] = useState('')
  const [asking, setAsking] = useState(false)
  const [preview, setPreview] = useState<ReleasePreview | null>(null)
  // A double click lands both clicks before React re-renders the button disabled: this guard holds between them, so one
  // confirm sends one release. Cleared only when the release was refused, so the planner can correct and try again.
  const sending = useRef(false)

  const run = useQuery({
    queryKey: [...RUNS_KEY, 'one', runId],
    queryFn: () => runsApi.one(runId),
    retry: false,
  })
  const release = useQuery({
    queryKey: [...RUNS_KEY, 'release', runId],
    queryFn: () => runsApi.release(runId),
    retry: false,
  })

  const previewed = useMutation({
    mutationFn: () => runsApi.preview(runId, waveCode.trim()),
    onSuccess: (answer) => {
      setPreview(answer)
      setAsking(false)
    },
  })
  const confirmed = useMutation({
    mutationFn: () => runsApi.confirm(runId, waveCode.trim()),
    onError: () => {
      sending.current = false
    },
    onSuccess: (answer) => {
      setAsking(false)
      setPreview(null)
      queryClient.setQueryData([...RUNS_KEY, 'release', runId], answer)
      notify.success(t('release.released', { lines: fsi(String(answer.sent)) }))
    },
  })
  const file = useMutation({
    mutationFn: () => runsApi.releaseFile(runId),
    onSuccess: (f) => saveBlob(f.filename ?? release.data?.fileName ?? 'ALL Order.txt', f.blob),
  })

  if (run.isError)
    return <ErrorBanner className="p-2.5" title={t('release.failedTitle')} message={apiErrorMessage(run.error, t('release.failed'))} />
  if (release.isError)
    return <ErrorBanner className="p-2.5" title={t('release.failedTitle')} message={apiErrorMessage(release.error, t('release.failed'))} />
  if (!run.data || !release.data) return <p className="text-sm text-muted-foreground">{t('order.loading')}</p>
  const r = run.data
  const rel = release.data
  const canRelease = canReleaseDemandPlanning(permissions)
  const block = releaseBlock({ run: r, release: rel, waveCode })
  const busy = previewed.isPending || confirmed.isPending

  return (
    <div className="flex flex-col gap-3" data-dp-release={runId}>
      <div className="flex flex-wrap items-center gap-3">
        <Link
          to={`/demand-planning/runs/${encodeURIComponent(runId)}/order`}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden />
          {t('release.back')}
        </Link>
        <h2 className="text-sm font-semibold">
          {t('release.heading', {
            order: fsi(r.orderNumber),
            warehouse: fsi(formatPair(r.warehouse, r.storageLocation)),
          })}
        </h2>
        <StatusBadge sev={rel.mode === 'On' ? 'go' : rel.mode === 'Shadow' ? 'warn' : 'mute'}>
          {t(`mode.${rel.mode}`, { defaultValue: rel.mode })}
        </StatusBadge>
        {rel.mode !== 'Off' && (
          <span className="text-xs text-muted-foreground" data-dp-release-method="">
            {t(`method.${rel.method}`, { defaultValue: rel.method })}
            {rel.method === 'Warehouse' && rel.sharing ? ` · ${t(`sharing.${rel.sharing}`, { defaultValue: rel.sharing })}` : ''}
          </span>
        )}
      </div>
      {rel.mode !== 'Off' && <PriorityLine priority={rel.priority} />}

      {!rel.released && rel.mode === 'Off' && (
        <p className="rounded-md border border-border p-2.5 text-sm" data-dp-release-off="">
          {t('release.off', { warehouse: fsi(r.warehouse) })}
        </p>
      )}
      {r.orderKind !== 'regular' && <p className="text-sm text-muted-foreground">{t('release.block.direct')}</p>}

      {rel.released ? (
        <Released runId={runId} release={rel} canRelease={canRelease} onFile={() => file.mutate()} filing={file.isPending} />
      ) : (
        rel.mode !== 'Off' &&
        r.orderKind === 'regular' &&
        canRelease && (
          <>
            <div className="flex flex-wrap items-end gap-3">
              <Field label={t('release.waveCode')} hint={t('release.waveHint')}>
                <Input
                  value={waveCode}
                  maxLength={20}
                  onChange={(e) => {
                    setWaveCode(e.target.value)
                    setPreview(null)
                    setAsking(false)
                  }}
                  className="w-48"
                  data-dp-wave=""
                />
              </Field>
              <Button variant="secondary" onClick={() => previewed.mutate()} disabled={block !== null || busy} data-dp-preview="">
                {previewed.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                ) : (
                  <Eye className="h-3.5 w-3.5" aria-hidden />
                )}
                {t('release.preview')}
              </Button>
              {block !== null && block !== 'wave' && <span className="text-xs text-muted-foreground">{t(`release.block.${block}`)}</span>}
            </div>
            {previewed.isError && (
              <ErrorBanner
                className="p-2.5"
                title={t('release.refusedTitle')}
                message={apiErrorMessage(previewed.error, t('release.failed'))}
              />
            )}
            {confirmed.isError && (
              <ErrorBanner
                className="p-2.5"
                title={t('release.refusedTitle')}
                message={apiErrorMessage(confirmed.error, t('release.failed'))}
              />
            )}
            {preview && (
              <div className="flex flex-col gap-2" data-dp-preview-result="">
                <Totals release={preview.release} />
                <div className="flex flex-wrap items-center gap-2">
                  {!asking ? (
                    <Button onClick={() => setAsking(true)} disabled={block !== null || busy} data-dp-release-ask="">
                      <Send className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden />
                      {t('release.confirm')}
                    </Button>
                  ) : (
                    <>
                      <span className="text-sm">
                        {t('release.ask', {
                          lines: fsi(String(preview.release.sent)),
                          wave: fsi(waveCode.trim()),
                        })}
                      </span>
                      <Button
                        variant="danger"
                        onClick={() => {
                          if (sending.current) return
                          sending.current = true
                          confirmed.mutate()
                        }}
                        disabled={confirmed.isPending || confirmed.isSuccess}
                        data-dp-release-confirm=""
                      >
                        {confirmed.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
                        {t('release.yes')}
                      </Button>
                      <Button variant="ghost" onClick={() => setAsking(false)} disabled={confirmed.isPending}>
                        {t('release.no')}
                      </Button>
                    </>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {preview.removedTotal > preview.removed.length
                    ? t('release.removedFirst', {
                        shown: fsi(String(preview.removed.length)),
                        total: fsi(String(preview.removedTotal)),
                      })
                    : t('release.removedAll', {
                        total: fsi(String(preview.removedTotal)),
                      })}
                </p>
                <Lines lines={preview.removed} marker="data-dp-preview-lines" />
              </div>
            )}
          </>
        )
      )}
    </div>
  )
}

/** The counts of a release (previewed or kept) and its reasons, each with its plain label. */
function Totals({ release }: { release: Release }) {
  const { t } = useTranslation(NS)
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-sm" data-dp-release-totals="">
        {t('release.totals', {
          lines: fsi(String(release.lines)),
          sent: fsi(String(release.sent)),
          removed: fsi(String(release.removed)),
        })}
      </p>
      <ul className="flex flex-wrap gap-1.5" data-dp-release-reasons="">
        {reasonCounts(release.reasons).map(({ reason, lines }) => (
          <li key={reason} className="rounded-full border border-border px-2 py-0.5 text-xs" data-dp-reason={reason}>
            {t(reasonKey(reason))} · <span className="tabular-nums">{fsi(String(lines))}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Released({
  runId,
  release,
  canRelease,
  onFile,
  filing,
}: {
  runId: string
  release: Release
  canRelease: boolean
  onFile: () => void
  filing: boolean
}) {
  const { t } = useTranslation(NS)
  const [removedOnly, setRemovedOnly] = useState(true)
  const [reason, setReason] = useState('')
  const lines = useQuery({
    queryKey: [...RUNS_KEY, 'release-lines', runId, removedOnly, reason],
    queryFn: () =>
      runsApi.releaseLines(runId, {
        removed: removedOnly,
        reason,
        page: 1,
        pageSize: 1000,
      }),
    retry: false,
  })
  return (
    <div className="flex flex-col gap-2" data-dp-released="">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm">
          {t('release.releasedBy', {
            wave: fsi(release.waveCode),
            by: fsi(release.releasedBy),
            at: fsi(release.addedTime.replace('T', ' ').slice(0, 16)),
          })}
        </p>
        {canRelease && (
          <Button variant="secondary" onClick={onFile} disabled={filing} className="ms-auto" data-dp-release-file="">
            {filing ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Download className="h-3.5 w-3.5" aria-hidden />}
            {t('release.file')}
          </Button>
        )}
      </div>
      <Totals release={release} />
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t('release.show')}>
          <Select
            value={removedOnly ? 'removed' : 'all'}
            onChange={(e) => setRemovedOnly(e.target.value === 'removed')}
            data-dp-release-show=""
          >
            <option value="removed">{t('release.showRemoved')}</option>
            <option value="all">{t('release.showAll')}</option>
          </Select>
        </Field>
        <Field label={t('release.reason')}>
          <Select value={reason} onChange={(e) => setReason(e.target.value)} data-dp-release-reason="">
            <option value="">{t('release.anyReason')}</option>
            {REASONS.map((r) => (
              <option key={r} value={r}>
                {t(`reason.${r}`)}
              </option>
            ))}
          </Select>
        </Field>
        {lines.data && (
          <span className="text-xs text-muted-foreground">
            {lines.data.total > lines.data.lines.length
              ? t('release.removedFirst', {
                  shown: fsi(String(lines.data.lines.length)),
                  total: fsi(String(lines.data.total)),
                })
              : t('release.linesCount', {
                  total: fsi(String(lines.data.total)),
                })}
          </span>
        )}
      </div>
      {lines.isError && (
        <ErrorBanner className="p-2.5" title={t('release.failedTitle')} message={apiErrorMessage(lines.error, t('release.failed'))} />
      )}
      <Lines lines={lines.data?.lines ?? []} marker="data-dp-release-lines" />
    </div>
  )
}

/**
 * A release's lines. oms 1035 (BackOffice 4738): while a line of an extra order is in view, each line shows its order type
 * and its regular and extra quantities apart, and the order-type filter (kept between the Order, Release and Unmet demand
 * pages) narrows them; with none, the grid is exactly as before.
 */
function Lines({ lines, marker }: { lines: ReleaseLine[]; marker: string }) {
  const { t } = useTranslation(NS)
  const [kept, setKept] = useOrderTypeFilter()
  const view = useMemo(() => typeView(lines, kept), [lines, kept])
  const columns = useMemo<ColDef<ReleaseLine>[]>(
    () => [
      { field: 'store', headerName: t('release.col.store'), width: 100 },
      { field: 'item', headerName: t('release.col.item'), width: 110 },
      {
        field: 'sentMaterial',
        headerName: t('release.col.sentMaterial'),
        width: 150,
        valueFormatter: (p) => (p.data && p.data.sentMaterial !== p.data.material ? p.data.sentMaterial : ''),
      },
      ...(view.show ? orderTypeColumns<ReleaseLine>(t, (l) => l) : []),
      {
        field: 'askedQty',
        headerName: t('release.col.asked'),
        width: 100,
        type: 'numericColumn',
      },
      {
        field: 'percent',
        headerName: t('release.col.percent'),
        width: 100,
        type: 'numericColumn',
        valueFormatter: (p) => num(p.value, 2),
      },
      {
        field: 'sentQty',
        headerName: t('release.col.sent'),
        width: 90,
        type: 'numericColumn',
      },
      {
        field: 'outcome',
        headerName: t('release.col.outcome'),
        width: 170,
        valueFormatter: (p) => t(`outcome.${p.value}`, { defaultValue: String(p.value ?? '') }),
      },
      {
        field: 'reason',
        headerName: t('release.col.reason'),
        flex: 1,
        minWidth: 220,
        valueFormatter: (p) => (p.value ? t(reasonKey(String(p.value))) : ''),
        tooltipValueGetter: (p) => (p.value ? t(reasonKey(String(p.value))) : ''),
      },
      {
        field: 'stockAtWarehouse',
        headerName: t('release.col.stock'),
        width: 140,
        type: 'numericColumn',
        valueFormatter: (p) => num(p.value, 3),
      },
      {
        field: 'share',
        headerName: t('release.col.share'),
        width: 100,
        type: 'numericColumn',
        valueFormatter: (p) => (typeof p.value === 'number' && p.value < 1 ? `${percent(p.value)}%` : ''),
      },
      {
        field: 'otherWarehouse',
        headerName: t('release.col.otherWarehouse'),
        width: 140,
        valueFormatter: (p) => (p.data?.otherWarehouse ? `${p.data.otherWarehouse} (${num(p.data.stockOtherWarehouse, 0)})` : ''),
      },
    ],
    [t, view.show],
  )
  const grid = <DpGrid rows={view.rows} columns={columns} rowId={(l) => `${l.store}|${l.item}`} marker={{ [marker]: '' }} />
  if (!view.show) return grid
  return (
    <div className="flex flex-col gap-1.5" data-dp-typed={marker}>
      <div className="flex flex-wrap items-end gap-3">
        <OrderTypeFilter value={view.filter} onChange={setKept} />
      </div>
      {grid}
    </div>
  )
}
