import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import Button from '@/core/ui/Button'
import type { DutyDraftWeek } from './duty-store'
import { myPatchesQuery } from './proposals-api'
import ProposeDialog from './ProposeDialog'

/**
 * "Propose this change…" in the week editor's footer (oms 1004). Opens `ProposeDialog` with the editor's week
 * (`draft`; null = the editor holds no change yet). Disabled, not hidden, when there is no draft or the user is not
 * responsible for the store today (`GET StoreDutyWeb/Proposals/MyPatches` does not reach it); the reason is its title.
 * Mounted by `StoreTab`; keep the props.
 */
export interface ProposeButtonProps {
  storeCode: string
  draft: DutyDraftWeek | null
}

export default function ProposeButton({ storeCode, draft }: ProposeButtonProps) {
  const { t } = useTranslation('store-duty')
  const [open, setOpen] = useState(false)
  const patches = useQuery(myPatchesQuery())
  const responsible = (patches.data ?? []).some((p) => p.storeCodes.includes(storeCode))
  const reason = !responsible ? t('propose.notResponsible') : draft === null ? t('propose.noDraft') : null
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Button
        variant="primary"
        aria-disabled={reason !== null || undefined}
        title={reason ?? undefined}
        onClick={() => reason === null && setOpen(true)}
        data-propose={storeCode}
      >
        {t('propose.button')}
      </Button>
      {!responsible && patches.isSuccess && (
        <p className="text-xs text-muted-foreground" data-propose-not-responsible="">
          {t('propose.notResponsible')}
        </p>
      )}
      {open && draft !== null && <ProposeDialog storeCode={storeCode} draft={draft} onClose={() => setOpen(false)} />}
    </span>
  )
}
