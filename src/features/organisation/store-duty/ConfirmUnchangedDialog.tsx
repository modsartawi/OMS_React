import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Ltr from '@/core/ui/Ltr'
import Modal from '@/core/ui/Modal'
import Textarea from '@/core/ui/Textarea'
import { TD, TH } from '@/core/ui/sheet-table'
import { fsi } from '@/core/util/bidi'
import { STORE_DUTY_KEY } from './api'
import { useRefusalText } from './ProposalBits'
import { DUTY_PROPOSALS_KEY, storeDutyProposalsApi } from './proposals-api'
import type { DutyMissingStore } from './wire'

/**
 * "Confirm last year's hours unchanged" for the ticked stores (oms 1004, `POST StoreDutyWeb/Proposals/ConfirmUnchanged`):
 * one period proposal per store and part, through the approval chain.
 */
export default function ConfirmUnchangedDialog({ periodId, rows, onClose }: { periodId: string; rows: DutyMissingStore[]; onClose: () => void }) {
  const { t } = useTranslation('store-duty')
  const client = useQueryClient()
  const refusalText = useRefusalText()
  const [note, setNote] = useState('')
  const send = useMutation({
    mutationFn: () =>
      storeDutyProposalsApi.confirmUnchanged({ periodId, storeCodes: rows.map((r) => r.storeCode), ...(note.trim() ? { note: note.trim() } : {}) }),
    onSuccess: (result) => {
      toast.success(t('missing.confirmDialog.done', { count: fsi(result.proposals.length) }))
      void client.invalidateQueries({ queryKey: DUTY_PROPOSALS_KEY })
      // A proposal with no step to climb applies at once.
      void client.invalidateQueries({ queryKey: STORE_DUTY_KEY })
      onClose()
    },
  })
  return (
    <Modal
      open
      title={t('missing.confirmDialog.title')}
      onClose={() => !send.isPending && onClose()}
      dismissable={!send.isPending}
      footer={
        <>
          <Button variant="outlined" onClick={onClose} disabled={send.isPending}>
            {t('missing.confirmDialog.cancel')}
          </Button>
          <Button variant="primary" disabled={send.isPending || rows.length === 0} onClick={() => send.mutate()} data-confirm-send="">
            {t('missing.confirmDialog.send')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3 text-xs" data-confirm-dialog={periodId}>
        <p>{t('missing.confirmDialog.intro')}</p>
        <table className="w-full">
          <thead>
            <tr>
              <th className={TH}>{t('missing.col.store')}</th>
              <th className={TH}>{t('missing.confirmDialog.parts')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.storeCode} className="border-t border-border">
                <td className={TD}>
                  <span className="font-mono"><Ltr>{r.storeCode}</Ltr></span>
                </td>
                <td className={TD}>
                  <Ltr>{r.draft?.parts.length ?? 0}</Ltr>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Field label={t('missing.confirmDialog.note')}>
          <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        {send.isError && <ErrorBanner message={refusalText(send.error)} className="p-2" />}
      </div>
    </Modal>
  )
}
