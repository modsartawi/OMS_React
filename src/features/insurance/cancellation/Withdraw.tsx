import { useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Undo2 } from 'lucide-react'
import { notify } from '@/core/services/notify'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import Textarea from '@/core/ui/Textarea'
import { IC_KEY, IC_KEYS, icApi } from './api'
import { Refusal, useIc } from './parts'
import { NOTE_MAX, noteBlock } from './rules'

/** Withdraw a waiting request (a mistake): an optional note, confirmed in two steps. On the store's list and on one request's page. */
export function Withdraw({ requestId }: { requestId: string }) {
  const { t } = useIc()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const sending = useRef(false)
  const block = noteBlock(note)
  const send = useMutation({
    mutationFn: () => icApi.withdraw(requestId, note.trim()),
    onSettled: () => {
      sending.current = false
    },
    onSuccess: (next) => {
      notify.success(t('withdraw.done'))
      setOpen(false)
      queryClient.setQueryData(IC_KEYS.one(next.requestId), next)
      void queryClient.invalidateQueries({ queryKey: [...IC_KEY, 'list'] })
      void queryClient.invalidateQueries({ queryKey: [...IC_KEY, 'invoices'] })
    },
  })
  if (!open)
    return (
      <div className="flex flex-wrap justify-end">
        <Button variant="danger-outlined" onClick={() => setOpen(true)} data-ic-withdraw={requestId}>
          <Undo2 className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden />
          {t('withdraw.open')}
        </Button>
      </div>
    )
  return (
    <div className="flex min-w-0 flex-col gap-2 border-t border-border/60 pt-2" data-ic-withdraw-form={requestId}>
      <Field label={t('withdraw.note')} className="min-w-0">
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={NOTE_MAX} dir="auto" className="w-full" />
      </Field>
      {send.isError && <Refusal error={send.error} titleKey="withdraw.refusedTitle" />}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {block && (
          <span className="text-xs text-muted-foreground" data-ic-block={block}>
            {t(`block.${block}`)}
          </span>
        )}
        <Button variant="secondary" onClick={() => setOpen(false)}>
          {t('withdraw.keep')}
        </Button>
        <Button
          variant="danger"
          disabled={block !== null || send.isPending}
          onClick={() => {
            if (sending.current || block) return
            sending.current = true
            send.mutate()
          }}
          data-ic-withdraw-send={requestId}
        >
          {t('withdraw.send')}
        </Button>
      </div>
    </div>
  )
}
