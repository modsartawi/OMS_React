import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Select from '@/core/ui/Select'
import { fsi } from '@/core/util/bidi'
import { localizedName } from '@/core/util/localized-name'
import ActionDialog from './ActionDialog'
import { ORG_DOORS } from './api'
import { flatten } from './board-tree'
import type { DialogCtx } from './dialog-ctx'
import type { OrgLinePosition } from './wire'

/** Store codes typed into one box: split on spaces and commas, trimmed, no doubles. Pure. */
export const parseCodes = (text: string) => [...new Set(text.split(/[\s,]+/).map((c) => c.trim().toUpperCase()).filter(Boolean))]

/**
 * Attach an OPX / Pro position to Operations positions or named stores (`OrganisationWeb/Attachments`, ticket 1002):
 * the line position then reaches every store under what it is attached to.
 */
export default function AttachDialog({ ctx, line, onClose }: { ctx: DialogCtx; line: OrgLinePosition; onClose: () => void }) {
  const { t, i18n } = useTranslation('hierarchy-board')
  const [ops, setOps] = useState<string[]>([])
  const [codes, setCodes] = useState('')
  const storeCodes = parseCodes(codes)
  return (
    <ActionDialog
      hook="attach"
      title={t('dialog.attach.title')}
      door={ORG_DOORS.attach}
      defaultDate={ctx.defaultDate}
      today={ctx.today}
      body={(dated) => (ops.length || storeCodes.length ? { positionId: line.positionId, opsPositionIds: ops, storeCodes, ...dated } : null)}
      onClose={onClose}
    >
      <p className="text-sm">
        <span className="text-muted-foreground">{t('dialog.seat.position')}</span> <bdi className="font-semibold">{localizedName(line, i18n.language)}</bdi>
      </p>
      <Field label={t('dialog.attach.ops')}>
        <Select multiple value={ops} onChange={(e) => setOps([...e.target.selectedOptions].map((o) => o.value))} className="h-28" data-attach-ops="">
          {flatten(ctx.roots).map((n) => (
            <option key={n.position.positionId} value={n.position.positionId}>
              {fsi(localizedName(n.position, i18n.language))}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t('dialog.attach.stores')} hint={t('dialog.attach.storesHint')}>
        <Input dir="ltr" className="font-mono" value={codes} onChange={(e) => setCodes(e.target.value)} data-attach-stores="" />
      </Field>
      <p className="text-xs text-muted-foreground">{t('dialog.attach.hint')}</p>
    </ActionDialog>
  )
}
