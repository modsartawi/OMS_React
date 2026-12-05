import { useId, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Trans, useTranslation } from 'react-i18next'
import { apiErrorCode } from '@/core/api'
import ReasonDialog from '@/core/hybris-stock/ReasonDialog'
import { BULK_STORES_MAX, HYBRIS_STOCK_ERRORS as E, type HybrisStockBulkStoresResult, type HybrisStockStoreRow } from '@/core/models/hybris-stock'
import { notify } from '@/core/services/notify'
import Field from '@/core/ui/Field'
import Ltr from '@/core/ui/Ltr'
import Textarea from '@/core/ui/Textarea'
import { formatPair, fsi } from '@/core/util/bidi'
import { formatFigure as figure } from '@/core/util/number-format'
import { replaceByKey } from '@/core/util/replace-by-key'
import { STORES_KEY, historyKey, storesApi } from './api'
import { bulkStoresBlock, parseStoreCodes } from './bulk-stores'

/**
 * Mark a store as a Hybris stock store, or unmark one, with a mandatory reason (spec 3447 stories
 * 1–7; ticket 847). The note says what the write does: marking sends the store a FULL before any
 * delta; unmarking stops the pushes and sends Hybris nothing — taking the store off the website is
 * Hybris's own decision, and Hybris keeps the stock it was last sent.
 *
 * The door answers the row, which is patched into the list in place (no re-read). HYS-00004 / 00005 —
 * the store was marked or unmarked meanwhile, from another screen — and HYS-00002 / 00003 (gone from the
 * master, closed) re-read the list, and Confirm stays off until the dialog is closed. HYS-00001 shows
 * inline under the reason (the area binding).
 */
/** The refusals after which the row on screen is out of date: re-read, and do not let Confirm try again. */
const STALE: string[] = [E.noSuchStore, E.storeClosed, E.alreadyMarked, E.notMarked, E.storeAlreadyDisabled, E.storeNotDisabled]

/**
 * Disable a store, or enable a disabled one, with a mandatory reason (BackOffice 4181). A disabled store is never
 * pushed, special or not; nothing is sent to Hybris, which keeps what it was last sent. Same row patch and stale
 * handling as Mark.
 */
export function DisableDialog({ row, onClose }: { row: HybrisStockStoreRow; onClose: () => void }) {
  const { t } = useTranslation('hybris-stock-stores')
  const qc = useQueryClient()
  const verb = row.disabled ? 'enable' : 'disable'
  const send = useMutation({
    mutationFn: (reason: string) => (row.disabled ? storesApi.enable(row.storeCode, { reason }) : storesApi.disable(row.storeCode, { reason })),
    onSuccess: (next) => {
      qc.setQueriesData<HybrisStockStoreRow[]>({ queryKey: STORES_KEY }, (rows) => replaceByKey(rows, next, 'storeCode'))
      void qc.invalidateQueries({ queryKey: STORES_KEY, predicate: (q) => /flag=|health=/.test(String(q.queryKey[2] ?? '')) })
      void qc.invalidateQueries({ queryKey: historyKey(row.storeCode) })
      notify.success(t(`${verb}.done`), t(`${verb}.doneDetail`, { store: fsi(row.storeCode) }))
      onClose()
    },
    onError: (err) => {
      if (STALE.includes(apiErrorCode(err) ?? '')) void qc.invalidateQueries({ queryKey: STORES_KEY })
    },
  })
  const stale = STALE.includes(apiErrorCode(send.error) ?? '')

  return (
    <ReasonDialog
      open
      title={t(`${verb}.title`)}
      note={
        <Trans
          t={t}
          i18nKey={`${verb}.note`}
          values={{ store: row.storeName ? formatPair(row.storeCode, row.storeName) : row.storeCode }}
          components={{ store: <Ltr /> }}
        />
      }
      busy={send.isPending}
      error={send.error}
      confirmLabel={t(`${verb}.confirm`)}
      confirmDisabled={stale}
      onEdit={() => send.reset()}
      onConfirm={(reason) => send.mutate(reason)}
      onClose={onClose}
    >
      <div data-disable-dialog={verb} />
    </ReasonDialog>
  )
}

/**
 * Enable or disable a BATCH of stores with one reason (BackOffice 4801): the cutover from ERP's own stock feed moves a
 * batch at a time — ERP stops sending the batch's stores, then the team enables them here, each getting a full before
 * its deltas; Disable rolls a batch back. Store codes are pasted (space, comma or line). Each store is changed and
 * audited on its own, so the answer can hold refusals beside the changes: with none the dialog closes; otherwise it
 * stays open and lists them (store, code, the server's sentence) until it is closed or the codes are edited.
 */
export function BulkStoresDialog({ enable, onClose }: { enable: boolean; onClose: () => void }) {
  const { t } = useTranslation('hybris-stock-stores')
  const qc = useQueryClient()
  const textId = useId()
  const verb = enable ? 'enable' : 'disable'
  const [text, setText] = useState('')
  const [answer, setAnswer] = useState<HybrisStockBulkStoresResult | null>(null)
  const codes = parseStoreCodes(text)
  const block = bulkStoresBlock(codes)
  const send = useMutation({
    mutationFn: (reason: string) => storesApi.bulk(enable, { storeCodes: codes, reason }),
    onSuccess: (result) => {
      void qc.invalidateQueries({ queryKey: STORES_KEY })
      for (const code of result.changed) void qc.invalidateQueries({ queryKey: historyKey(code) })
      notify.success(
        t(`bulk.${verb}.done`),
        t(`bulk.${verb}.doneDetail`, { changed: fsi(figure(result.changed.length)), refused: fsi(figure(result.refused.length)) }),
      )
      if (result.refused.length === 0) onClose()
      else setAnswer(result)
    },
  })

  return (
    <ReasonDialog
      open
      title={t(`bulk.${verb}.title`)}
      note={t(`bulk.${verb}.note`)}
      busy={send.isPending}
      error={send.error}
      confirmLabel={t(`bulk.${verb}.confirm`)}
      confirmDisabled={block !== null || answer !== null}
      onEdit={() => send.reset()}
      onConfirm={(reason) => send.mutate(reason)}
      onClose={onClose}
    >
      <div className="flex flex-col gap-3" data-bulk-stores-dialog={verb}>
        <Field
          label={t('bulk.codes')}
          id={textId}
          hint={<Trans t={t} i18nKey="bulk.counted" count={codes.length} values={{ n: figure(codes.length) }} components={{ n: <Ltr /> }} />}
          error={block === 'tooMany' ? t('bulk.tooMany', { max: fsi(figure(BULK_STORES_MAX)) }) : undefined}
        >
          <Textarea
            id={textId}
            rows={4}
            dir="ltr"
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              setAnswer(null)
              send.reset()
            }}
            disabled={send.isPending}
            placeholder={t('bulk.placeholder')}
            data-bulk-stores-text=""
          />
        </Field>
        {answer && (
          <div className="flex flex-col gap-1" role="status" data-bulk-stores-refused="">
            <p className="font-medium">{t('bulk.refusedTitle', { count: answer.refused.length, n: fsi(figure(answer.refused.length)) })}</p>
            <ul className="max-h-40 overflow-y-auto text-sm">
              {answer.refused.map((r) => (
                <li key={r.storeCode}>
                  <Ltr>{r.storeCode}</Ltr> · <Ltr>{r.code}</Ltr> · {r.message}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </ReasonDialog>
  )
}

export function MarkDialog({ row, onClose }: { row: HybrisStockStoreRow; onClose: () => void }) {
  const { t } = useTranslation('hybris-stock-stores')
  const qc = useQueryClient()
  const verb = row.marked ? 'unmark' : 'mark'
  const send = useMutation({
    mutationFn: (reason: string) => (row.marked ? storesApi.unmark(row.storeCode, { reason }) : storesApi.mark(row.storeCode, { reason })),
    onSuccess: (next) => {
      qc.setQueriesData<HybrisStockStoreRow[]>({ queryKey: STORES_KEY }, (rows) => replaceByKey(rows, next, 'storeCode'))
      // A list under the marked filter may no longer hold the row: read those again (the unfiltered list
      // keeps its in-place patch and is not re-read).
      void qc.invalidateQueries({ queryKey: STORES_KEY, predicate: (q) => /flag=|health=/.test(String(q.queryKey[2] ?? '')) })
      void qc.invalidateQueries({ queryKey: historyKey(row.storeCode) })
      notify.success(t(`${verb}.done`), t(`${verb}.doneDetail`, { store: fsi(row.storeCode) }))
      onClose()
    },
    onError: (err) => {
      if (STALE.includes(apiErrorCode(err) ?? '')) void qc.invalidateQueries({ queryKey: STORES_KEY })
    },
  })
  const stale = STALE.includes(apiErrorCode(send.error) ?? '')

  return (
    <ReasonDialog
      open
      title={t(`${verb}.title`)}
      note={
        <Trans
          t={t}
          i18nKey={`${verb}.note`}
          values={{ store: row.storeName ? formatPair(row.storeCode, row.storeName) : row.storeCode }}
          components={{ store: <Ltr /> }}
        />
      }
      busy={send.isPending}
      error={send.error}
      confirmLabel={t(`${verb}.confirm`)}
      confirmDisabled={stale}
      onEdit={() => send.reset()}
      onConfirm={(reason) => send.mutate(reason)}
      onClose={onClose}
    >
      <div data-mark-dialog={verb} />
    </ReasonDialog>
  )
}
