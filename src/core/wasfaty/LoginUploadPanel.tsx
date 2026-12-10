import { useCallback, useId, useReducer, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { CheckCircle2, Download, Eye, FileSpreadsheet, Loader2, X } from 'lucide-react'
import { apiErrorCode, apiErrorMessage } from '@/core/api'
import {
  WASFATY_UPLOAD_CALL_ERRORS,
  WASFATY_UPLOAD_OUTCOMES,
  WASFATY_UPLOAD_ROW_ERRORS,
  type WasfatyUploadOutcome,
  type WasfatyUploadResult,
  type WasfatyUploadRow,
} from '@/core/models/wasfaty-login'
import { notify } from '@/core/services/notify'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import StatusBadge from '@/core/ui/StatusBadge'
import type { Severity } from '@/core/ui/severity'
import { TD, TH } from '@/core/ui/sheet-table'
import { fsi } from '@/core/util/bidi'
import { saveBlob } from '@/core/util/download-file'
import { formatFigure } from '@/core/util/number-format'
import {
  applyCount,
  applyRequest,
  canApplyUpload,
  downloadRefusedRows,
  earlierRow,
  EMPTY_UPLOAD,
  refusedRowsSheet,
  uploadReducer,
  type UploadColumn,
  type UploadState,
} from './login-upload'
import { forgetLogins, type LoginCacheKeys } from './login-deleted'
import type { LoginExportFile } from './use-login-export'

/** One page's upload doors (BackOffice 5064). */
export interface LoginUploadDoor {
  preview: (file: File) => Promise<WasfatyUploadResult>
  apply: (file: File, sha256: string) => Promise<WasfatyUploadResult>
  template: () => Promise<LoginExportFile>
}

const SEV: Record<WasfatyUploadOutcome, Severity> = { new: 'go', update: 'warn', unchanged: 'mute', refused: 'bad' }

/**
 * A refused row's reason in the page's words (`upload.reason.<code>`), or the server's when the code is unknown — or is
 * one the page's own door never sends, so its locale does not word it (review of spec 5059).
 */
function reasonText(t: TFunction, row: WasfatyUploadRow, isolate: boolean): string {
  if (!(WASFATY_UPLOAD_ROW_ERRORS as readonly string[]).includes(row.errorCode)) return row.message
  const earlier = earlierRow(row.message)
  return t(`upload.reason.${row.errorCode}`, { row: isolate ? fsi(earlier) : earlier, defaultValue: row.message })
}

/**
 * Oms 1086 — the Upload of a Wasfaty login list: holds the picked file (in memory only), runs Preview and Apply against
 * the page's doors, downloads the template and the refused rows, and after an apply asks the list again AND forgets every
 * cached login (review of spec 5059: a form seeded from a stale read would save the old values back over the upload).
 */
export function LoginUpload({
  ns,
  testId,
  door,
  columns,
  cacheKeys,
  refusedFileBase,
  onClose,
}: {
  ns: string
  testId: string
  door: LoginUploadDoor
  columns: readonly UploadColumn[]
  cacheKeys: LoginCacheKeys
  refusedFileBase: string
  onClose: () => void
}) {
  const { t } = useTranslation(ns)
  const client = useQueryClient()
  const [state, dispatch] = useReducer(uploadReducer, EMPTY_UPLOAD)
  const [templating, setTemplating] = useState(false)

  const preview = useMutation({
    mutationFn: (file: File) => door.preview(file),
    onSuccess: (answer, file) => dispatch({ type: 'previewed', file, answer }),
  })
  const apply = useMutation({
    mutationFn: (req: { file: File; sha256: string }) => door.apply(req.file, req.sha256),
    onSuccess: (result, req) => {
      dispatch({ type: 'applied', file: req.file, result })
      forgetLogins(client, cacheKeys)
    },
  })
  const busy = preview.isPending || apply.isPending

  const onPick = useCallback(
    (file: File | null) => {
      if (busy) return
      preview.reset()
      apply.reset()
      dispatch({ type: 'pick', file })
    },
    [busy, preview, apply],
  )

  const onTemplate = () => {
    setTemplating(true)
    door
      .template()
      .then((file) => saveBlob(file.fileName, file.blob))
      .catch((error: unknown) => notify.error(t('upload.templateFailed'), apiErrorMessage(error, t('upload.refusal.fallback'))))
      .finally(() => setTemplating(false))
  }

  const onDownloadRefused = () => {
    const answer = state.result ?? state.preview
    if (!answer) return
    const sheet = refusedRowsSheet(answer, columns, (k) => t(`upload.col.${k}`), (row) => reasonText(t, row, false))
    downloadRefusedRows(sheet, t('upload.sheetName'), refusedFileBase).catch((error: unknown) =>
      notify.error(t('upload.refusedFailed'), apiErrorMessage(error, t('upload.refusal.fallback'))),
    )
  }

  return (
    <LoginUploadPanel
      ns={ns}
      testId={testId}
      state={state}
      onPick={onPick}
      onPreview={() => {
        if (!state.file) return
        apply.reset()
        preview.mutate(state.file)
      }}
      onApply={() => {
        const req = applyRequest(state)
        if (req) apply.mutate(req)
      }}
      onTemplate={onTemplate}
      onDownloadRefused={onDownloadRefused}
      onClose={onClose}
      previewing={preview.isPending}
      applying={apply.isPending}
      templating={templating}
      error={apply.error ?? preview.error ?? null}
    />
  )
}

/** The upload panel, drawn from its state (exported for the static-markup tests). Copy is `ns`'s `upload.*`. */
export default function LoginUploadPanel({
  ns,
  testId,
  state,
  onPick,
  onPreview,
  onApply,
  onTemplate,
  onDownloadRefused,
  onClose,
  previewing,
  applying,
  templating,
  error,
}: {
  ns: string
  testId: string
  state: UploadState
  onPick: (file: File | null) => void
  onPreview: () => void
  onApply: () => void
  onTemplate: () => void
  onDownloadRefused: () => void
  onClose: () => void
  previewing: boolean
  applying: boolean
  templating: boolean
  error: unknown
}) {
  const { t } = useTranslation(ns)
  const inputId = useId()
  const busy = previewing || applying
  const applyOn = canApplyUpload(state) && !busy
  const answer = state.result ?? state.preview
  const n = state.preview ? applyCount(state.preview) : 0

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4" data-testid={testId}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">{t('upload.title')}</h2>
        <Button variant="ghost" onClick={onClose} disabled={busy} data-testid={`${testId}-close`}>
          <X className="h-3.5 w-3.5" aria-hidden />
          {t('upload.close')}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">{t('upload.explain')}</p>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={onTemplate} disabled={templating} data-testid={`${testId}-template`}>
          {templating ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Download className="h-3.5 w-3.5" aria-hidden />}
          {t('upload.template')}
        </Button>
        <label htmlFor={inputId} className="text-xs text-muted-foreground">
          {t('upload.file')}
        </label>
        <input
          id={inputId}
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          disabled={busy}
          className="text-xs"
          data-testid={`${testId}-file`}
          onChange={(e) => {
            const file = e.target.files?.[0] ?? null
            // Cleared at once, so picking the same file again (after fixing it) fires a change.
            e.target.value = ''
            onPick(file)
          }}
        />
        {state.file && (
          <span className="text-xs text-muted-foreground" data-testid={`${testId}-chosen`}>
            {t('upload.chosen', { name: fsi(state.file.name) })}
          </span>
        )}
        <Button variant="secondary" onClick={onPreview} disabled={busy || state.file === null} data-testid={`${testId}-preview`}>
          {previewing ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Eye className="h-3.5 w-3.5" aria-hidden />}
          {t('upload.preview')}
        </Button>
        <Button variant="primary" onClick={onApply} disabled={!applyOn} data-testid={`${testId}-apply`}>
          {applying ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />}
          {t('upload.apply', { count: n, n: fsi(formatFigure(n)) })}
        </Button>
      </div>
      {state.preview !== null && state.result === null && n === 0 && <p className="text-xs text-muted-foreground">{t('upload.nothingToApply')}</p>}

      {error !== null && error !== undefined && <UploadRefusal ns={ns} error={error} />}
      {answer !== null && (
        <UploadAnswer ns={ns} testId={testId} answer={answer} applied={state.result !== null} onDownloadRefused={onDownloadRefused} />
      )}
    </section>
  )
}

function UploadRefusal({ ns, error }: { ns: string; error: unknown }) {
  const { t } = useTranslation(ns)
  const code = apiErrorCode(error)
  const known = code !== null && (WASFATY_UPLOAD_CALL_ERRORS as readonly string[]).includes(code)
  return (
    <div data-refusal={known ? code : 'other'}>
      <ErrorBanner
        title={t('upload.refusal.title')}
        message={known ? t(`upload.refusal.${code}`) : apiErrorMessage(error, t('upload.refusal.fallback'))}
        className="p-3"
      >
        {/* "The file cannot be read: <why>" — the why is the server's. */}
        {known && code === 'WFL-00011' && <p className="text-xs">{apiErrorMessage(error, '')}</p>}
      </ErrorBanner>
    </div>
  )
}

function UploadAnswer({
  ns,
  testId,
  answer,
  applied,
  onDownloadRefused,
}: {
  ns: string
  testId: string
  answer: WasfatyUploadResult
  applied: boolean
  onDownloadRefused: () => void
}) {
  const { t } = useTranslation(ns)
  return (
    <div className="flex min-h-0 flex-col gap-3" data-upload-answer={applied ? 'applied' : 'preview'}>
      {applied && (
        <p className="flex items-center gap-1.5 text-sm" role="status">
          <CheckCircle2 className="h-4 w-4 text-success-800" aria-hidden />
          {t('upload.done')}
        </p>
      )}
      <div className="flex flex-wrap items-end gap-3">
        {WASFATY_UPLOAD_OUTCOMES.map((o) => (
          <div key={o} className="flex flex-col rounded-md border border-border/60 px-3 py-2">
            <span className="text-xs text-muted-foreground">{t(`upload.outcome.${o}`)}</span>
            <span className="text-lg font-semibold tabular-nums" data-testid={`${testId}-count-${o}`}>
              <Ltr>{formatFigure(answer.counts[o])}</Ltr>
            </span>
          </div>
        ))}
        {answer.counts.refused > 0 && (
          <Button variant="secondary" onClick={onDownloadRefused} data-testid={`${testId}-refused`}>
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden />
            {t('upload.refusedDownload')}
          </Button>
        )}
      </div>
      <div className="max-h-[28rem] overflow-auto rounded-md border border-border/60">
        <table className="w-full text-xs" data-testid={`${testId}-rows`}>
          <thead className="sticky top-0 bg-muted">
            <tr>
              <th className={TH}>{t('upload.col.row')}</th>
              <th className={TH}>{t('upload.col.code')}</th>
              <th className={TH}>{t('upload.col.outcome')}</th>
              <th className={TH}>{t('upload.col.reason')}</th>
              <th className={TH}>{t('upload.col.password')}</th>
            </tr>
          </thead>
          <tbody>
            {answer.rows.map((row) => (
              <tr key={row.row} className="border-t border-border/60" data-upload-row={row.row}>
                <td className={TD}>
                  <Ltr>{formatFigure(row.row)}</Ltr>
                </td>
                <td className={`${TD} font-mono`}>
                  <Ltr>{row.code}</Ltr>
                </td>
                <td className={TD} data-outcome={row.outcome || 'other'}>
                  {row.outcome !== '' ? <StatusBadge sev={SEV[row.outcome]}>{t(`upload.outcome.${row.outcome}`)}</StatusBadge> : null}
                </td>
                <td className={`${TD} whitespace-normal`} data-reason={row.errorCode || undefined}>
                  {row.errorCode !== '' && <bdi>{reasonText(t, row, true)}</bdi>}
                </td>
                <td className={TD} data-password={row.password || undefined}>
                  {row.password !== '' && t(`upload.password.${row.password}`)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
