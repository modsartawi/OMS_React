import { useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Camera } from 'lucide-react'
import { wordingOf } from '@/core/field-visits/lang'
import { PHOTO_ACCEPT, preparePhoto } from '@/core/field-visits/photo'
import { fvStoreHref } from '@/core/field-visits/routes'
import type { FvOpenPoint } from '@/core/models/field-visits'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import Ltr from '@/core/ui/Ltr'
import StatusBadge from '@/core/ui/StatusBadge'
import Textarea from '@/core/ui/Textarea'
import { fsi } from '@/core/util/bidi'
import { mintRequestId } from '@/core/util/request-id'
import { deskApi } from './api'
import { Day, Failed, PhotoLink, StoreDoneBadge, useDesk } from './parts'

/** The store's note's width on the server (`FvOpenPoint.Widths.Note`). */
export const DONE_NOTE_MAX = 400

/**
 * Open points as cards (oms 1062, BackOffice 4970): the item's wording, how long it has been open and how many visits it
 * survived, the last finding, and the store's "done" with its note and photo. On the store's page each open point takes
 * the store's "done" (a note, a photo, or both); only a visit closes it. Cards, not a wide table: they wrap at 1024 px.
 */
export function OpenPointList({ points, withStore, canMarkDone, onDone }: { points: FvOpenPoint[]; withStore: boolean; canMarkDone: boolean; onDone?: () => void }) {
  const { t } = useDesk()
  if (points.length === 0)
    return (
      <p className="text-sm text-muted-foreground" data-fv-no-points="">
        {t('points.none')}
      </p>
    )
  return (
    <ul className="grid min-w-0 gap-2 md:grid-cols-2" data-fv-points="">
      {points.map((p) => (
        <PointCard key={p.pointId} point={p} withStore={withStore} canMarkDone={canMarkDone} onDone={onDone} />
      ))}
    </ul>
  )
}

function PointCard({ point, withStore, canMarkDone, onDone }: { point: FvOpenPoint; withStore: boolean; canMarkDone: boolean; onDone?: () => void }) {
  const { t, lang } = useDesk()
  const [marking, setMarking] = useState(false)
  const open = point.state === 'Open'
  const wording = wordingOf(point, lang)
  return (
    <li className="flex min-w-0 flex-col gap-1.5 rounded-md border border-border p-2 text-sm" data-fv-point={point.pointId}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <bdi className="min-w-0 flex-1 font-medium">{wording || point.itemKey}</bdi>
        <span className="flex flex-wrap gap-1">
          {!open && <StatusBadge sev="ok">{t('points.closed')}</StatusBadge>}
          {point.storeDone && <StoreDoneBadge />}
        </span>
      </div>
      <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
        {withStore && (
          <Link to={fvStoreHref(point.store, lang)} className="font-mono text-primary hover:underline">
            <Ltr>{point.store}</Ltr>
          </Link>
        )}
        {withStore && point.areaName && <bdi>{point.areaName}</bdi>}
        <span data-fv-point-age={point.ageDays}>{t('points.age', { days: fsi(String(point.ageDays)) })}</span>
        <span>{t('points.survived', { n: fsi(String(point.visitsSurvived)) })}</span>
        <span className="inline-flex gap-1">
          <span>{t('points.opened')}</span>
          <Day value={point.openedTime} />
        </span>
      </span>
      {point.lastFinding && (
        <p className="text-xs">
          <span className="text-muted-foreground">{t('points.lastFinding')}</span> <bdi>{point.lastFinding}</bdi>
        </p>
      )}
      {point.storeDone && (
        <p className="flex flex-wrap items-center gap-x-2 text-xs" data-fv-point-done="">
          <span className="text-muted-foreground">{t('points.storeNote')}</span>
          {point.storeDoneNote && <bdi>{point.storeDoneNote}</bdi>}
          <Day value={point.storeDoneTime} />
          {point.donePhotoId && <PhotoLink attachmentId={point.donePhotoId} label={t('points.donePhoto')} />}
        </p>
      )}
      {open && canMarkDone && !marking && (
        <div>
          <Button variant="secondary" onClick={() => setMarking(true)} data-fv-point-mark={point.pointId}>
            {point.storeDone ? t('points.markAgain') : t('points.mark')}
          </Button>
        </div>
      )}
      {open && canMarkDone && marking && <DoneForm point={point} onClose={() => setMarking(false)} onDone={onDone} />}
    </li>
  )
}

function DoneForm({ point, onClose, onDone }: { point: FvOpenPoint; onClose: () => void; onDone?: () => void }) {
  const { t } = useDesk()
  const queryClient = useQueryClient()
  const input = useRef<HTMLInputElement>(null)
  const [note, setNote] = useState(point.storeDoneNote ?? '')
  const [photo, setPhoto] = useState<File | null>(null)
  const [refusal, setRefusal] = useState('')
  const done = useMutation({
    mutationFn: async () => {
      let photoId = ''
      if (photo) {
        // Resized before upload, as the visit's photos are (`@/core/field-visits/photo`).
        const prepared = await preparePhoto(photo)
        if (!prepared.ok) throw new PhotoRefused(prepared.refusal)
        photoId = (await deskApi.pointPhoto(point.pointId, { file: prepared.blob, fileName: prepared.fileName, clientRequestId: mintRequestId() })).attachmentId
      }
      return deskApi.pointDone(point.pointId, note.trim(), photoId)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['field-visits'] })
      onDone?.()
      onClose()
    },
    onError: (err) => setRefusal(err instanceof PhotoRefused ? t(`photo.refused.${err.refusal}`) : ''),
  })
  const ok = note.trim() !== '' || photo !== null
  return (
    <div className="flex flex-col gap-2 rounded-md border border-border p-2" data-fv-done-form={point.pointId}>
      <Field label={t('points.doneNote')} hint={t('points.doneHint')}>
        <Textarea rows={2} maxLength={DONE_NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} className="w-full" />
      </Field>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={() => input.current?.click()}>
          <Camera className="h-3.5 w-3.5" aria-hidden />
          {photo ? t('points.photoChange') : t('photo.add')}
        </Button>
        {photo && (
          <bdi className="max-w-64 truncate text-xs" title={fsi(photo.name)}>
            {photo.name}
          </bdi>
        )}
        <input
          ref={input}
          type="file"
          accept={PHOTO_ACCEPT}
          className="hidden"
          onChange={(e) => {
            setPhoto(e.target.files?.[0] ?? null)
            e.target.value = ''
          }}
        />
      </div>
      {refusal && <p className="text-xs text-danger-800">{refusal}</p>}
      {done.isError && !refusal && <Failed error={done.error} title={t('points.doneFailed')} />}
      <div className="flex flex-wrap gap-2">
        <Button variant="text" onClick={onClose}>
          {t('points.cancel')}
        </Button>
        <Button disabled={!ok || done.isPending} onClick={() => done.mutate()} data-fv-done-save={point.pointId}>
          {t('points.doneSave')}
        </Button>
      </div>
    </div>
  )
}

class PhotoRefused extends Error {
  constructor(readonly refusal: 'type' | 'unreadable') {
    super(refusal)
  }
}
