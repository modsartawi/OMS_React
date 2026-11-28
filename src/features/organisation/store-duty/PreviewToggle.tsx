import { useTranslation } from 'react-i18next'
import { useDutyStore } from './duty-store'

/**
 * "Show waiting proposals as if approved" (oms 1004). Screen-side only: it writes `duty-store.previewWaiting`; 1003's
 * resulting hours read it and pass the calendar through `previewOverlay` (`./preview-overlay`) with the store's
 * `waitingQuery(storeCode)` (`./proposals-api`). Mounted by `StoreTab` beside the resulting hours; keep the props.
 */
export interface PreviewToggleProps {
  storeCode: string
}

export default function PreviewToggle({ storeCode }: PreviewToggleProps) {
  const { t } = useTranslation('store-duty')
  const on = useDutyStore((s) => s.previewWaiting)
  const set = useDutyStore((s) => s.setPreviewWaiting)
  return (
    <label className="inline-flex items-center gap-2 text-xs" title={t('propose.previewHint')} data-preview-toggle={storeCode}>
      <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} />
      {t('propose.preview')}
    </label>
  )
}
