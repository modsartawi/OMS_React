import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Field from '@/core/ui/Field'
import Ltr from '@/core/ui/Ltr'
import Select from '@/core/ui/Select'
import { formatPair, fsi } from '@/core/util/bidi'
import ActionDialog from './ActionDialog'
import { ORG_DOORS } from './api'
import type { DialogCtx } from './dialog-ctx'

/** The store classes (`D/OrgStoreClass.cs:29-32`). */
export const STORE_CLASSES = ['A', 'B', 'C', 'D'] as const

/** Set a store's class from a date (`OrganisationWeb/StoreClass`, ticket 1002); the preview shows OMS's `StoreClass`. */
export default function StoreClassDialog({ ctx, storeCode, storeName, current, onClose }: { ctx: DialogCtx; storeCode: string; storeName: string; current: string | null; onClose: () => void }) {
  const { t } = useTranslation('hierarchy-board')
  const [classCode, setClassCode] = useState(current ?? '')
  return (
    <ActionDialog
      hook="storeClass"
      title={t('dialog.storeClass.title')}
      door={ORG_DOORS.storeClass}
      defaultDate={ctx.defaultDate}
      today={ctx.today}
      body={(dated) => (classCode && classCode !== current ? { storeCode, classCode, ...dated } : null)}
      onClose={onClose}
    >
      <p className="text-sm font-semibold">
        <Ltr>{formatPair(storeCode, storeName)}</Ltr>
      </p>
      <Field label={t('dialog.storeClass.class')}>
        <Select value={classCode} onChange={(e) => setClassCode(e.target.value)} data-store-class="">
          <option value="" disabled>
            {t('dialog.storeClass.class')}
          </option>
          {STORE_CLASSES.map((c) => (
            <option key={c} value={c}>
              {fsi(c)}
            </option>
          ))}
        </Select>
      </Field>
    </ActionDialog>
  )
}
