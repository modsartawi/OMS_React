import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Modal from '@/core/ui/Modal'
import Textarea from '@/core/ui/Textarea'
import { useRefusalText } from './ProposalBits'
import { proposalRefusal } from './proposal-refusals'
import { DUTY_PROPOSALS_KEY, storeDutyProposalsApi } from './proposals-api'
import { rejectBody, rejectCheck } from './reject'

/** Reject a proposal (oms 1004): the reason is required and the proposer sees it (`./reject`). */
export default function RejectDialog({ proposalId, onClose }: { proposalId: string; onClose: () => void }) {
  const { t } = useTranslation('store-duty')
  const client = useQueryClient()
  const refusalText = useRefusalText()
  const [note, setNote] = useState('')
  const [touched, setTouched] = useState(false)
  const check = rejectCheck(note)
  const send = useMutation({
    mutationFn: () => storeDutyProposalsApi.reject(rejectBody(proposalId, note)),
    onSuccess: () => {
      toast.success(t('awaiting.rejected'))
      void client.invalidateQueries({ queryKey: DUTY_PROPOSALS_KEY })
      onClose()
    },
    onError: (err) => {
      if (proposalRefusal(err).stale) void client.invalidateQueries({ queryKey: DUTY_PROPOSALS_KEY })
    },
  })
  return (
    <Modal
      open
      title={t('awaiting.rejectDialog.title')}
      onClose={() => !send.isPending && onClose()}
      dismissable={!send.isPending}
      footer={
        <>
          <Button variant="outlined" onClick={onClose} disabled={send.isPending}>
            {t('awaiting.rejectDialog.cancel')}
          </Button>
          <Button variant="danger" disabled={!check.ready || send.isPending} onClick={() => send.mutate()} data-reject-send="">
            {t('awaiting.rejectDialog.confirm')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3" data-reject-dialog={proposalId}>
        <Field
          label={t('awaiting.rejectDialog.note')}
          hint={t('awaiting.rejectDialog.hint')}
          error={touched && check.problem === 'required' ? t('awaiting.rejectDialog.required') : undefined}
        >
          <Textarea
            rows={3}
            value={note}
            onChange={(e) => {
              setNote(e.target.value)
              setTouched(true)
            }}
            onBlur={() => setTouched(true)}
            data-reject-note=""
          />
        </Field>
        {send.isError && <ErrorBanner message={refusalText(send.error)} className="p-2" />}
      </div>
    </Modal>
  )
}
