import { useCallback, useId, useReducer, useState, type Dispatch } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { CheckCircle2, Eraser, Eye, Loader2, Upload } from 'lucide-react'
import { apiErrorCode, apiErrorMessage } from '@/core/api'
import {
  ITEM_BLOCK_INVALID_REASONS,
  ITEM_BLOCK_OUTCOMES,
  WASFATY_ITEM_BLOCK_CAP,
  WASFATY_ITEM_BLOCK_ERRORS,
  WASFATY_ITEM_BLOCKS_KEY,
  type ItemBlockApplyResult,
  type ItemBlockPreview,
} from '@/core/models/wasfaty-item-blocks'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import Textarea from '@/core/ui/Textarea'
import { TD, TH } from '@/core/ui/sheet-table'
import { fsi } from '@/core/util/bidi'
import { formatDateTime } from '@/core/util/date-format'
import { formatFigure } from '@/core/util/number-format'
import { canImportItemBlocks } from '@/core/wasfaty/access'
import { itemBlockImportApi } from './api'
import { canApply, currentPreview, EMPTY_IMPORT, importReducer, readImportFile, rowCount, type ImportAction, type ImportState } from './import-model'

const NS = 'wasfaty-item-block-import'

/**
 * **Item block import** (oms 1067; BackOffice spec 5005, doors 5012 `POST WasfatyWeb/ItemBlocks/Preview|Apply`): upload
 * the tab-separated file, or paste the cells from Excel — `store ⇥ item [⇥ X]`, `X` = unblock. **Preview** shows the
 * block and unblock counts and every invalid row with its reason; **Apply** is enabled only on a clean preview of the text
 * on screen, applies the whole file in one transaction, and shows a result per row. The row cap is stated on the page.
 *
 * The WPF `WasfatyItemBlockImport` screen's grant (`canImportItemBlocks`). The gate hides; the door refuses.
 */
export default function ItemBlockImportPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canImportItemBlocks} ns={NS} title={t('title')} subtitle={t('subtitle')}>
      <ItemBlockImportBody />
    </ScreenGate>
  )
}

function ItemBlockImportBody() {
  const client = useQueryClient()
  const [state, dispatch] = useReducer(importReducer, EMPTY_IMPORT)

  const preview = useMutation({
    mutationFn: (text: string) => itemBlockImportApi.preview(text),
    onSuccess: (answer, text) => dispatch({ type: 'previewed', text, answer }),
  })
  const apply = useMutation({
    mutationFn: (text: string) => itemBlockImportApi.apply(text),
    onSuccess: (result, text) => {
      dispatch({ type: 'applied', text, result })
      // The list reads the blocks afresh next time it is opened.
      void client.invalidateQueries({ queryKey: WASFATY_ITEM_BLOCKS_KEY })
    },
  })

  // A new text forgets the last refusal with the last preview. Review O2: while a preview or an apply is on its way the
  // text takes no edit (the inputs are disabled, and a file read that lands late is dropped here), so a pending apply is
  // never reset and its result never vanishes though the server wrote.
  const busy = preview.isPending || apply.isPending
  const change = useCallback(
    (action: ImportAction) => {
      if (busy) return
      preview.reset()
      apply.reset()
      dispatch(action)
    },
    [busy, preview, apply],
  )

  return (
    <ImportPanel
      state={state}
      dispatch={change}
      onPreview={() => {
        apply.reset()
        preview.mutate(state.text)
      }}
      onApply={() => apply.mutate(state.text)}
      previewing={preview.isPending}
      applying={apply.isPending}
      error={apply.error ?? preview.error ?? null}
    />
  )
}

/** The import's whole panel, drawn from its state (exported for the static-markup tests). */
export function ImportPanel({
  state,
  dispatch,
  onPreview,
  onApply,
  previewing,
  applying,
  error,
}: {
  state: ImportState
  dispatch: Dispatch<ImportAction>
  onPreview: () => void
  onApply: () => void
  previewing: boolean
  applying: boolean
  error: unknown
}) {
  const { t } = useTranslation(NS)
  const answer = currentPreview(state)
  const cap = answer?.cap ?? WASFATY_ITEM_BLOCK_CAP
  const rows = rowCount(state.text)
  const busy = previewing || applying
  const applyOn = canApply(state) && !busy

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3" data-origin={state.origin.kind}>
      <section className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
        <p className="text-xs text-muted-foreground" data-testid="item-block-cap">
          {t('cap', { cap: fsi(formatFigure(cap)) })}
        </p>
        <p className="text-xs text-muted-foreground">{t('format')}</p>
        <FileDrop busy={busy} onText={(name, text) => dispatch({ type: 'file', name, text })} />
        {state.origin.kind === 'file' && (
          <p className="text-xs text-muted-foreground" data-testid="item-block-origin">
            {t('fromFile', { name: fsi(state.origin.name) })}
          </p>
        )}
        <Field label={t('paste.label')} hint={t('paste.hint')}>
          <Textarea
            value={state.text}
            onChange={(e) => dispatch({ type: 'paste', text: e.target.value })}
            disabled={busy}
            rows={8}
            dir="ltr"
            spellCheck={false}
            className="w-full font-mono text-xs"
            data-testid="item-block-text"
          />
        </Field>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground" data-testid="item-block-row-count" data-over-cap={rows > cap ? 'true' : 'false'}>
            {t('rowCount', { count: rows, n: fsi(formatFigure(rows)) })}
            {rows > cap && <span className="ms-2 text-danger-800">{t('overCap', { cap: fsi(formatFigure(cap)) })}</span>}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" onClick={() => dispatch({ type: 'clear' })} disabled={busy || state.text === ''} data-testid="item-block-clear">
              <Eraser className="h-3.5 w-3.5" aria-hidden />
              {t('clear')}
            </Button>
            <Button variant="secondary" onClick={onPreview} disabled={busy || rows === 0} data-testid="item-block-preview">
              {previewing ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Eye className="h-3.5 w-3.5" aria-hidden />}
              {t('preview')}
            </Button>
            <Button variant="primary" onClick={onApply} disabled={!applyOn} data-testid="item-block-apply">
              {applying ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />}
              {t('apply')}
            </Button>
          </div>
        </div>
        {!applyOn && !busy && state.result === null && <p className="text-xs text-muted-foreground">{t('applyHint')}</p>}
      </section>

      {error !== null && error !== undefined && <Refusal error={error} />}
      {state.result !== null ? <ApplyResult result={state.result.answer} /> : answer !== null && <PreviewAnswer preview={answer} />}
    </div>
  )
}

function Refusal({ error }: { error: unknown }) {
  const { t } = useTranslation(NS)
  const code = apiErrorCode(error)
  const known = code === WASFATY_ITEM_BLOCK_ERRORS.invalidRows || code === WASFATY_ITEM_BLOCK_ERRORS.noRows
  return (
    <div data-refusal={known ? code : 'other'}>
      <ErrorBanner title={t('refusal.title')} message={known ? t(`refusal.${code}`) : apiErrorMessage(error, t('refusal.fallback'))} className="p-3" />
    </div>
  )
}

function Count({ label, value, testId }: { label: string; value: number; testId: string }) {
  return (
    <div className="flex flex-col rounded-md border border-border/60 px-3 py-2">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-lg font-semibold tabular-nums" data-testid={testId}>
        {formatFigure(value)}
      </span>
    </div>
  )
}

const reasonKey = (reason: string) => ((ITEM_BLOCK_INVALID_REASONS as readonly string[]).includes(reason) ? `reason.${reason}` : null)
const outcomeKey = (outcome: string) => ((ITEM_BLOCK_OUTCOMES as readonly string[]).includes(outcome) ? `outcome.${outcome}` : null)

function PreviewAnswer({ preview }: { preview: ItemBlockPreview }) {
  const { t } = useTranslation(NS)
  const clean = preview.invalidRows.length === 0
  return (
    <section className="flex min-h-0 flex-col gap-3 rounded-lg border border-border bg-card p-4" data-preview={clean ? 'clean' : 'invalid'}>
      <div className="flex flex-wrap gap-3">
        <Count label={t('summary.block')} value={preview.blockCount} testId="item-block-block-count" />
        <Count label={t('summary.unblock')} value={preview.unblockCount} testId="item-block-unblock-count" />
        <Count label={t('summary.invalid')} value={preview.invalidRows.length} testId="item-block-invalid-count" />
      </div>
      {clean ? (
        <p className="text-sm text-muted-foreground" role="status">
          {preview.rows.length > 0 ? t('summary.clean') : t('summary.nothing')}
        </p>
      ) : (
        <>
          <p className="text-sm text-danger-800" role="alert">
            {t('summary.fix')}
          </p>
          <div className="max-h-96 overflow-auto rounded-md border border-border/60">
            <table className="w-full text-xs" data-testid="item-block-invalid-rows">
              <thead className="sticky top-0 bg-muted">
                <tr>
                  <th className={TH}>{t('col.line')}</th>
                  <th className={TH}>{t('col.storeCode')}</th>
                  <th className={TH}>{t('col.itemNumber')}</th>
                  <th className={TH}>{t('col.reason')}</th>
                  <th className={TH}>{t('col.text')}</th>
                </tr>
              </thead>
              <tbody>
                {preview.invalidRows.map((row) => {
                  const key = reasonKey(row.reason)
                  return (
                    <tr key={row.line} className="border-t border-border/60" data-invalid-line={row.line}>
                      <td className={TD}>
                        <Ltr>{formatFigure(row.line)}</Ltr>
                      </td>
                      <td className={`${TD} font-mono`}>
                        <Ltr>{row.storeCode}</Ltr>
                      </td>
                      <td className={`${TD} font-mono`}>
                        <Ltr>{row.itemNumber}</Ltr>
                      </td>
                      <td className={TD} data-reason={row.reason}>
                        {key !== null ? t(key, { cap: fsi(formatFigure(preview.cap)) }) : <Ltr>{row.reason}</Ltr>}
                      </td>
                      <td className={`${TD} font-mono whitespace-pre`}>
                        <Ltr>{row.text}</Ltr>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}

function ApplyResult({ result }: { result: ItemBlockApplyResult }) {
  const { t } = useTranslation(NS)
  return (
    <section className="flex min-h-0 flex-col gap-3 rounded-lg border border-border bg-card p-4" data-testid="item-block-result">
      <p className="flex items-center gap-1.5 text-sm" role="status">
        <CheckCircle2 className="h-4 w-4 text-success-800" aria-hidden />
        {t('result.done', { block: fsi(formatFigure(result.blockCount)), unblock: fsi(formatFigure(result.unblockCount)) })}
        {result.blockedTime && <span className="text-muted-foreground">{t('result.at', { at: fsi(formatDateTime(result.blockedTime)) })}</span>}
      </p>
      <div className="max-h-[28rem] overflow-auto rounded-md border border-border/60">
        <table className="w-full text-xs">
          <thead className="sticky top-0 bg-muted">
            <tr>
              <th className={TH}>{t('col.line')}</th>
              <th className={TH}>{t('col.storeCode')}</th>
              <th className={TH}>{t('col.itemNumber')}</th>
              <th className={TH}>{t('col.action')}</th>
              <th className={TH}>{t('col.outcome')}</th>
            </tr>
          </thead>
          <tbody>
            {result.rows.map((row) => {
              const key = outcomeKey(row.outcome)
              return (
                <tr key={row.line} className="border-t border-border/60" data-result-line={row.line}>
                  <td className={TD}>
                    <Ltr>{formatFigure(row.line)}</Ltr>
                  </td>
                  <td className={`${TD} font-mono`}>
                    <Ltr>{row.storeCode}</Ltr>
                  </td>
                  <td className={`${TD} font-mono`}>
                    <Ltr>{row.itemNumber}</Ltr>
                  </td>
                  <td className={TD}>{t(`action.${row.action}`)}</td>
                  <td className={TD} data-outcome={row.outcome}>
                    {key !== null ? t(key) : <Ltr>{row.outcome}</Ltr>}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

/** The file drop: a dashed zone taking a dropped file, or the native picker behind its link. The file's text fills the box. */
function FileDrop({ busy, onText }: { busy: boolean; onText: (name: string, text: string) => void }) {
  const { t } = useTranslation(NS)
  const inputId = useId()
  const [over, setOver] = useState(false)
  const [unreadable, setUnreadable] = useState(false)
  const take = (file: File) => {
    setUnreadable(false)
    readImportFile(file)
      .then((text) => onText(file.name, text))
      .catch((err: unknown) => {
        console.error('item block file unreadable', err)
        setUnreadable(true)
      })
  }
  return (
    <div
      className={`flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-4 text-sm ${over ? 'border-primary bg-primary-050' : 'border-border bg-muted/30'}`}
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        const file = e.dataTransfer.files?.[0]
        if (file && !busy) take(file)
      }}
      data-testid="item-block-drop"
    >
      <Upload className="size-5 text-muted-foreground" aria-hidden />
      <p className="text-muted-foreground">
        {t('drop.zone')}{' '}
        <label htmlFor={inputId} className="cursor-pointer font-medium text-primary hover:underline">
          {t('drop.pick')}
        </label>
      </p>
      <input
        id={inputId}
        type="file"
        accept=".txt,.tsv,.tab,text/plain,text/tab-separated-values"
        className="sr-only"
        aria-label={t('drop.file')}
        disabled={busy}
        data-testid="item-block-file"
        onChange={(e) => {
          const file = e.target.files?.[0]
          // Cleared at once, so choosing the same file again (after fixing it) fires a change.
          e.target.value = ''
          if (file) take(file)
        }}
      />
      {unreadable && (
        <p role="alert" className="text-xs text-danger-800">
          {t('drop.unreadable')}
        </p>
      )}
    </div>
  )
}
