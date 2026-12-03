import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Field from '@/core/ui/Field'
import Ltr from '@/core/ui/Ltr'
import Select from '@/core/ui/Select'
import { fsi } from '@/core/util/bidi'
import { localizedName } from '@/core/util/localized-name'
import ActionDialog from './ActionDialog'
import Pill from './Pill'
import { ORG_DOORS } from './api'
import { flatten, placeOf } from './board-tree'
import type { DialogCtx } from './dialog-ctx'
import { moveStoresBody } from './selection'

/**
 * Move one store or a block of stores to a patch (`OrganisationWeb/Moves`, ticket 1002): opened by a drop on a patch
 * (the patch chosen) or the tray's "Move to…" (pick it here). One change set, one date and one reason for every store;
 * the old placement ends the day before.
 */
export default function MoveDialog({ ctx, storeCodes, patchId, onClose, onDone }: { ctx: DialogCtx; storeCodes: readonly string[]; patchId: string | null; onClose: () => void; onDone?: () => void }) {
  const { t, i18n } = useTranslation('hierarchy-board')
  const patches = flatten(ctx.roots).filter((n) => n.isPatch)
  const [target, setTarget] = useState(patchId ?? '')
  return (
    <ActionDialog
      hook="move"
      title={t('dialog.move.title')}
      door={ORG_DOORS.move}
      defaultDate={ctx.defaultDate}
      today={ctx.today}
      body={(dated) => (target ? moveStoresBody({ kind: 'stores', storeCodes }, target, dated) : null)}
      onClose={onClose}
      onDone={onDone}
    >
      <section className="flex flex-col gap-1">
        <h3 className="text-xs font-semibold text-muted-foreground">{t('dialog.move.stores')}</h3>
        <ul className="flex flex-wrap gap-1" data-move-stores>
          {storeCodes.map((code) => {
            const from = placeOf(ctx.roots, code).at(-1)
            return (
              <li key={code} className="flex items-center gap-1 rounded-md border border-border px-1.5 py-0.5 text-xs" data-move-store={code}>
                <span className="font-mono font-bold">
                  <Ltr>{code}</Ltr>
                </span>
                {from ? <bdi className="text-muted-foreground">{localizedName(from.position, i18n.language)}</bdi> : <Pill tone="warn">{t('sheet.unplaced')}</Pill>}
              </li>
            )
          })}
        </ul>
      </section>
      <Field label={t('dialog.move.to')}>
        <Select value={target} onChange={(e) => setTarget(e.target.value)} data-move-target="">
          <option value="">{t('dialog.move.pickPatch')}</option>
          {patches.map((n) => (
            <option key={n.position.positionId} value={n.position.positionId}>
              {fsi(localizedName(n.position, i18n.language))}
            </option>
          ))}
        </Select>
      </Field>
      <p className="text-xs text-muted-foreground">{t('dialog.move.hint')}</p>
    </ActionDialog>
  )
}
