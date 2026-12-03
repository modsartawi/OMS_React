import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Field from '@/core/ui/Field'
import Select from '@/core/ui/Select'
import { formatPair, fsi } from '@/core/util/bidi'
import { localizedName } from '@/core/util/localized-name'
import ActionDialog from './ActionDialog'
import { ORG_DOORS } from './api'
import { findNode } from './board-tree'
import type { DialogCtx } from './dialog-ctx'

/**
 * Seat a person (`Seats`, a vacant seat) or replace the holder (`Seats/Replace`, a filled one) — ticket 1002, opened
 * by dropping a person on a seat slot. When the person holds another seat it falls vacant (the preview's
 * `OrgOldSeatFallsVacant` warning names who acts; the People list's `seatPositionId` warns before it loads).
 */
export default function SeatDialog({ ctx, positionId, personId, onClose }: { ctx: DialogCtx; positionId: string; personId: string | null; onClose: () => void }) {
  const { t, i18n } = useTranslation('hierarchy-board')
  const node = findNode(ctx.roots, positionId)
  const [who, setWho] = useState(personId ?? '')
  if (!node) return null
  const p = node.position
  const replace = !p.vacant && !!p.holder
  const person = ctx.people?.find((x) => x.personId === who)
  const holdsAnother = person?.seatPositionId && person.seatPositionId !== positionId ? person : null
  return (
    <ActionDialog
      hook={replace ? 'replace' : 'seat'}
      title={replace ? t('dialog.seat.titleReplace') : t('dialog.seat.titleSeat')}
      door={replace ? ORG_DOORS.replace : ORG_DOORS.seat}
      defaultDate={ctx.defaultDate}
      today={ctx.today}
      dateLabel={replace ? t('dialog.seat.dateReplace') : undefined}
      body={(dated) => (who ? { personId: who, positionId, ...dated } : null)}
      onClose={onClose}
    >
      <p className="text-sm">
        <span className="text-muted-foreground">{t('dialog.seat.position')}</span> <bdi className="font-semibold">{localizedName(p, i18n.language)}</bdi>
      </p>
      <Field label={t('dialog.seat.person')}>
        <Select value={who} onChange={(e) => setWho(e.target.value)} data-seat-person="">
          <option value="">{t('dialog.seat.pickPerson')}</option>
          {(ctx.people ?? [])
            .filter((x) => !replace || x.personId !== p.holder?.personId)
            .map((x) => (
              <option key={x.personId} value={x.personId}>
                {fsi(formatPair(x.employeeNumber, localizedName(x, i18n.language)))}
              </option>
            ))}
        </Select>
      </Field>
      <p className="text-xs text-muted-foreground" data-seat-now="">
        {replace && p.holder ? (
          <>
            {t('dialog.seat.leaves')} <bdi>{localizedName(p.holder, i18n.language)}</bdi>
          </>
        ) : (
          t('dialog.seat.vacantToday')
        )}
      </p>
      {holdsAnother && (
        <p className="rounded-md border border-attention-border bg-attention-050 px-2 py-1 text-xs text-attention-800" data-seat-holds-another="">
          {t('dialog.seat.holdsAnother')} <bdi>{holdsAnother.seatPositionNameEn}</bdi>
        </p>
      )}
    </ActionDialog>
  )
}
