import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Modal from '@/core/ui/Modal'
import Textarea from '@/core/ui/Textarea'
import { STORE_DUTY_KEY, storeDutyApi } from './api'
import { endRosterBody } from './direct-write'
import { KindPill, RosterDates } from './RostersTable'
import type { StoreRefusal } from './store-refusal'
import { storeRefusal } from './store-refusal'
import type { DutyRosterRow } from './wire'

/** A refused write or end: this side's words for a known code, else the server's own text, else the fallback. */
export function RefusalLine({ refusal }: { refusal: StoreRefusal }) {
  const { t } = useTranslation('store-duty')
  const text =
    refusal.kind === 'notGranted'
      ? t('store.refusal.notGranted')
      : refusal.kind === 'refused' && refusal.labelKey
        ? t(refusal.labelKey)
        : refusal.message || t('store.refusal.fallback')
  return (
    <p role="alert" className="rounded-md border border-danger-border bg-danger-050 p-2 text-xs text-danger-800" data-refusal={refusal.kind === 'refused' ? refusal.code : refusal.kind}>
      <bdi>{text}</bdi>
    </p>
  )
}

/**
 * "End…" (oms 1003, duty administrator only, `POST StoreDutyWeb/Rosters/Direct/End`): a last day (blank = yesterday)
 * and a required note. A normal roster cannot be ended — the server answers `DutyNormalWouldLeaveNone`; write the
 * new normal roster instead.
 */
export default function EndRosterDialog({ storeCode, roster, onClose }: { storeCode: string; roster: DutyRosterRow; onClose: () => void }) {
  const { t } = useTranslation('store-duty')
  const client = useQueryClient()
  const [lastDay, setLastDay] = useState('')
  const [note, setNote] = useState('')
  const send = useMutation({
    mutationFn: () => storeDutyApi.endDirect(endRosterBody(roster.rosterId, lastDay, note)),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: [...STORE_DUTY_KEY, storeCode] })
      toast.success(t('store.end.done'))
      onClose()
    },
  })
  return (
    <Modal
      open
      onClose={onClose}
      title={t('store.end.title')}
      dismissable={!send.isPending}
      footer={
        <>
          <Button variant="text" onClick={onClose} disabled={send.isPending}>
            {t('store.write.cancel')}
          </Button>
          <Button variant="danger" onClick={() => send.mutate()} disabled={note.trim() === '' || send.isPending} data-end-confirm="">
            {t('store.end.confirm')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3" data-end-roster={roster.rosterId}>
        <p className="flex flex-wrap items-center gap-2 text-xs">
          <KindPill kindCode={roster.kindCode} />
          <RosterDates fromDate={roster.fromDate} toDate={roster.toDate} openEnd={roster.openEnd} />
        </p>
        {roster.kindCode === 'NORMAL' && <p className="text-xs text-attention-800">{t('store.end.normalHint')}</p>}
        <Field label={t('store.end.lastDay')} hint={t('store.end.lastDayHint')} className="w-44">
          <Input type="date" dir="ltr" value={lastDay} onChange={(e) => setLastDay(e.target.value)} />
        </Field>
        <Field label={t('store.write.note')}>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} data-end-note="" />
        </Field>
        {note.trim() === '' && <p className="text-xs text-muted-foreground">{t('store.write.problem.noteRequired')}</p>}
        {send.isError && <RefusalLine refusal={storeRefusal(send.error)} />}
      </div>
    </Modal>
  )
}
